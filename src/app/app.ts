import { renderShell } from '../components/layout';
import { isSettingKey } from '../data/settings';
import { translate } from '../i18n';
import type { MessageKey, Translate } from '../i18n';
import { escapeHtml } from '../lib/html';
import {
  ApiError,
  createAuthApi,
  createContentApi,
  createSessionApi,
  createSiteApi,
} from '../services/api';
import type {
  Account,
  CheckinState,
  HomeNotification,
  HomeNotificationKind,
  Hunt,
  HuntTargetType,
  IconName,
  PointAdjustment,
  PointLedgerType,
  PointLedgerResponse,
  PointShopState,
  NewyearState,
  SetRoleInput,
  SiteContent,
} from '../shared/types';
import { builtinThemeCatalog } from '../shared/themes';
import { compareAnnouncementsForDisplay, withAnnouncementNumbers } from '../shared/announcements';
import { NEWYEAR_WISH_MAX_LENGTH } from '../shared/newyear';
import { startNewyearEffects } from './newyear-effects';
import type {
  ShopState,
  ShopPromotion,
  InviteCode,
  ThemeCatalogItem,
  TicketCategory,
  TicketDetail,
  TicketStatus,
  TicketSummary,
  ThemeSubmission,
  Work,
  WorkBridgeState,
} from '../shared/types';
import { resolveView } from '../views';
import type { AdminTab } from '../views/context';
import { submissionAsTheme } from '../views/themes';
import { canAccessAdmin } from '../shared/roles';
import {
  HUNT_RANDOM_SALT,
  buildHuntRandomPool,
  huntHash,
  isSpecificWorkPage,
  isValidHuntPlacement,
  normalizeHuntPath,
  resolveHuntTargetPage,
} from '../shared/hunts';
import { footerOf, navKeyOf, parseRoute, routeKey } from './router';
import type { Route } from './router';
import {
  applyCurrentSettings,
  applyPreviewTheme,
  getSettings,
  initSettings,
  setAccentColor,
  setSkin,
  setThemeCatalog,
  updateSetting,
} from './store';
import { WorkBridgeHost } from './works-bridge';

type FormKind =
  | 'login'
  | 'register'
  | 'register-invite'
  | 'work'
  | 'discussion'
  | 'reply'
  | 'announcement'
  | 'announcement-edit'
  | 'hunt'
  | 'checkin'
  | 'point-shop-use'
  | 'newyear-wish'
  | 'password'
  | 'points-adjust'
  | 'role'
  | 'ticket'
  | 'ticket-reply'
  | 'ticket-status'
  | 'theme-submit'
  | 'work-edit'
  | 'promotion'
  | 'invite';

function showToast(message: string): void {
  const toastRoot = document.getElementById('toast-root');
  if (!toastRoot) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  toastRoot.append(toast);
  window.setTimeout(() => toast.remove(), 1800);
}

function renderBootError(root: HTMLElement, message: string): void {
  root.innerHTML = `<div class="boot-error" role="alert">${escapeHtml(message)}</div>`;
}

function splitTags(value: string): string[] {
  return [...new Set(value.split(/[,，]/).map((item) => item.trim()).filter(Boolean))].slice(0, 6);
}

const LOGIN_RETURN_KEY = 'zerobyte.login.returnHash';

function consumeLoginReturn(): string | null {
  try {
    const hash = window.sessionStorage.getItem(LOGIN_RETURN_KEY);
    window.sessionStorage.removeItem(LOGIN_RETURN_KEY);
    if (
      hash &&
      hash.startsWith('#/') &&
      !hash.startsWith('#/login') &&
      !hash.startsWith('#/register')
    ) {
      return hash;
    }
  } catch {
    // sessionStorage 不可用时忽略
  }
  return null;
}

export async function startApp(root: HTMLElement): Promise<void> {
  initSettings();

  const siteApi = createSiteApi();
  const sessionApi = createSessionApi();
  const authApi = createAuthApi();
  const contentApi = createContentApi();

  let content: SiteContent;
  let currentAccount: Account | null;
  let initialThemes: ThemeCatalogItem[];
  try {
    let loadedContent: SiteContent;
    [loadedContent, currentAccount, initialThemes] = await Promise.all([
      siteApi.getSiteContent(),
      sessionApi.getCurrentAccount(),
      siteApi.getThemes(),
    ]);
    content = normalizeContent(loadedContent);
  } catch (error) {
    console.error('Failed to load site content', error);
    renderBootError(root, translate(getSettings().language, 'error.load'));
    return;
  }
  let themes: ThemeCatalogItem[] =
    initialThemes.length > 0 ? initialThemes : builtinThemeCatalog();
  setThemeCatalog(themes);

  let checkinState: CheckinState | null = null;
  let shopState: ShopState | null = null;
  let pointShop: PointShopState | null = null;
  let pointShopError = false;
  let tickets: TicketSummary[] | null = null;
  let ticketsError = false;
  let ticket: TicketDetail | null = null;
  let ticketError = false;
  let themeSubmissions: ThemeSubmission[] | null = null;
  let themeSubmissionsError = false;
  let promotions: ShopPromotion[] | null = null;
  let promotionsError = false;
  let previewTheme: ThemeCatalogItem | null = null;
  let previewError = false;
  let previewAppearance: 'light' | 'dark' = getSettings().appearance;
  let myWorks: Work[] | null = null;
  let myWorksError = false;
  let workReviews: Work[] | null = null;
  let workReviewsError = false;
  let inviteCodes: InviteCode[] | null = null;
  let inviteCodesError = false;
  let workBridgeHost: WorkBridgeHost | null = null;
  let announcementReads = loadGuestAnnouncementReads();
  let adminTab: AdminTab = 'content';
  let pointLedger: PointLedgerResponse | null = null;
  let pointLedgerError = false;
  let pointAdjustments: PointAdjustment[] | null = null;
  let pointAdjustmentsError = false;
  let hunts: Hunt[] | null = null;
  let huntsError = false;
  let adminHunts: Hunt[] | null = null;
  let adminHuntsError = false;
  let newyear: NewyearState | null = null;
  let newyearError = false;
  let stopNewyearEffects: (() => void) | null = null;
  let notifications: HomeNotification[] = [];
  let notificationSeen: NotificationSeenState = createNotificationSeenState();
  let notificationSeenKey = '';
  const adminListState: Record<string, { query: string; page: number }> = {};

  async function refreshAnnouncementReads(): Promise<void> {
    if (!currentAccount) {
      announcementReads = loadGuestAnnouncementReads();
      return;
    }
    try {
      const readIds = await contentApi.getAnnouncementReads();
      announcementReads = new Set(readIds);
    } catch (error) {
      console.warn('Failed to load announcement reads', error);
    }
  }

  async function markAnnouncementRead(id: string): Promise<void> {
    if (!id || announcementReads.has(id)) return;
    announcementReads.add(id);
    if (currentAccount) {
      try {
        await contentApi.markAnnouncementRead(id);
      } catch (error) {
        console.warn('Failed to mark announcement read', error);
      }
    } else {
      saveGuestAnnouncementReads(announcementReads);
    }
  }

  function loadNotificationSeenState(): void {
    if (!currentAccount) {
      notificationSeen = createNotificationSeenState();
      notificationSeenKey = '';
      return;
    }
    notificationSeenKey = `${NOTIFICATION_STATE_PREFIX}${currentAccount.id ?? currentAccount.handle}`;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(notificationSeenKey);
    } catch {
      raw = null;
    }
    notificationSeen = parseNotificationSeenState(raw);
  }

  function saveNotificationSeenState(): void {
    if (!notificationSeenKey) return;
    try {
      window.localStorage.setItem(notificationSeenKey, JSON.stringify(notificationSeen));
    } catch {
      // localStorage 不可用时忽略
    }
  }

  function addSeenId(list: string[], value: string): boolean {
    if (!value || list.includes(value)) return false;
    list.push(value);
    return true;
  }

  function ensureNotificationBaselines(): void {
    if (!currentAccount) return;
    let changed = false;
    const addBaseline = (name: string): void => {
      if (!notificationSeen.baselined.includes(name)) {
        notificationSeen.baselined.push(name);
        changed = true;
      }
    };
    if (!notificationSeen.baselined.includes('themes')) {
      for (const theme of themes) {
        if (addSeenId(notificationSeen.seenThemeIds, theme.id)) changed = true;
      }
      addBaseline('themes');
    }
    if (!notificationSeen.baselined.includes('discussions')) {
      for (const discussion of content.discussions) {
        if (discussion.author !== currentAccount.handle) continue;
        for (const reply of discussion.repliesList) {
          if (addSeenId(notificationSeen.seenReplyIds, reply.id)) changed = true;
        }
      }
      addBaseline('discussions');
    }
    if (!notificationSeen.baselined.includes('tickets') && tickets !== null) {
      for (const ticket of tickets) {
        if (ticket.author !== currentAccount.handle) continue;
        if (notificationSeen.seenTicketUpdates[ticket.id] !== ticket.updatedAt) {
          notificationSeen.seenTicketUpdates[ticket.id] = ticket.updatedAt;
          changed = true;
        }
      }
      addBaseline('tickets');
    }
    if (!notificationSeen.baselined.includes('points') && pointLedger !== null) {
      for (const entry of pointLedger.entries) {
        if (addSeenId(notificationSeen.seenPointIds, entry.id)) changed = true;
      }
      addBaseline('points');
    }
    if (changed) saveNotificationSeenState();
  }

  function markNotificationRouteReads(): void {
    if (!currentAccount) return;
    const handle = currentAccount.handle;
    let changed = false;
    const addTheme = (id: string): void => {
      if (addSeenId(notificationSeen.seenThemeIds, id)) changed = true;
    };
    const markTicket = (ticket: { id: string; updatedAt: string }): void => {
      if (notificationSeen.seenTicketUpdates[ticket.id] !== ticket.updatedAt) {
        notificationSeen.seenTicketUpdates[ticket.id] = ticket.updatedAt;
        changed = true;
      }
    };
    if (route.name === 'shop') {
      for (const theme of themes) addTheme(theme.id);
    } else if (route.name === 'themePreview' && previewTheme) {
      addTheme(previewTheme.id);
    }
    if (route.name === 'tickets' && tickets) {
      for (const ticket of tickets) {
        if (ticket.author === handle) markTicket(ticket);
      }
    } else if (route.name === 'ticket' && ticket && ticket.author === handle) {
      markTicket(ticket);
    }
    if (route.name === 'points' && pointLedger) {
      for (const entry of pointLedger.entries) {
        if (addSeenId(notificationSeen.seenPointIds, entry.id)) changed = true;
      }
    }
    if (route.name === 'discussion') {
      const discussionId = route.id;
      const discussion = content.discussions.find((item) => item.id === discussionId);
      if (discussion && discussion.author === handle) {
        for (const reply of discussion.repliesList) {
          if (addSeenId(notificationSeen.seenReplyIds, reply.id)) changed = true;
        }
      }
    }
    if (changed) saveNotificationSeenState();
  }

  function markNotificationSeen(element: HTMLElement): void {
    if (!currentAccount) return;
    const handle = currentAccount.handle;
    const kind = element.dataset.notificationKind as HomeNotificationKind | undefined;
    const ref = element.dataset.notificationRef ?? '';
    if (!kind) return;
    let changed = false;
    if (kind === 'announcement' && ref) {
      void markAnnouncementRead(ref);
    } else if (kind === 'theme' && ref) {
      if (addSeenId(notificationSeen.seenThemeIds, ref)) changed = true;
    } else if (kind === 'points' && ref) {
      if (addSeenId(notificationSeen.seenPointIds, ref)) changed = true;
    } else if (kind === 'ticket' && ref) {
      const ticket = tickets?.find((item) => item.id === ref);
      if (ticket && notificationSeen.seenTicketUpdates[ticket.id] !== ticket.updatedAt) {
        notificationSeen.seenTicketUpdates[ticket.id] = ticket.updatedAt;
        changed = true;
      }
    } else if (kind === 'discussion' && ref) {
      const discussion = content.discussions.find(
        (item) => item.id === ref && item.author === handle,
      );
      if (discussion) {
        for (const reply of discussion.repliesList) {
          if (addSeenId(notificationSeen.seenReplyIds, reply.id)) changed = true;
        }
      }
    }
    if (changed) saveNotificationSeenState();
  }

  function notificationExcerpt(text: string): string {
    const plain = text
      .replace(/\[([^\]]+)\]\((?:#\/|https?:\/\/)[^)]*\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
    return plain.length > 160 ? `${plain.slice(0, 160)}…` : plain;
  }

  function buildHomeNotifications(t: Translate, lang: 'zh' | 'en'): HomeNotification[] {
    const list: HomeNotification[] = [];
    const handle = currentAccount?.handle ?? null;
    const localized = (value: { zh: string; en: string }): string =>
      value[lang] || value.zh || value.en;
    const unreadAnnouncements = withAnnouncementNumbers(content.announcements ?? [])
      .filter((announcement) => !announcementReads.has(announcement.id))
      .sort(compareAnnouncementsForDisplay);
    for (const announcement of unreadAnnouncements) {
      list.push({
        id: `announcement:${announcement.id}`,
        kind: 'announcement',
        title: localized(announcement.title),
        body: notificationExcerpt(localized(announcement.body)),
        href: `#/announcements/${encodeURIComponent(announcement.id)}`,
        createdAt: announcement.createdAt,
        ref: announcement.id,
      });
    }
    let checkinNotification: HomeNotification | null = null;
    if (currentAccount && checkinState && !checkinState.checkedInToday) {
      checkinNotification = {
        id: 'checkin:today',
        kind: 'checkin',
        title: t('notifications.checkinTitle'),
        body: t('notifications.checkinBody', { points: checkinState.checkInPoints }),
        href: '#/home',
        createdAt: '',
      };
    }
    if (currentAccount) {
      for (const theme of themes) {
        if (notificationSeen.seenThemeIds.includes(theme.id)) continue;
        list.push({
          id: `theme:${theme.id}`,
          kind: 'theme',
          title: t('notifications.themeTitle', { name: localized(theme.name) }),
          body: localized(theme.description) || t('notifications.themeBody'),
          href: `#/themes/preview/${encodeURIComponent(theme.id)}`,
          createdAt: theme.publishedAt ?? '',
          ref: theme.id,
        });
      }
    }
    if (handle && tickets) {
      for (const ticket of tickets) {
        if (ticket.author !== handle) continue;
        if (notificationSeen.seenTicketUpdates[ticket.id] === ticket.updatedAt) continue;
        list.push({
          id: `ticket:${ticket.id}:${ticket.updatedAt}`,
          kind: 'ticket',
          title: t('notifications.ticketTitle', { title: ticket.title }),
          body: t('notifications.ticketBody', {
            status: t(TICKET_STATUS_MESSAGE_KEYS[ticket.status]),
            replies: ticket.replies,
          }),
          href: `#/tickets/${encodeURIComponent(ticket.id)}`,
          createdAt: ticket.updatedAt,
          ref: ticket.id,
        });
      }
    }
    if (currentAccount && pointLedger) {
      for (const entry of pointLedger.entries) {
        if (notificationSeen.seenPointIds.includes(entry.id)) continue;
        const delta = entry.delta > 0 ? `+${entry.delta}` : `${entry.delta}`;
        list.push({
          id: `points:${entry.id}`,
          kind: 'points',
          title: t('notifications.pointsTitle', {
            type: t(POINT_TYPE_MESSAGE_KEYS[entry.type]),
          }),
          body: t('notifications.pointsBody', { reason: entry.reason, delta }),
          href: '#/points',
          createdAt: entry.createdAt,
          ref: entry.id,
        });
      }
    }
    if (handle) {
      for (const discussion of content.discussions) {
        if (discussion.author !== handle) continue;
        const unseen = discussion.repliesList.filter(
          (reply) =>
            reply.author !== handle &&
            !notificationSeen.seenReplyIds.includes(reply.id),
        );
        if (unseen.length === 0) continue;
        const latest = unseen.reduce((a, b) => (a.createdAt >= b.createdAt ? a : b));
        list.push({
          id: `discussion:${discussion.id}`,
          kind: 'discussion',
          title: localized(discussion.title),
          body: t('notifications.discussionBody', { count: unseen.length }),
          href: `#/discussions/${encodeURIComponent(discussion.id)}`,
          createdAt: latest.createdAt,
          ref: discussion.id,
        });
      }
    }
    list.sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
    );
    if (checkinNotification) list.unshift(checkinNotification);
    return list;
  }

  async function loadHomeNotificationData(): Promise<void> {
    if (route.name !== 'home' || !currentAccount) return;
    const accountKey = currentAccount.id ?? currentAccount.handle;
    const [ticketResult, ledgerResult] = await Promise.allSettled([
      contentApi.getTickets(),
      contentApi.getPointLedger(),
    ]);
    if (ticketResult.status === 'fulfilled') {
      tickets = ticketResult.value;
      ticketsError = false;
    } else {
      console.warn('Home notifications: tickets unavailable', ticketResult.reason);
    }
    if (ledgerResult.status === 'fulfilled') {
      pointLedger = ledgerResult.value;
      pointLedgerError = false;
    } else {
      console.warn('Home notifications: point ledger unavailable', ledgerResult.reason);
    }
    try {
      await Promise.all([refreshThemes(), refreshContent()]);
    } catch (error) {
      console.warn('Home notifications: content or themes unavailable', error);
    }
    if (
      route.name !== 'home' ||
      (currentAccount?.id ?? currentAccount?.handle) !== accountKey
    ) {
      return;
    }
    render({ entering: false });
  }

  async function refreshCheckin(): Promise<void> {
    if (!currentAccount) {
      checkinState = null;
      return;
    }
    try {
      checkinState = await contentApi.getCheckin();
    } catch (error) {
      console.warn('Check-in unavailable', error);
      checkinState = null;
    }
  }

  async function refreshShop(): Promise<void> {
    if (!currentAccount) {
      shopState = null;
      return;
    }
    try {
      shopState = await contentApi.getShop();
    } catch (error) {
      console.warn('Shop unavailable', error);
      shopState = null;
    }
  }

  async function refreshPointShop(): Promise<void> {
    if (!currentAccount) {
      pointShop = null;
      pointShopError = false;
      return;
    }
    try {
      pointShop = await contentApi.getPointShop();
      pointShopError = false;
    } catch (error) {
      console.warn('Point shop unavailable', error);
      pointShop = null;
      pointShopError = true;
    }
  }

  async function refreshThemes(): Promise<void> {
    try {
      const list = await siteApi.getThemes();
      if (list.length > 0) {
        themes = list;
        setThemeCatalog(themes);
      }
    } catch (error) {
      console.warn('Themes unavailable', error);
    }
  }

  function enforceSkinAccess(): void {
    if (!canUseSkin(getSettings().skin)) setSkin('default');
  }

  function canUseSkin(id: string): boolean {
    if (id === 'default') return true;
    const theme = themes.find((item) => item.id === id);
    if (theme && !theme.rewardOnly && (theme.originalPrice ?? theme.price) === 0) return true;
    return Boolean(currentAccount && shopState?.unlocked.includes(id));
  }

  function currentBridgeState(): WorkBridgeState {
    if (!currentAccount || currentAccount.accessRole === 'banned') {
      return { loggedIn: false, account: null, points: null };
    }
    return {
      loggedIn: true,
      account: {
        id: currentAccount.id ?? '',
        handle: currentAccount.handle,
        name: currentAccount.name,
        role: currentAccount.accessRole,
        isOwner: currentAccount.accessRole === 'owner',
      },
      points: shopState?.points ?? null,
    };
  }

  function setupWorkBridge(): void {
    if (workBridgeHost) {
      workBridgeHost.destroy();
      workBridgeHost = null;
    }
    const currentRoute = route;
    if (currentRoute.name !== 'work' && currentRoute.name !== 'workPlay') return;
    const work = content.works.find((item) => item.id === currentRoute.id);
    if (!work || !work.usesBridge) return;
    const iframe = root.querySelector<HTMLIFrameElement>('iframe[data-work-frame]');
    if (!iframe || !iframe.src) return;
    const workId = work.id;
    const returnHash =
      currentRoute.name === 'workPlay'
        ? `#/works/${encodeURIComponent(work.id)}/play`
        : `#/works/${encodeURIComponent(work.id)}`;
    workBridgeHost = new WorkBridgeHost({
      iframe,
      previewUrl: iframe.src,
      workId: work.id,
      getState: () => currentBridgeState(),
      changePoints: async (delta, reason) => {
        const result = await contentApi.changeWorkPoints(workId, { delta, reason });
        if (shopState && result.state.points !== null) {
          shopState = { ...shopState, points: result.state.points };
        }
        return result.state;
      },
      getSave: async (targetWorkId) => contentApi.getWorkSave(targetWorkId || work.id),
      setSave: async (data, targetWorkId) =>
        contentApi.setWorkSave(targetWorkId || work.id, data),
      getLeaderboard: async (options) =>
        contentApi.getWorkLeaderboard(options.workId || work.id, options.limit),
      submitScore: async (score, targetWorkId) =>
        contentApi.submitWorkScore(targetWorkId || work.id, score),
      openLogin: () => {
        try {
          window.sessionStorage.setItem(LOGIN_RETURN_KEY, returnHash);
        } catch {
          // sessionStorage 不可用时仅返回主页
        }
        navigate('#/login');
      },
    });
    workBridgeHost.start();
  }

  if (currentAccount) {
    await Promise.all([
      refreshCheckin(),
      refreshShop(),
      refreshPointShop(),
      refreshAnnouncementReads(),
      refreshHuntsData(),
    ]);
  } else {
    announcementReads = loadGuestAnnouncementReads();
    await refreshHuntsData();
  }
  enforceSkinAccess();

  const initialHash = canonicalRouteHash(window.location.hash);
  if (initialHash !== window.location.hash) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${initialHash}`,
    );
  }
  let route: Route = parseRoute(initialHash);
  let lastRouteKey = '';
  loadNotificationSeenState();

  function render(options: { entering?: boolean; focusSetting?: string } = {}): void {
    if (stopNewyearEffects) {
      stopNewyearEffects();
      stopNewyearEffects = null;
    }
    if (route.name === 'themePreview' && previewTheme) {
      applyPreviewTheme(previewTheme, previewAppearance);
    } else {
      applyCurrentSettings();
    }
    const settings = getSettings();
    const lang = settings.language;
    const t: Translate = (key: MessageKey, params) => translate(lang, key, params);
    ensureNotificationBaselines();
    markNotificationRouteReads();
    notifications = buildHomeNotifications(t, lang);
    const view = resolveView(route, {
      content,
      currentAccount,
      checkin: checkinState,
      pointShop,
      pointShopError,
      shop: shopState,
      tickets,
      ticketsError,
      ticket,
      ticketError,
      themes,
      themeSubmissions,
      themeSubmissionsError,
      promotions,
      promotionsError,
      previewTheme,
      previewError,
      previewAppearance,
      myWorks,
      myWorksError,
      workReviews,
      workReviewsError,
      inviteCodes,
      inviteCodesError,
      announcementReads,
      notifications,
      adminTab,
      pointLedger,
      pointLedgerError,
      pointAdjustments,
      pointAdjustmentsError,
      hunts,
      huntsError,
      adminHunts,
      adminHuntsError,
      newyear,
      newyearError,
      settings,
      lang,
      t,
    });
    const key = routeKey(route);
    const entering = options.entering ?? key !== lastRouteKey;
    lastRouteKey = key;

    if (route.name === 'announcement') {
      const announcementId = route.id;
      if (content.announcements.some((item) => item.id === announcementId)) {
        void markAnnouncementRead(announcementId);
      }
    }

    if (route.name === 'workPlay') {
      root.innerHTML = view.html;
      setupWorkBridge();
      const siteName = content.site.name;
      document.title =
        view.title && view.title !== siteName ? `${view.title} · ${siteName}` : siteName;
      return;
    }

    root.innerHTML = renderShell({
      t,
      currentAccount,
      active: navKeyOf(route),
      footer: footerOf(route),
      viewHtml: view.html,
      entering,
    });
    setupWorkBridge();
    applyAdminListControls();
    applyHuntMarkers();
    if (route.name === 'newyear') {
      stopNewyearEffects = startNewyearEffects(root);
    }
    const siteName = content.site.name;
    document.title = view.title && view.title !== siteName ? `${view.title} · ${siteName}` : siteName;

    if (options.focusSetting) {
      root.querySelector<HTMLElement>(`[data-setting="${options.focusSetting}"]`)?.focus();
    }
  }

  function applyAdminListControls(): void {
    const t = translate.bind(null, getSettings().language);
    root.querySelectorAll<HTMLElement>('[data-admin-list]').forEach((list) => {
      const name = list.dataset.adminList ?? '';
      if (!name) return;
      const state = adminListState[name] ?? { query: '', page: 1 };
      const input = root.querySelector<HTMLInputElement>(`[data-admin-search="${name}"]`);
      if (input && input.value !== state.query) input.value = state.query;
      const items = [...list.querySelectorAll<HTMLElement>('[data-admin-item]')];
      const query = state.query.trim().toLowerCase();
      const filtered = query
        ? items.filter((item) => (item.dataset.search ?? '').toLowerCase().includes(query))
        : items;
      const pageSize = Number(list.dataset.pageSize ?? 10) || 10;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.page = Math.min(Math.max(1, state.page), totalPages);
      adminListState[name] = state;
      items.forEach((item) => {
        item.hidden = true;
      });
      filtered
        .slice((state.page - 1) * pageSize, state.page * pageSize)
        .forEach((item) => {
          item.hidden = false;
        });
      const count = root.querySelector<HTMLElement>(`[data-admin-list-count="${name}"]`);
      if (count) count.textContent = `${filtered.length} / ${items.length}`;
      const empty = list.querySelector<HTMLElement>(`[data-admin-list-empty="${name}"]`);
      if (empty) empty.hidden = filtered.length > 0;
      const pager = list.querySelector<HTMLElement>(`[data-admin-pagination="${name}"]`);
      if (!pager) return;
      pager.replaceChildren();
      if (totalPages <= 1) return;
      const makeButton = (label: string, page: number, disabled: boolean): HTMLButtonElement => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'admin-page-button';
        button.dataset.adminPageTarget = name;
        button.dataset.adminPage = String(page);
        button.disabled = disabled;
        button.textContent = label;
        return button;
      };
      pager.append(makeButton(t('admin.pagePrev'), state.page - 1, state.page <= 1));
      const info = document.createElement('span');
      info.className = 'admin-page-info';
      info.textContent = t('admin.pageInfo', { page: state.page, pages: totalPages });
      pager.append(info);
      pager.append(
        makeButton(t('admin.pageNext'), state.page + 1, state.page >= totalPages),
      );
    });
  }

  function insertHuntMarker(
    page: HTMLElement,
    button: HTMLButtonElement,
    seed: string,
    usedHosts: Set<HTMLElement>,
  ): void {
    const selector = [
      'p',
      'li',
      'blockquote',
      '.card',
      '.section-hint',
      '.announcement-card',
      '.project-card',
      '.thread',
      '.theme-card',
      '.hunt-card',
      '.profile-card',
      '.checkin-panel',
      '.settings-section',
      '.doc-section',
      '.statement-panel',
      '.home-bottom',
      '.home-top',
    ].join(',');
    const candidates = [...page.querySelectorAll<HTMLElement>(selector)].filter((element) => {
      if (
        element.closest(
          'a, button, form, select, textarea, input, .theme-preview, .hunt-marker',
        )
      ) {
        return false;
      }
      const rect = element.getBoundingClientRect();
      return rect.width > 20 && rect.height > 12;
    });
    if (candidates.length === 0) {
      page.append(button);
      return;
    }
    let index = huntHash(`${seed}:position`) % candidates.length;
    for (
      let attempt = 0;
      attempt < candidates.length && usedHosts.has(candidates[index]);
      attempt += 1
    ) {
      index = (index + 1) % candidates.length;
    }
    const host = candidates[index];
    if (usedHosts.has(host)) {
      page.append(button);
      return;
    }
    usedHosts.add(host);
    if (['P', 'LI', 'BLOCKQUOTE'].includes(host.tagName)) {
      host.append(button);
      return;
    }
    const children = [...host.children];
    const insertAt = huntHash(`${seed}:index`) % (children.length + 1);
    host.insertBefore(button, children[insertAt] ?? null);
  }

  function applyHuntMarkers(): void {
    const page = root.querySelector<HTMLElement>('.page');
    if (!page) return;
    page.querySelectorAll('.hunt-marker').forEach((node) => node.remove());
    page.querySelectorAll('.hunt-markers').forEach((node) => node.remove());
    if (!currentAccount || !hunts || huntsError) return;
    const currentPath = normalizeHuntPath(window.location.hash || '#/home');
    const userId = currentAccount.id ?? currentAccount.handle;
    const randomPool = buildHuntRandomPool(content, themes);
    const marks: Array<{ hunt: Hunt; target: Hunt['targets'][number] }> = [];
    for (const hunt of hunts) {
      if (!hunt.active || hunt.completed) continue;
      if (hunt.endsAt && Date.parse(hunt.endsAt) <= Date.now()) continue;
      const found = new Set(hunt.foundTargetIds);
      for (const target of hunt.targets) {
        if (found.has(target.id)) continue;
        const targetPath = resolveHuntTargetPage(target, hunt.id, userId, randomPool);
        if (targetPath === currentPath) {
          marks.push({ hunt, target });
        }
      }
    }
    if (marks.length === 0) return;
    const usedHosts = new Set<HTMLElement>();
    for (const { hunt, target } of marks) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hunt-marker';
      button.dataset.huntFind = 'true';
      button.dataset.huntId = hunt.id;
      button.dataset.huntTarget = target.id;
      const label = translate(getSettings().language, 'hunts.markerHint');
      button.title = label;
      button.setAttribute('aria-label', label);
      if (target.contentType === 'svg') {
        button.insertAdjacentHTML('afterbegin', target.content);
      } else {
        const span = document.createElement('span');
        span.className = 'hunt-marker-text';
        span.textContent = target.content;
        button.append(span);
      }
      insertHuntMarker(
        page,
        button,
        `${HUNT_RANDOM_SALT}:${userId}:${hunt.id}:${target.id}`,
        usedHosts,
      );
    }
  }

  async function refreshContent(): Promise<void> {
    content = normalizeContent(await siteApi.getSiteContent());
  }

  function navigate(hash: string): void {
    if (window.location.hash === hash) {
      route = parseRoute(hash);
      render({ entering: false });
      void loadTicketRouteData();
      void loadHomeNotificationData();
      void loadThemeSubmissionsRouteData();
      void loadPromotionsRouteData();
      void loadPointShopRouteData();
      void loadNewyearRouteData();
      void loadThemePreviewRouteData();
      void loadMyWorksRouteData();
      void loadWorkReviewsRouteData();
      void loadInviteCodesRouteData();
      void loadPointLedgerRouteData();
      void loadPointAdjustmentsRouteData();
      void loadHuntsRouteData();
      void loadAdminHuntsRouteData();
    } else {
      window.location.hash = hash;
    }
  }

  async function loadTicketRouteData(): Promise<void> {
    const currentRoute = route;
    if (currentRoute.name === 'tickets') {
      tickets = null;
      ticketsError = false;
      if (!currentAccount) {
        render({ entering: false });
        return;
      }
      render({ entering: false });
      try {
        const list = await contentApi.getTickets();
        if (route.name === 'tickets') {
          tickets = list;
          ticketsError = false;
          render({ entering: false });
        }
      } catch (error) {
        console.warn('Tickets unavailable', error);
        if (route.name === 'tickets') {
          tickets = null;
          ticketsError = true;
          render({ entering: false });
        }
      }
    } else if (currentRoute.name === 'ticket') {
      ticket = null;
      ticketError = false;
      if (!currentAccount) {
        render({ entering: false });
        return;
      }
      render({ entering: false });
      try {
        const detail = await contentApi.getTicket(currentRoute.id);
        if (route.name === 'ticket' && route.id === currentRoute.id) {
          ticket = detail;
          ticketError = false;
          render({ entering: false });
        }
      } catch (error) {
        console.warn('Ticket unavailable', error);
        if (route.name === 'ticket' && route.id === currentRoute.id) {
          ticket = null;
          ticketError = true;
          render({ entering: false });
        }
      }
    }
  }

  async function loadThemeSubmissionsRouteData(): Promise<void> {
    const currentRoute = route;
    if (currentRoute.name !== 'themes' && currentRoute.name !== 'admin') return;
    if (!currentAccount) {
      themeSubmissions = null;
      themeSubmissionsError = false;
      return;
    }
    const scope = currentRoute.name === 'admin' ? 'all' : 'mine';
    themeSubmissions = null;
    themeSubmissionsError = false;
    render({ entering: false });
    try {
      const list = await contentApi.getThemeSubmissions(scope);
      if (route.name === currentRoute.name) {
        themeSubmissions = list;
        themeSubmissionsError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Theme submissions unavailable', error);
      if (route.name === currentRoute.name) {
        themeSubmissions = null;
        themeSubmissionsError = true;
        render({ entering: false });
      }
    }
  }

  async function loadPromotionsRouteData(): Promise<void> {
    const currentRoute = route;
    const needsAdmin = currentRoute.name === 'admin';
    const needsActivities = currentRoute.name === 'hunts';
    if (!needsAdmin && !needsActivities) return;
    if (needsAdmin && (!currentAccount || !canAccessAdmin(currentAccount.accessRole))) {
      promotions = null;
      promotionsError = false;
      return;
    }
    promotions = null;
    promotionsError = false;
    render({ entering: false });
    try {
      const list = await contentApi.getPromotions();
      if (route.name === currentRoute.name) {
        promotions = list;
        promotionsError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Promotions unavailable', error);
      if (route.name === currentRoute.name) {
        promotions = null;
        promotionsError = true;
        render({ entering: false });
      }
    }
  }

  async function loadNewyearRouteData(): Promise<void> {
    if (route.name !== 'newyear') return;
    newyear = null;
    newyearError = false;
    render({ entering: false });
    try {
      const state = await contentApi.getNewyearState();
      if (route.name === 'newyear') {
        newyear = state;
        newyearError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Newyear event unavailable', error);
      if (route.name === 'newyear') {
        newyear = null;
        newyearError = true;
        render({ entering: false });
      }
    }
  }

  async function loadPointShopRouteData(): Promise<void> {
    if (route.name !== 'shop') return;
    if (!currentAccount) {
      pointShop = null;
      pointShopError = false;
      return;
    }
    try {
      const state = await contentApi.getPointShop();
      if (route.name === 'shop') {
        pointShop = state;
        pointShopError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Point shop unavailable', error);
      if (route.name === 'shop') {
        pointShop = null;
        pointShopError = true;
        render({ entering: false });
      }
    }
  }

  async function loadThemePreviewRouteData(): Promise<void> {
    if (route.name !== 'themePreview') return;
    const id = route.id;
    previewTheme = null;
    previewError = false;
    previewAppearance = getSettings().appearance;
    const known = themes.find((item) => item.id === id);
    if (known) {
      previewTheme = known;
      render({ entering: false });
      return;
    }
    if (!currentAccount) {
      previewError = true;
      render({ entering: false });
      return;
    }
    try {
      const scope = canAccessAdmin(currentAccount.accessRole) ? 'all' : 'mine';
      const list = await contentApi.getThemeSubmissions(scope);
      themeSubmissions = list;
      themeSubmissionsError = false;
      const submission = list.find((item) => item.id === id);
      if (submission) previewTheme = submissionAsTheme(submission);
      else previewError = true;
    } catch (error) {
      console.warn('Theme preview unavailable', error);
      previewError = true;
    }
    if (route.name === 'themePreview' && route.id === id) {
      render({ entering: false });
    }
  }

  async function loadMyWorksRouteData(): Promise<void> {
    if (route.name !== 'myWorks' && route.name !== 'workEdit') return;
    if (!currentAccount) {
      myWorks = null;
      myWorksError = false;
      return;
    }
    myWorks = null;
    myWorksError = false;
    render({ entering: false });
    try {
      const list = await contentApi.getMyWorks();
      if (route.name === 'myWorks' || route.name === 'workEdit') {
        myWorks = list;
        myWorksError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('My works unavailable', error);
      if (route.name === 'myWorks' || route.name === 'workEdit') {
        myWorks = null;
        myWorksError = true;
        render({ entering: false });
      }
    }
  }

  async function loadWorkReviewsRouteData(): Promise<void> {
    if (route.name !== 'admin') return;
    if (!currentAccount || !canAccessAdmin(currentAccount.accessRole)) {
      workReviews = null;
      workReviewsError = false;
      return;
    }
    workReviews = null;
    workReviewsError = false;
    render({ entering: false });
    try {
      const list = await contentApi.getWorkReviews();
      if (route.name === 'admin') {
        workReviews = list;
        workReviewsError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Work reviews unavailable', error);
      if (route.name === 'admin') {
        workReviews = null;
        workReviewsError = true;
        render({ entering: false });
      }
    }
  }

  async function loadInviteCodesRouteData(): Promise<void> {
    if (route.name !== 'admin') return;
    if (!currentAccount || !canAccessAdmin(currentAccount.accessRole)) {
      inviteCodes = null;
      inviteCodesError = false;
      return;
    }
    inviteCodes = null;
    inviteCodesError = false;
    render({ entering: false });
    try {
      const list = await contentApi.getInviteCodes();
      if (route.name === 'admin') {
        inviteCodes = list;
        inviteCodesError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Invite codes unavailable', error);
      if (route.name === 'admin') {
        inviteCodes = null;
        inviteCodesError = true;
        render({ entering: false });
      }
    }
  }

  async function loadPointLedgerRouteData(): Promise<void> {
    if (route.name !== 'points') return;
    if (!currentAccount) {
      pointLedger = null;
      pointLedgerError = false;
      return;
    }
    pointLedger = null;
    pointLedgerError = false;
    render({ entering: false });
    try {
      const data = await contentApi.getPointLedger();
      if (route.name === 'points') {
        pointLedger = data;
        pointLedgerError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Point ledger unavailable', error);
      if (route.name === 'points') {
        pointLedger = null;
        pointLedgerError = true;
        render({ entering: false });
      }
    }
  }

  async function loadPointAdjustmentsRouteData(): Promise<void> {
    if (route.name !== 'admin') return;
    if (!currentAccount || !canAccessAdmin(currentAccount.accessRole)) {
      pointAdjustments = null;
      pointAdjustmentsError = false;
      return;
    }
    pointAdjustments = null;
    pointAdjustmentsError = false;
    render({ entering: false });
    try {
      const data = await contentApi.getPointAdjustments();
      if (route.name === 'admin') {
        pointAdjustments = data.adjustments;
        pointAdjustmentsError = false;
        render({ entering: false });
      }
    } catch (error) {
      console.warn('Point adjustments unavailable', error);
      if (route.name === 'admin') {
        pointAdjustments = null;
        pointAdjustmentsError = true;
        render({ entering: false });
      }
    }
  }

  async function refreshHuntsData(): Promise<void> {
    try {
      hunts = await contentApi.getHunts();
      huntsError = false;
    } catch (error) {
      console.warn('Hunts unavailable', error);
      huntsError = true;
    }
  }

  async function loadHuntsRouteData(): Promise<void> {
    if (route.name !== 'hunts') return;
    await refreshHuntsData();
    if (route.name === 'hunts') render({ entering: false });
  }

  async function loadAdminHuntsRouteData(): Promise<void> {
    if (route.name !== 'admin') return;
    if (!currentAccount || !canAccessAdmin(currentAccount.accessRole)) {
      adminHunts = null;
      adminHuntsError = false;
      return;
    }
    adminHunts = null;
    adminHuntsError = false;
    render({ entering: false });
    try {
      adminHunts = await contentApi.getAdminHunts();
      adminHuntsError = false;
    } catch (error) {
      console.warn('Admin hunts unavailable', error);
      adminHunts = null;
      adminHuntsError = true;
    }
    if (route.name === 'admin') render({ entering: false });
  }

  function errorMessage(error: unknown, t: Translate): string {
    if (error instanceof ApiError) {
      if (error.code === 'offline') return t('offline.unavailable');
      return error.message;
    }
    return t('common.networkError');
  }

  async function handleForm(
    form: HTMLFormElement,
    submitter: HTMLElement | null = null,
  ): Promise<void> {
    const kind = form.dataset.form as FormKind | undefined;
    if (!kind) return;
    const t = translate.bind(null, getSettings().language);
    const errorEl = form.querySelector<HTMLElement>('[data-form-error]');
    const submitButton =
      submitter instanceof HTMLButtonElement && submitter.type === 'submit'
        ? submitter
        : form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const showError = (message: string): void => {
      if (!errorEl) return;
      errorEl.textContent = message;
      errorEl.hidden = false;
    };
    if (errorEl) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    }
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.dataset.label = submitButton.textContent ?? '';
      submitButton.textContent = t('form.submitting');
    }
    const restoreButton = (): void => {
      if (!submitButton) return;
      submitButton.disabled = false;
      if (submitButton.dataset.label) submitButton.textContent = submitButton.dataset.label;
    };

    const data = new FormData(form);
    const get = (name: string): string => String(data.get(name) ?? '').trim();
    const raw = (name: string): string => String(data.get(name) ?? '');

    try {
      switch (kind) {
        case 'password': {
          const newPassword = raw('newPassword');
          if (newPassword !== raw('confirmPassword')) {
            showError(t('settings.passwordMismatch'));
            restoreButton();
            break;
          }
          await authApi.changePassword({
            currentPassword: raw('currentPassword'),
            newPassword,
          });
          form.reset();
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'settings.passwordChanged'));
          }
          break;
        }
        case 'login': {
          const quick = Boolean(submitter?.matches('[data-quick-login]'));
          const account = await authApi.login({
            identifier: get('identifier'),
            password: raw('password'),
            ...(quick ? { quick: true } : {}),
          });
          currentAccount = account;
          loadNotificationSeenState();
          notifications = [];
          tickets = null;
          ticketsError = false;
          ticket = null;
          ticketError = false;
          themeSubmissions = null;
          themeSubmissionsError = false;
          promotions = null;
          promotionsError = false;
          myWorks = null;
          myWorksError = false;
          workReviews = null;
          workReviewsError = false;
          inviteCodes = null;
          inviteCodesError = false;
          await Promise.all([
            refreshContent(),
            refreshCheckin(),
            refreshShop(),
            refreshPointShop(),
            refreshAnnouncementReads(),
            refreshHuntsData(),
          ]);
          enforceSkinAccess();
          navigate(consumeLoginReturn() ?? '#/profile');
          if (quick && getSettings().notifications) {
            showToast(t('auth.quickLoginSuccess'));
          }
          break;
        }
        case 'register': {
          const account = await authApi.register({
            handle: get('handle').toLowerCase(),
            name: get('name'),
            email: get('email'),
            password: raw('password'),
          });
          currentAccount = account;
          loadNotificationSeenState();
          notifications = [];
          tickets = null;
          ticketsError = false;
          ticket = null;
          ticketError = false;
          themeSubmissions = null;
          themeSubmissionsError = false;
          promotions = null;
          promotionsError = false;
          myWorks = null;
          myWorksError = false;
          workReviews = null;
          workReviewsError = false;
          inviteCodes = null;
          inviteCodesError = false;
          await Promise.all([
            refreshContent(),
            refreshCheckin(),
            refreshShop(),
            refreshPointShop(),
            refreshAnnouncementReads(),
            refreshHuntsData(),
          ]);
          enforceSkinAccess();
          navigate(consumeLoginReturn() ?? '#/profile');
          break;
        }
        case 'register-invite': {
          const account = await authApi.register({
            inviteCode: get('inviteCode'),
            handle: get('handle').toLowerCase(),
            name: get('name'),
            password: raw('password'),
          });
          currentAccount = account;
          loadNotificationSeenState();
          notifications = [];
          tickets = null;
          ticketsError = false;
          ticket = null;
          ticketError = false;
          themeSubmissions = null;
          themeSubmissionsError = false;
          promotions = null;
          promotionsError = false;
          myWorks = null;
          myWorksError = false;
          workReviews = null;
          workReviewsError = false;
          inviteCodes = null;
          inviteCodesError = false;
          await Promise.all([
            refreshContent(),
            refreshCheckin(),
            refreshShop(),
            refreshPointShop(),
            refreshAnnouncementReads(),
            refreshHuntsData(),
          ]);
          enforceSkinAccess();
          navigate(consumeLoginReturn() ?? '#/profile');
          break;
        }
        case 'work': {
          const fileInput = form.querySelector<HTMLInputElement>('input[name="file"]');
          const archive = fileInput?.files?.[0];
          if (!archive && !get('preview')) {
            showError(t('works.previewRequired'));
            restoreButton();
            break;
          }
          const work = archive
            ? await contentApi.createWorkWithUpload(new FormData(form))
            : await contentApi.createWork({
                icon: get('icon') as IconName,
                title: get('title'),
                titleEn: get('titleEn'),
                summary: get('summary'),
                summaryEn: get('summaryEn'),
                tags: splitTags(get('tags')),
                preview: get('preview'),
              });
          await refreshContent();
          if (work.reviewStatus === 'pending') {
            navigate('#/works/mine');
            if (getSettings().notifications) {
              showToast(translate(getSettings().language, 'works.submittedForReview'));
            }
          } else {
            navigate(`#/works/${encodeURIComponent(work.id)}`);
          }
          break;
        }
        case 'discussion': {
          const discussion = await contentApi.createDiscussion({
            title: get('title'),
            titleEn: get('titleEn'),
            summary: get('summary'),
            summaryEn: get('summaryEn'),
            tags: splitTags(get('tags')),
          });
          await refreshContent();
          navigate(`#/discussions/${encodeURIComponent(discussion.id)}`);
          break;
        }
        case 'work-edit': {
          const workId = form.dataset.workId ?? '';
          if (!workId) break;
          const fileInput = form.querySelector<HTMLInputElement>('input[name="file"]');
          const archive = fileInput?.files?.[0];
          const previewInput = form.querySelector<HTMLInputElement>('input[name="preview"]');
          const purposeInput = form.querySelector<HTMLTextAreaElement>('textarea[name="bridgePurpose"]');
          const work = archive
            ? await contentApi.updateWorkWithUpload(workId, new FormData(form))
            : await contentApi.updateWork(workId, {
                icon: get('icon') as IconName,
                title: get('title'),
                titleEn: get('titleEn'),
                summary: get('summary'),
                summaryEn: get('summaryEn'),
                tags: splitTags(get('tags')),
                preview: previewInput?.value.trim() || undefined,
                bridgePurpose: purposeInput ? purposeInput.value.trim() : undefined,
              });
          await refreshContent();
          if (work.reviewStatus === 'pending' || work.reviewStatus === 'rejected') {
            navigate('#/works/mine');
            if (getSettings().notifications) {
              showToast(translate(getSettings().language, 'works.submittedForReview'));
            }
          } else {
            navigate(`#/works/${encodeURIComponent(work.id)}`);
            if (getSettings().notifications) {
              showToast(translate(getSettings().language, 'works.updateSuccess'));
            }
          }
          break;
        }
        case 'reply': {
          const discussionId = form.dataset.discussionId ?? '';
          await contentApi.createReply(discussionId, { body: raw('body').trim() });
          await refreshContent();
          render({ entering: false });
          break;
        }
        case 'announcement': {
          const pinnedInput = form.querySelector<HTMLInputElement>('input[name="pinned"]');
          await contentApi.createAnnouncement({
            title: get('title'),
            titleEn: get('titleEn'),
            body: raw('body').trim(),
            bodyEn: raw('bodyEn').trim(),
            linkUrl: get('linkUrl'),
            linkLabel: get('linkLabel'),
            linkLabelEn: get('linkLabelEn'),
            pinned: pinnedInput?.checked === true,
          });
          await refreshContent();
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'announcements.published'));
          }
          break;
        }
        case 'announcement-edit': {
          const id = form.dataset.id ?? '';
          if (!id) break;
          const pinnedInput = form.querySelector<HTMLInputElement>('input[name="pinned"]');
          await contentApi.updateAnnouncement(id, {
            title: get('title'),
            titleEn: get('titleEn'),
            body: raw('body').trim(),
            bodyEn: raw('bodyEn').trim(),
            linkUrl: get('linkUrl'),
            linkLabel: get('linkLabel'),
            linkLabelEn: get('linkLabelEn'),
            pinned: pinnedInput?.checked === true,
          });
          await refreshContent();
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'announcements.updated'));
          }
          break;
        }
        case 'points-adjust': {
          const delta = Number(get('delta'));
          if (!Number.isInteger(delta) || delta === 0) {
            showError(t('points.invalidDelta'));
            restoreButton();
            break;
          }
          const result = await contentApi.adjustPoints({
            handle: get('handle').toLowerCase(),
            delta,
            reason: get('reason'),
          });
          const [adjustments] = await Promise.all([
            contentApi.getPointAdjustments(),
            refreshContent(),
            refreshCheckin(),
            refreshShop(),
            refreshPointShop(),
          ]);
          pointAdjustments = adjustments.adjustments;
          pointAdjustmentsError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(
              translate(getSettings().language, 'points.adjusted', {
                handle: result.adjustment.handle,
                delta: `${result.adjustment.delta > 0 ? '+' : ''}${result.adjustment.delta}`,
              }),
            );
          }
          break;
        }
        case 'hunt': {
          const rows = [
            ...form.querySelectorAll<HTMLElement>('[data-hunt-target-row]'),
          ];
          if (rows.length === 0) {
            showError(t('hunts.targetRequired'));
            restoreButton();
            break;
          }
          const targets: Array<{
            contentType: HuntTargetType;
            content: string;
            placement: string;
          }> = [];
          let invalidTarget = false;
          for (const row of rows) {
            const contentType = row.querySelector<HTMLSelectElement>('[data-hunt-target-type]')
              ?.value;
            const content =
              row.querySelector<HTMLTextAreaElement>('[data-hunt-target-content]')?.value.trim() ??
              '';
            const placementMode =
              row.querySelector<HTMLSelectElement>('[data-hunt-target-placement]')?.value ??
              'random';
            const placement =
              placementMode === 'specified'
                ? (row.querySelector<HTMLInputElement>('[data-hunt-target-link]')?.value.trim() ??
                  '')
                : 'random';
            if (
              (contentType !== 'text' && contentType !== 'svg') ||
              !content
            ) {
              showError(t('hunts.targetRequired'));
              restoreButton();
              invalidTarget = true;
              break;
            }
            if (!isValidHuntPlacement(placement)) {
              showError(
                t(
                  isSpecificWorkPage(placement)
                    ? 'hunts.targetWorkNotAllowed'
                    : 'hunts.invalidPlacement',
                ),
              );
              restoreButton();
              invalidTarget = true;
              break;
            }
            targets.push({ contentType, content, placement });
          }
          if (invalidTarget) break;
          const rewardType = get('rewardType') === 'theme' ? 'theme' : 'points';
          const rewardPoints = Number(get('rewardPoints'));
          if (
            rewardType === 'points' &&
            (!Number.isInteger(rewardPoints) || rewardPoints < 1)
          ) {
            showError(t('hunts.invalidPoints'));
            restoreButton();
            break;
          }
          const rewardThemeId = get('rewardThemeId');
          if (rewardType === 'theme' && !rewardThemeId) {
            showError(t('hunts.rewardThemeRequired'));
            restoreButton();
            break;
          }
          const endsInput =
            form.querySelector<HTMLInputElement>('input[name="endsAt"]')?.value ?? '';
          const endsMs = endsInput ? Date.parse(endsInput) : NaN;
          if (endsInput && !Number.isFinite(endsMs)) {
            showError(t('promotions.endsAtInvalid'));
            restoreButton();
            break;
          }
          await contentApi.createHunt({
            title: get('title'),
            description: raw('description').trim(),
            rewardType,
            ...(rewardType === 'points'
              ? { rewardPoints }
              : { rewardThemeId }),
            endsAt: Number.isFinite(endsMs) ? new Date(endsMs).toISOString() : undefined,
            targets,
          });
          await refreshHuntsAfterAdminChange();
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(t('hunts.created'));
          }
          break;
        }
        case 'checkin': {
          const result = await contentApi.checkIn();
          checkinState = result.checkin;
          render({ entering: false });
          void loadHomeNotificationData();
          if (getSettings().notifications) {
            const bonus = result.bonusPoints ?? 0;
            showToast(
              translate(
                getSettings().language,
                bonus > 0 ? 'checkin.successBonus' : 'checkin.success',
                {
                  points: result.earned ?? result.checkin.checkInPoints,
                  ...(bonus > 0 ? { bonus } : {}),
                },
              ),
            );
          }
          break;
        }
        case 'point-shop-use': {
          const date = get('date');
          if (!date) {
            showError(t('shop.makeupDateRequired'));
            restoreButton();
            break;
          }
          const result = await contentApi.useMakeupCard(date);
          pointShop = result.pointShop;
          checkinState = result.checkin;
          if (shopState) shopState = { ...shopState, points: result.points };
          render({ entering: false });
          if (getSettings().notifications) showToast(t('shop.makeupUsedSuccess'));
          break;
        }
        case 'newyear-wish': {
          const body = raw('body').trim();
          if (!body) {
            showError(t('newyear.wishRequired'));
            restoreButton();
            break;
          }
          if (body.length > NEWYEAR_WISH_MAX_LENGTH) {
            showError(t('newyear.wishTooLong', { max: NEWYEAR_WISH_MAX_LENGTH }));
            restoreButton();
            break;
          }
          const state = await contentApi.submitNewyearWish(body);
          newyear = state;
          newyearError = false;
          render({ entering: false });
          if (getSettings().notifications) showToast(t('newyear.wishSuccess'));
          break;
        }
        case 'role': {
          const handle = form.dataset.handle ?? '';
          const accessRole = get('accessRole') as SetRoleInput['accessRole'];
          const reason = get('reason');
          if (accessRole === 'banned' && !reason) {
            showError(t('roles.reasonRequired'));
            restoreButton();
            break;
          }
          const banUntilInput =
            form.querySelector<HTMLInputElement>('input[name="banExpiresAt"]')?.value ?? '';
          const banUntilMs = banUntilInput ? Date.parse(banUntilInput) : NaN;
          if (accessRole === 'banned' && banUntilInput && !Number.isFinite(banUntilMs)) {
            showError(t('roles.banUntilInvalid'));
            restoreButton();
            break;
          }
          await contentApi.setRole(handle, {
            accessRole,
            reason: accessRole === 'banned' ? reason : undefined,
            banExpiresAt:
              accessRole === 'banned' && Number.isFinite(banUntilMs)
                ? new Date(banUntilMs).toISOString()
                : undefined,
          });
          await refreshContent();
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'toast.updated'));
          }
          break;
        }
        case 'ticket': {
          const created = await contentApi.createTicket({
            title: get('title'),
            category: get('category') as TicketCategory,
            body: raw('body').trim(),
          });
          ticket = created;
          ticketError = false;
          tickets = null;
          navigate(`#/tickets/${encodeURIComponent(created.id)}`);
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'tickets.createdToast'));
          }
          break;
        }
        case 'ticket-reply': {
          const ticketId = form.dataset.ticketId ?? '';
          await contentApi.createTicketReply(ticketId, { body: raw('body').trim() });
          ticket = await contentApi.getTicket(ticketId);
          ticketError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'tickets.replyToast'));
          }
          break;
        }
        case 'ticket-status': {
          const ticketId = form.dataset.ticketId ?? '';
          const status = get('status') as TicketStatus;
          ticket = await contentApi.updateTicketStatus(ticketId, { status });
          ticketError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'tickets.statusToast'));
          }
          break;
        }
        case 'theme-submit': {
          await contentApi.createThemeSubmission({ format: raw('format') });
          themeSubmissions = await contentApi.getThemeSubmissions('mine');
          themeSubmissionsError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'themes.submitSuccess'));
          }
          break;
        }
        case 'promotion': {
          const scope: 'all' | 'selected' = get('scope') === 'selected' ? 'selected' : 'all';
          const endsInput =
            form.querySelector<HTMLInputElement>('input[name="endsAt"]')?.value ?? '';
          const endsMs = endsInput ? Date.parse(endsInput) : NaN;
          if (endsInput && !Number.isFinite(endsMs)) {
            showError(t('promotions.endsAtInvalid'));
            restoreButton();
            break;
          }
          await contentApi.createPromotion({
            scope,
            themeIds:
              scope === 'selected'
                ? data.getAll('themes').map((item) => String(item))
                : [],
            discountPercent: Number(get('discountPercent')),
            reason: raw('reason').trim(),
            endsAt: Number.isFinite(endsMs) ? new Date(endsMs).toISOString() : undefined,
          });
          await refreshThemes();
          promotions = await contentApi.getPromotions();
          promotionsError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(translate(getSettings().language, 'promotions.submitSuccess'));
          }
          break;
        }
        case 'invite': {
          const created = await contentApi.createInviteCode({ note: get('note').trim() });
          inviteCodes = await contentApi.getInviteCodes();
          inviteCodesError = false;
          render({ entering: false });
          if (getSettings().notifications) {
            showToast(
              translate(getSettings().language, 'invite.created', { code: created.code }),
            );
          }
          break;
        }
      }
    } catch (error) {
      console.error('Form submit failed', error);
      restoreButton();
      showError(errorMessage(error, t));
    }
  }

  async function handleLogout(): Promise<void> {
    try {
      await authApi.logout();
    } catch (error) {
      console.warn('Logout failed', error);
    }
    currentAccount = null;
    loadNotificationSeenState();
    notifications = [];
    announcementReads = loadGuestAnnouncementReads();
    adminTab = 'content';
    checkinState = null;
    shopState = null;
    pointShop = null;
    pointShopError = false;
    tickets = null;
    ticketsError = false;
    ticket = null;
    ticketError = false;
    themeSubmissions = null;
    themeSubmissionsError = false;
    promotions = null;
    promotionsError = false;
    myWorks = null;
    myWorksError = false;
    workReviews = null;
    workReviewsError = false;
    inviteCodes = null;
    inviteCodesError = false;
    pointLedger = null;
    pointLedgerError = false;
    pointAdjustments = null;
    pointAdjustmentsError = false;
    hunts = null;
    huntsError = false;
    adminHunts = null;
    adminHuntsError = false;
    if (getSettings().skin !== 'default') setSkin('default');
    navigate('#/home');
  }

  async function handleRedeem(button: HTMLElement): Promise<void> {
    const themeId = button.dataset.redeemTheme;
    if (!themeId) return;
    const t = translate.bind(null, getSettings().language);
    const theme = themes.find((item) => item.id === themeId);
    button.setAttribute('disabled', '');
    try {
      shopState = await contentApi.redeemTheme(themeId);
      await refreshCheckin();
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(getSettings().language, 'shop.redeemSuccess', {
            name: theme?.name[getSettings().language] ?? themeId,
          }),
        );
      }
    } catch (error) {
      console.error('Redeem failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleThemeReview(button: HTMLElement): Promise<void> {
    const id = button.dataset.id ?? '';
    const decision = button.dataset.themeReview;
    if (!id || (decision !== 'approved' && decision !== 'rejected')) return;
    const t = translate.bind(null, getSettings().language);
    const card = button.closest<HTMLElement>('[data-submission-id]');
    const note =
      card?.querySelector<HTMLInputElement>('[data-review-note]')?.value.trim() ?? '';
    button.setAttribute('disabled', '');
    try {
      const updated = await contentApi.reviewThemeSubmission(id, {
        status: decision,
        note: note || undefined,
      });
      if (themeSubmissions) {
        themeSubmissions = themeSubmissions.map((item) => (item.id === id ? updated : item));
      }
      if (decision === 'approved') await Promise.all([refreshThemes(), refreshShop()]);
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(
            getSettings().language,
            decision === 'approved' ? 'themes.reviewApproved' : 'themes.reviewRejected',
          ),
        );
      }
    } catch (error) {
      console.error('Theme review failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleThemeDelist(button: HTMLElement): Promise<void> {
    const id = button.dataset.themeDelist ?? '';
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    button.setAttribute('disabled', '');
    try {
      const updated = await contentApi.delistThemeSubmission(id);
      if (themeSubmissions) {
        themeSubmissions = themeSubmissions.map((item) => (item.id === id ? updated : item));
      }
      await Promise.all([refreshThemes(), refreshShop()]);
      enforceSkinAccess();
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(translate(getSettings().language, 'themes.delistSuccess'));
      }
    } catch (error) {
      console.error('Theme delist failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleWorkReview(button: HTMLElement): Promise<void> {
    const id = button.dataset.id ?? '';
    const decision = button.dataset.workReview;
    if (!id || (decision !== 'approved' && decision !== 'rejected')) return;
    const t = translate.bind(null, getSettings().language);
    const card = button.closest<HTMLElement>('[data-work-review-card]');
    const note =
      card?.querySelector<HTMLInputElement>('[data-work-review-note]')?.value.trim() ?? '';
    button.setAttribute('disabled', '');
    try {
      const updated = await contentApi.reviewWork(id, {
        status: decision,
        note: note || undefined,
      });
      if (workReviews) {
        workReviews =
          decision === 'approved'
            ? workReviews.filter((item) => item.id !== id)
            : workReviews.map((item) => (item.id === id ? updated : item));
      }
      if (decision === 'approved') await refreshContent();
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(
            getSettings().language,
            decision === 'approved' ? 'works.reviewApproved' : 'works.reviewRejected',
          ),
        );
      }
    } catch (error) {
      console.error('Work review failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleCancelPromotion(button: HTMLElement): Promise<void> {
    const id = button.dataset.promotionDelete ?? '';
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    button.setAttribute('disabled', '');
    try {
      await contentApi.deletePromotion(id);
      await refreshThemes();
      promotions = await contentApi.getPromotions();
      promotionsError = false;
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(translate(getSettings().language, 'promotions.cancelled'));
      }
    } catch (error) {
      console.error('Cancel promotion failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleDelete(button: HTMLElement): Promise<void> {
    const id = button.dataset.id ?? '';
    const action = button.dataset.action;
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    if (button.dataset.confirm !== 'true') {
      button.dataset.confirm = 'true';
      button.textContent = t('admin.confirmDelete');
      return;
    }
    button.setAttribute('disabled', '');
    try {
      if (action === 'delete-work') {
        await contentApi.deleteWork(id);
      } else if (action === 'delete-announcement') {
        await contentApi.deleteAnnouncement(id);
      } else if (action === 'delete-discussion') {
        await contentApi.deleteDiscussion(id);
      } else {
        return;
      }
      await refreshContent();
      if (action === 'delete-work') {
        if (myWorks) myWorks = myWorks.filter((item) => item.id !== id);
        if (workReviews) workReviews = workReviews.filter((item) => item.id !== id);
      }
      if (action === 'delete-work' && route.name === 'work' && route.id === id) {
        navigate('#/works');
      } else if (action === 'delete-discussion' && route.name === 'discussion' && route.id === id) {
        navigate('#/discussions');
      } else {
        render({ entering: false });
      }
      if (getSettings().notifications) {
        showToast(translate(getSettings().language, 'admin.deleted'));
      }
    } catch (error) {
      console.error('Delete failed', error);
      button.removeAttribute('disabled');
      button.dataset.confirm = 'false';
      button.textContent = t('admin.delete');
      showToast(errorMessage(error, t));
    }
  }

  async function refreshHuntsAfterAdminChange(): Promise<void> {
    const [adminList, publicList] = await Promise.all([
      contentApi.getAdminHunts(),
      contentApi.getHunts(),
    ]);
    adminHunts = adminList;
    adminHuntsError = false;
    hunts = publicList;
    huntsError = false;
  }

  async function handleHuntFind(button: HTMLButtonElement): Promise<void> {
    const huntId = button.dataset.huntId ?? '';
    const targetId = button.dataset.huntTarget ?? '';
    if (!huntId || !targetId) return;
    const t = translate.bind(null, getSettings().language);
    button.disabled = true;
    try {
      const result = await contentApi.findHuntTarget(huntId, targetId);
      if (hunts) {
        hunts = hunts.map((hunt) => (hunt.id === result.hunt.id ? result.hunt : hunt));
      }
      if (result.newlyCompleted) {
        await Promise.all([refreshCheckin(), refreshShop()]);
        if (getSettings().notifications) {
          if (result.hunt.rewardType === 'theme') {
            const theme = themes.find((item) => item.id === result.hunt.rewardThemeId);
            showToast(
              t('hunts.completedTheme', {
                name: theme ? theme.name[getSettings().language] : result.hunt.rewardThemeId ?? '',
              }),
            );
          } else {
            showToast(t('hunts.completedPoints', { points: result.hunt.rewardPoints }));
          }
        }
      } else if (getSettings().notifications) {
        showToast(t('hunts.foundToast'));
      }
      if (route.name === 'hunts' || result.newlyCompleted) {
        render({ entering: false });
      } else {
        applyHuntMarkers();
      }
    } catch (error) {
      console.error('Find hunt target failed', error);
      button.disabled = false;
      showToast(errorMessage(error, t));
    }
  }

  async function handleHuntHint(button: HTMLButtonElement): Promise<void> {
    const huntId = button.dataset.huntId ?? '';
    const targetId = button.dataset.huntTarget ?? '';
    if (!huntId || !targetId) return;
    const t = translate.bind(null, getSettings().language);
    button.disabled = true;
    try {
      const result = await contentApi.hintHuntTarget(huntId, targetId);
      if (hunts) {
        hunts = hunts.map((hunt) => (hunt.id === result.hunt.id ? result.hunt : hunt));
      }
      pointShop = result.pointShop;
      if (shopState) shopState = { ...shopState, points: result.points };
      render({ entering: false });
      if (getSettings().notifications) showToast(t('hunts.hintToast'));
    } catch (error) {
      console.error('Hunt hint failed', error);
      button.disabled = false;
      showToast(errorMessage(error, t));
    }
  }

  async function handlePointShopBuy(button: HTMLButtonElement): Promise<void> {
    const itemKey = button.dataset.pointShopBuy ?? '';
    const badgeId = button.dataset.badgeId;
    if (!itemKey) return;
    const t = translate.bind(null, getSettings().language);
    button.disabled = true;
    try {
      const result = await contentApi.buyPointShopItem(
        badgeId ? { itemKey, badgeId } : { itemKey },
      );
      pointShop = result.pointShop;
      if (shopState) shopState = { ...shopState, points: result.points };
      if (badgeId) await refreshContent();
      render({ entering: false });
      if (getSettings().notifications) showToast(t('shop.pointBuySuccess'));
    } catch (error) {
      console.error('Point shop purchase failed', error);
      button.disabled = false;
      showToast(errorMessage(error, t));
    }
  }

  async function handleTicketUrgent(button: HTMLButtonElement): Promise<void> {
    const ticketId = button.dataset.ticketUrgent ?? '';
    if (!ticketId) return;
    const t = translate.bind(null, getSettings().language);
    button.disabled = true;
    try {
      const result = await contentApi.makeTicketUrgent(ticketId);
      ticket = result.ticket;
      if (tickets) {
        tickets = tickets.map((item) =>
          item.id === result.ticket.id ? { ...item, urgent: true } : item,
        );
      }
      pointShop = result.pointShop;
      if (shopState) shopState = { ...shopState, points: result.points };
      render({ entering: false });
      if (getSettings().notifications) showToast(t('tickets.urgentToast'));
    } catch (error) {
      console.error('Ticket urgent failed', error);
      button.disabled = false;
      showToast(errorMessage(error, t));
    }
  }

  async function handleHuntToggle(button: HTMLElement): Promise<void> {
    const id = button.dataset.huntToggle ?? '';
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    const active = button.dataset.active !== 'true';
    button.setAttribute('disabled', '');
    try {
      await contentApi.setHuntActive(id, { active });
      await refreshHuntsAfterAdminChange();
      render({ entering: false });
      if (getSettings().notifications) showToast(t('toast.updated'));
    } catch (error) {
      console.error('Toggle hunt failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  async function handleHuntDelete(button: HTMLElement): Promise<void> {
    const id = button.dataset.huntDelete ?? '';
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    if (button.dataset.confirm !== 'true') {
      button.dataset.confirm = 'true';
      button.textContent = t('admin.confirmDelete');
      return;
    }
    button.setAttribute('disabled', '');
    try {
      await contentApi.deleteHunt(id);
      await refreshHuntsAfterAdminChange();
      render({ entering: false });
      if (getSettings().notifications) showToast(t('admin.deleted'));
    } catch (error) {
      console.error('Delete hunt failed', error);
      button.removeAttribute('disabled');
      button.dataset.confirm = 'false';
      button.textContent = t('admin.delete');
      showToast(errorMessage(error, t));
    }
  }

  async function handleToggleAnnouncementPin(button: HTMLElement): Promise<void> {
    const id = button.dataset.id ?? '';
    if (!id) return;
    const t = translate.bind(null, getSettings().language);
    const pinned = button.dataset.pinned !== 'true';
    button.setAttribute('disabled', '');
    try {
      await contentApi.setAnnouncementPin(id, { pinned });
      await refreshContent();
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(
            getSettings().language,
            pinned ? 'announcements.pinnedToast' : 'announcements.unpinnedToast',
          ),
        );
      }
    } catch (error) {
      console.error('Toggle announcement pin failed', error);
      button.removeAttribute('disabled');
      showToast(errorMessage(error, t));
    }
  }

  root.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const checkinNotification = target?.closest<HTMLElement>(
      '[data-notification-action="checkin"]',
    );
    if (checkinNotification) {
      event.preventDefault();
      const checkinForm = root.querySelector<HTMLFormElement>('form[data-form="checkin"]');
      if (checkinForm) checkinForm.requestSubmit();
      else navigate('#/home');
      return;
    }
    const notificationItem = target?.closest<HTMLElement>('[data-notification-kind]');
    if (notificationItem) markNotificationSeen(notificationItem);
    const logout = target?.closest<HTMLElement>('[data-action="logout"]');
    if (logout) {
      event.preventDefault();
      void handleLogout();
      return;
    }
    const huntFindButton = target?.closest<HTMLButtonElement>('[data-hunt-find]');
    if (huntFindButton) {
      event.preventDefault();
      void handleHuntFind(huntFindButton);
      return;
    }
    const huntHintButton = target?.closest<HTMLButtonElement>('[data-hunt-hint]');
    if (huntHintButton) {
      event.preventDefault();
      void handleHuntHint(huntHintButton);
      return;
    }
    const pointShopBuy = target?.closest<HTMLButtonElement>('[data-point-shop-buy]');
    if (pointShopBuy) {
      event.preventDefault();
      void handlePointShopBuy(pointShopBuy);
      return;
    }
    const ticketUrgentButton = target?.closest<HTMLButtonElement>('[data-ticket-urgent]');
    if (ticketUrgentButton) {
      event.preventDefault();
      void handleTicketUrgent(ticketUrgentButton);
      return;
    }
    const huntToggleButton = target?.closest<HTMLElement>('[data-hunt-toggle]');
    if (huntToggleButton) {
      event.preventDefault();
      void handleHuntToggle(huntToggleButton);
      return;
    }
    const huntDeleteButton = target?.closest<HTMLElement>('[data-hunt-delete]');
    if (huntDeleteButton) {
      event.preventDefault();
      void handleHuntDelete(huntDeleteButton);
      return;
    }
    const huntAddTargetButton = target?.closest<HTMLElement>('[data-hunt-add-target]');
    if (huntAddTargetButton) {
      event.preventDefault();
      const form = huntAddTargetButton.closest<HTMLFormElement>('form[data-form="hunt"]');
      const builder = form?.querySelector<HTMLElement>('[data-hunt-targets]');
      const template = form?.querySelector<HTMLTemplateElement>('#hunt-target-template');
      if (builder && template) builder.append(template.content.cloneNode(true));
      return;
    }
    const huntRemoveTargetButton = target?.closest<HTMLElement>('[data-hunt-remove-target]');
    if (huntRemoveTargetButton) {
      event.preventDefault();
      huntRemoveTargetButton.closest<HTMLElement>('[data-hunt-target-row]')?.remove();
      return;
    }
    const announcementEditToggle = target?.closest<HTMLElement>(
      '[data-action="toggle-announcement-edit"]',
    );
    if (announcementEditToggle) {
      event.preventDefault();
      const row = announcementEditToggle.closest<HTMLElement>('.announcement-admin-row');
      const editForm = row?.querySelector<HTMLFormElement>('form[data-form="announcement-edit"]');
      if (editForm) {
        editForm.hidden = !editForm.hidden;
        announcementEditToggle.setAttribute('aria-expanded', String(!editForm.hidden));
        if (!editForm.hidden) {
          editForm.querySelector<HTMLInputElement>('input[name="title"]')?.focus();
        }
      }
      return;
    }
    const adminPageButton = target?.closest<HTMLElement>('[data-admin-page]');
    if (adminPageButton && !(adminPageButton as HTMLButtonElement).disabled) {
      event.preventDefault();
      const name = adminPageButton.dataset.adminPageTarget ?? '';
      const page = Number(adminPageButton.dataset.adminPage ?? '1');
      if (name && Number.isInteger(page) && page >= 1) {
        adminListState[name] = {
          query: adminListState[name]?.query ?? '',
          page,
        };
        applyAdminListControls();
        root.querySelector<HTMLElement>(`[data-admin-list="${name}"]`)?.scrollIntoView({
          block: 'nearest',
        });
      }
      return;
    }
    const pinButton = target?.closest<HTMLElement>('[data-action="toggle-announcement-pin"]');
    if (pinButton) {
      event.preventDefault();
      void handleToggleAnnouncementPin(pinButton);
      return;
    }
    const deleteButton = target?.closest<HTMLElement>(
      '[data-action="delete-work"], [data-action="delete-discussion"], [data-action="delete-announcement"]',
    );
    if (deleteButton) {
      event.preventDefault();
      void handleDelete(deleteButton);
      return;
    }
    const fullscreenButton = target?.closest<HTMLElement>('[data-action="fullscreen-preview"]');
    if (fullscreenButton) {
      event.preventDefault();
      const frame = root.querySelector<HTMLElement>('.preview-frame');
      if (frame) {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else if (typeof frame.requestFullscreen === 'function') {
          void frame.requestFullscreen().catch(() => {});
        } else {
          const legacy = frame as HTMLElement & { webkitRequestFullscreen?: () => void };
          legacy.webkitRequestFullscreen?.();
        }
      }
      return;
    }
    const accentButton = target?.closest<HTMLElement>('[data-accent]');
    if (accentButton) {
      event.preventDefault();
      setAccentColor(accentButton.dataset.accent ?? '');
      render({ entering: false });
      return;
    }
    const themePick = target?.closest<HTMLElement>('[data-theme-pick]');
    if (themePick) {
      event.preventDefault();
      const id = themePick.dataset.themePick;
      if (!id || !themes.some((item) => item.id === id)) return;
      if (!canUseSkin(id)) {
        navigate('#/shop');
        return;
      }
      setSkin(id);
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(getSettings().language, 'themes.switched', {
            name: themes.find((item) => item.id === id)?.name[getSettings().language] ?? id,
          }),
        );
      }
      return;
    }
    const themeApply = target?.closest<HTMLElement>('[data-theme-apply]');
    if (themeApply) {
      event.preventDefault();
      const id = themeApply.dataset.themeApply;
      if (!id || !themes.some((item) => item.id === id)) return;
      if (!canUseSkin(id)) return;
      setSkin(id);
      if (themeApply.dataset.previewApply === 'true') {
        navigate('#/shop');
        if (getSettings().notifications) {
          showToast(
            translate(getSettings().language, 'themes.switched', {
              name: themes.find((item) => item.id === id)?.name[getSettings().language] ?? id,
            }),
          );
        }
        return;
      }
      render({ entering: false });
      if (getSettings().notifications) {
        showToast(
          translate(getSettings().language, 'themes.switched', {
            name: themes.find((item) => item.id === id)?.name[getSettings().language] ?? id,
          }),
        );
      }
      return;
    }
    const previewToggle = target?.closest<HTMLElement>('[data-preview-toggle]');
    if (previewToggle) {
      event.preventDefault();
      if (route.name === 'themePreview' && previewTheme) {
        previewAppearance = previewAppearance === 'light' ? 'dark' : 'light';
        render({ entering: false });
      }
      return;
    }
    const redeemButton = target?.closest<HTMLElement>('[data-redeem-theme]');
    if (redeemButton) {
      event.preventDefault();
      void handleRedeem(redeemButton);
      return;
    }
    const reviewButton = target?.closest<HTMLElement>('[data-theme-review]');
    if (reviewButton) {
      event.preventDefault();
      void handleThemeReview(reviewButton);
      return;
    }
    const workReviewButton = target?.closest<HTMLElement>('[data-work-review]');
    if (workReviewButton) {
      event.preventDefault();
      void handleWorkReview(workReviewButton);
      return;
    }
    const delistButton = target?.closest<HTMLElement>('[data-theme-delist]');
    if (delistButton) {
      event.preventDefault();
      if (delistButton.dataset.confirm !== 'true') {
        delistButton.dataset.confirm = 'true';
        delistButton.textContent = translate(getSettings().language, 'themes.confirmDelist');
        return;
      }
      void handleThemeDelist(delistButton);
      return;
    }
    const promotionDelete = target?.closest<HTMLElement>('[data-promotion-delete]');
    if (promotionDelete) {
      event.preventDefault();
      if (promotionDelete.dataset.confirm !== 'true') {
        promotionDelete.dataset.confirm = 'true';
        promotionDelete.textContent = translate(getSettings().language, 'promotions.confirmCancel');
        return;
      }
      void handleCancelPromotion(promotionDelete);
      return;
    }
    const adminTabButton = target?.closest<HTMLElement>('[data-admin-tab]');
    if (adminTabButton) {
      event.preventDefault();
      const tab = adminTabButton.dataset.adminTab;
      if (
        tab === 'content' ||
        tab === 'review' ||
        tab === 'points' ||
        tab === 'hunts' ||
        tab === 'operations' ||
        tab === 'permissions'
      ) {
        adminTab = tab;
        render({ entering: false });
        window.scrollTo({ top: 0 });
      }
      return;
    }
    const filterButton = target?.closest<HTMLElement>('[data-action="filter-announcements"]');
    if (filterButton) {
      event.preventDefault();
      const kind = filterButton.dataset.kind ?? 'all';
      root.querySelectorAll<HTMLElement>('.announcement-tab').forEach((tab) => {
        const active = tab.dataset.kind === kind;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      root.querySelectorAll<HTMLElement>('.announcement-card').forEach((card) => {
        card.hidden = kind !== 'all' && card.dataset.kind !== kind;
      });
      const empty = root.querySelector<HTMLElement>('.announcement-empty');
      if (empty) {
        empty.hidden = [...root.querySelectorAll<HTMLElement>('.announcement-card')].some(
          (card) => !card.hidden,
        );
      }
      return;
    }
    const toggle = target?.closest<HTMLElement>('[data-setting]');
    if (!toggle) return;
    const key = toggle.dataset.setting;
    if (!key || !isSettingKey(key)) return;
    const next = updateSetting(key);
    render({ entering: false, focusSetting: key });
    if (next.notifications) {
      showToast(translate(next.language, 'toast.updated'));
    }
  });

  root.addEventListener('submit', (event) => {
    const form = event.target as HTMLFormElement | null;
    if (!form || !form.matches('form[data-form]')) return;
    event.preventDefault();
    const submitter = (event as SubmitEvent).submitter as HTMLElement | null;
    void handleForm(form, submitter);
  });

  root.addEventListener('change', (event) => {
    const control = event.target as HTMLInputElement | HTMLSelectElement | null;
    if (control?.matches('select[data-hunt-target-placement]')) {
      const row = control.closest<HTMLElement>('[data-hunt-target-row]');
      const field = row?.querySelector<HTMLElement>('[data-hunt-target-link-field]');
      if (field) field.hidden = control.value !== 'specified';
      if (field && !field.hidden) {
        row?.querySelector<HTMLInputElement>('[data-hunt-target-link]')?.focus();
      }
      return;
    }
    if (control?.matches('select[name="rewardType"]')) {
      const form = control.closest<HTMLFormElement>('form[data-form="hunt"]');
      const active = control.value === 'theme' ? 'theme' : 'points';
      form?.querySelectorAll<HTMLElement>('[data-hunt-reward-field]').forEach((field) => {
        field.hidden = field.dataset.huntRewardField !== active;
      });
      return;
    }
    if (!control?.matches('input[data-accent-picker]')) return;
    setAccentColor(control.value);
    render({ entering: false });
  });

  root.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement | null;
    if (!input?.matches('input[data-admin-search]')) return;
    const name = input.dataset.adminSearch ?? '';
    if (!name) return;
    adminListState[name] = { query: input.value, page: 1 };
    applyAdminListControls();
  });

  window.addEventListener('hashchange', () => {
    const nextHash = canonicalRouteHash(window.location.hash);
    if (nextHash !== window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }
    route = parseRoute(nextHash);
    render({ entering: true });
    window.scrollTo({ top: 0 });
    void loadTicketRouteData();
    void loadHomeNotificationData();
    void loadThemeSubmissionsRouteData();
    void loadPromotionsRouteData();
    void loadPointShopRouteData();
    void loadNewyearRouteData();
    void loadThemePreviewRouteData();
    void loadMyWorksRouteData();
    void loadWorkReviewsRouteData();
    void loadInviteCodesRouteData();
    void loadPointLedgerRouteData();
    void loadPointAdjustmentsRouteData();
    void loadHuntsRouteData();
    void loadAdminHuntsRouteData();
  });

  render({ entering: true });
  void loadTicketRouteData();
  void loadHomeNotificationData();
  void loadThemeSubmissionsRouteData();
  void loadPromotionsRouteData();
    void loadPointShopRouteData();
    void loadNewyearRouteData();
  void loadThemePreviewRouteData();
  void loadMyWorksRouteData();
  void loadWorkReviewsRouteData();
  void loadInviteCodesRouteData();
  void loadPointLedgerRouteData();
  void loadPointAdjustmentsRouteData();
  void loadHuntsRouteData();
  void loadAdminHuntsRouteData();
}
const ANNOUNCEMENT_READS_GUEST_KEY = 'zerobyte.announcement.reads.guest';

/** 旧「找一找」页面地址是 #/hunts；现在统一为 #/activities。 */
function canonicalRouteHash(hash: string): string {
  return /^#\/hunts(?:\/)?$/.test(hash) ? '#/activities' : hash;
}

const NOTIFICATION_STATE_PREFIX = 'zerobyte.notifications.v1.';

interface NotificationSeenState {
  /** 已完成初始化的通知类别（themes / discussions / tickets / points） */
  baselined: string[];
  seenThemeIds: string[];
  seenPointIds: string[];
  seenTicketUpdates: Record<string, string>;
  seenReplyIds: string[];
}

function createNotificationSeenState(): NotificationSeenState {
  return {
    baselined: [],
    seenThemeIds: [],
    seenPointIds: [],
    seenTicketUpdates: {},
    seenReplyIds: [],
  };
}

function parseNotificationSeenState(raw: string | null): NotificationSeenState {
  const state = createNotificationSeenState();
  if (!raw) return state;
  try {
    const data = JSON.parse(raw) as Partial<NotificationSeenState> | null;
    if (!data || typeof data !== 'object') return state;
    const strings = (value: unknown): string[] =>
      Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    state.baselined = strings(data.baselined);
    state.seenThemeIds = strings(data.seenThemeIds);
    state.seenPointIds = strings(data.seenPointIds);
    state.seenReplyIds = strings(data.seenReplyIds);
    if (
      data.seenTicketUpdates &&
      typeof data.seenTicketUpdates === 'object' &&
      !Array.isArray(data.seenTicketUpdates)
    ) {
      for (const [key, value] of Object.entries(data.seenTicketUpdates)) {
        if (typeof value === 'string') state.seenTicketUpdates[key] = value;
      }
    }
  } catch {
    return createNotificationSeenState();
  }
  return state;
}

const POINT_TYPE_MESSAGE_KEYS: Record<PointLedgerType, MessageKey> = {
  checkin: 'points.types.checkin',
  theme_earning: 'points.types.theme_earning',
  theme_purchase: 'points.types.theme_purchase',
  work_points: 'points.types.work_points',
  admin_adjustment: 'points.types.admin_adjustment',
  activity_reward: 'points.types.activity_reward',
  point_shop_purchase: 'points.types.point_shop_purchase',
};

const TICKET_STATUS_MESSAGE_KEYS: Record<TicketStatus, MessageKey> = {
  open: 'tickets.status.open',
  processing: 'tickets.status.processing',
  resolved: 'tickets.status.resolved',
  closed: 'tickets.status.closed',
};

function loadGuestAnnouncementReads(): Set<string> {
  try {
    const raw = window.localStorage.getItem(ANNOUNCEMENT_READS_GUEST_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [],
    );
  } catch {
    return new Set();
  }
}

function saveGuestAnnouncementReads(ids: Set<string>): void {
  try {
    window.localStorage.setItem(ANNOUNCEMENT_READS_GUEST_KEY, JSON.stringify([...ids]));
  } catch {
    // localStorage 不可用时忽略
  }
}

function normalizeContent(next: SiteContent): SiteContent {
  return {
    ...next,
    announcements: withAnnouncementNumbers(next.announcements ?? []),
  };
}
