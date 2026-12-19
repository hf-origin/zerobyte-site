import { renderShell } from '../components/layout';
import { isSettingKey } from '../data/settings';
import { translate } from '../i18n';
import type { MessageKey, TranslateParams } from '../i18n';
import { escapeHtml } from '../lib/html';
import { createSessionApi, createSiteApi } from '../services/api';
import type { Account, SiteContent } from '../shared/types';
import { resolveView } from '../views';
import { footerOf, navKeyOf, parseRoute, routeKey } from './router';
import type { Route } from './router';
import { getSettings, initSettings, updateSetting } from './store';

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

export async function startApp(root: HTMLElement): Promise<void> {
  initSettings();

  let content: SiteContent;
  let currentAccount: Account | null;
  try {
    [content, currentAccount] = await Promise.all([
      createSiteApi().getSiteContent(),
      createSessionApi().getCurrentAccount(),
    ]);
  } catch (error) {
    console.error('Failed to load site content', error);
    renderBootError(root, translate(getSettings().language, 'error.load'));
    return;
  }

  let route: Route = parseRoute(window.location.hash);
  let lastRouteKey = '';

  function render(options: { entering?: boolean; focusSetting?: string } = {}): void {
    const settings = getSettings();
    const lang = settings.language;
    const t = (key: MessageKey, params?: TranslateParams) => translate(lang, key, params);
    const view = resolveView(route, { content, currentAccount, settings, lang, t });
    const key = routeKey(route);
    const entering = options.entering ?? key !== lastRouteKey;
    lastRouteKey = key;

    root.innerHTML = renderShell({
      t,
      active: navKeyOf(route),
      footer: footerOf(route),
      viewHtml: view.html,
      entering,
    });
    const siteName = content.site.name;
    document.title = view.title && view.title !== siteName ? `${view.title} · ${siteName}` : siteName;

    if (options.focusSetting) {
      root.querySelector<HTMLElement>(`[data-setting="${options.focusSetting}"]`)?.focus();
    }
  }

  root.addEventListener('click', (event) => {
    const target = event.target as Element | null;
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

  window.addEventListener('hashchange', () => {
    route = parseRoute(window.location.hash);
    render({ entering: true });
    window.scrollTo({ top: 0 });
  });

  render({ entering: true });
}
