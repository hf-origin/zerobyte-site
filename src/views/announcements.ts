import type { MessageKey } from '../i18n';
import { escapeHtml, pick } from '../lib/html';
import { compareAnnouncementsForDisplay, withAnnouncementNumbers } from '../shared/announcements';
import type { Announcement, AnnouncementKind, AnnouncementLink } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

const KIND_LABEL_KEYS: Record<AnnouncementKind, MessageKey> = {
  update: 'announcements.update',
  role: 'announcements.role',
  custom: 'announcements.custom',
};

const FILTERS: { kind: 'all' | AnnouncementKind; labelKey: MessageKey }[] = [
  { kind: 'all', labelKey: 'announcements.all' },
  { kind: 'update', labelKey: 'announcements.update' },
  { kind: 'role', labelKey: 'announcements.role' },
  { kind: 'custom', labelKey: 'announcements.custom' },
];

export const ANNOUNCEMENT_EXCERPT_LENGTH = 160;

/**
 * 安全渲染公告正文：纯文本 + 站内链接语法 [文字](#/路径)。
 * 不解析 HTML/Markdown；外部链接不会在正文中生成链接。
 */
export function renderAnnouncementBody(
  body: string,
  maxVisible?: number,
): { html: string; truncated: boolean } {
  let html = '';
  let visible = 0;
  let lastIndex = 0;
  let truncated = false;

  const appendText = (text: string): boolean => {
    if (!text) return true;
    if (maxVisible === undefined) {
      html += escapeHtml(text);
      visible += text.length;
      return true;
    }
    const remaining = maxVisible - visible;
    if (remaining <= 0) return false;
    if (text.length > remaining) {
      html += escapeHtml(text.slice(0, remaining));
      visible += remaining;
      return false;
    }
    html += escapeHtml(text);
    visible += text.length;
    return true;
  };

  const pattern = /\[([^\]\n]{1,80})\]\((#[^\s)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(body)) !== null) {
    const before = body.slice(lastIndex, match.index);
    if (!appendText(before)) {
      truncated = true;
      break;
    }
    const label = match[1];
    const href = match[2];
    if (!href.startsWith('#/')) {
      if (!appendText(match[0])) {
        truncated = true;
        break;
      }
    } else {
      if (maxVisible !== undefined) {
        const remaining = maxVisible - visible;
        if (remaining <= 0 || label.length > remaining) {
          truncated = true;
          break;
        }
      }
      html += `<a class="announcement-inline-link" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
      visible += label.length;
    }
    lastIndex = pattern.lastIndex;
  }

  if (!truncated) {
    const tail = body.slice(lastIndex);
    if (!appendText(tail)) truncated = true;
  }
  if (truncated && maxVisible !== undefined) html += '…';
  return { html, truncated };
}

export function renderAnnouncementTabs(ctx: ViewContext): string {
  return FILTERS.map(
    ({ kind, labelKey }) =>
      `<button type="button" class="announcement-tab${kind === 'all' ? ' is-active' : ''}" data-action="filter-announcements" data-kind="${kind}" aria-pressed="${kind === 'all' ? 'true' : 'false'}">${escapeHtml(ctx.t(labelKey))}</button>`,
  ).join('');
}

function renderLinkButton(link: AnnouncementLink, ctx: ViewContext): string {
  const label = link.label ? pick(link.label, ctx.lang) : ctx.t('announcements.viewLink');
  const external = !link.url.startsWith('#/');
  const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="announcement-link primary-link small" href="${escapeHtml(link.url)}"${attrs}>${escapeHtml(label)}</a>`;
}

export function renderAnnouncementCard(
  announcement: Announcement,
  ctx: ViewContext,
  options: { read?: boolean; showReadState?: boolean } = {},
): string {
  const { lang, t } = ctx;
  const author =
    announcement.author === 'system' ? t('announcements.system') : `@${announcement.author}`;
  const fullBody = pick(announcement.body, lang);
  const rendered = renderAnnouncementBody(fullBody, ANNOUNCEMENT_EXCERPT_LENGTH);
  const pinnedBadge = announcement.pinned
    ? `<span class="announcement-pin">${escapeHtml(t('announcements.pinnedBadge'))}</span>`
    : '';
  const numberBadge = `<span class="announcement-number">${escapeHtml(t('announcements.numberLabel', { number: announcement.number ?? 0 }))}</span>`;
  const kindBadge = `<span class="announcement-kind kind-${announcement.kind}">${escapeHtml(t(KIND_LABEL_KEYS[announcement.kind]))}</span>`;
  const readBadge =
    options.showReadState === true
      ? `<span class="announcement-read-state ${options.read ? 'is-read' : 'is-unread'}">${escapeHtml(t(options.read ? 'announcements.read' : 'announcements.unread'))}</span>`
      : '';
  const readMore = rendered.truncated
    ? `<a class="text-link announcement-more" href="#/announcements/${encodeURIComponent(announcement.id)}">${escapeHtml(t('announcements.readMore'))}</a>`
    : '';
  const linkHtml = announcement.link ? renderLinkButton(announcement.link, ctx) : '';
  const actions =
    readMore || linkHtml
      ? `<div class="announcement-actions">${readMore}${linkHtml}</div>`
      : '';
  return `<article class="announcement-card card${announcement.pinned ? ' is-pinned' : ''}" data-kind="${announcement.kind}" data-announcement-id="${escapeHtml(announcement.id)}">
    <div class="announcement-head">
      ${pinnedBadge}
      ${numberBadge}
      ${kindBadge}
      ${readBadge}
      <h3 class="announcement-title"><a class="announcement-title-link" href="#/announcements/${encodeURIComponent(announcement.id)}">${escapeHtml(pick(announcement.title, lang))}</a></h3>
    </div>
    <p class="announcement-body">${rendered.html}</p>
    ${actions}
    <div class="announcement-meta">
      <span>${escapeHtml(author)}</span>
      <time datetime="${escapeHtml(announcement.createdAt)}">${escapeHtml(announcement.createdAt.slice(0, 10))}</time>
    </div>
  </article>`;
}

export function renderAnnouncementsBoard(ctx: ViewContext): ViewResult {
  const { content, t, announcementReads } = ctx;
  const items = withAnnouncementNumbers(content.announcements ?? []).sort(
    compareAnnouncementsForDisplay,
  );
  const unreadCount = items.filter((item) => !announcementReads.has(item.id)).length;
  const cards = items
    .map((announcement) =>
      renderAnnouncementCard(announcement, ctx, {
        read: announcementReads.has(announcement.id),
        showReadState: true,
      }),
    )
    .join('');
  return {
    title: t('announcements.boardTitle'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('announcements.boardTitle'))}</h1>
        <div class="page-actions">
          <a class="text-link" href="#/home">${escapeHtml(t('announcements.backHome'))}</a>
        </div>
      </div>
      <p class="section-hint">${escapeHtml(t('announcements.boardHint', { total: items.length, unread: unreadCount }))}</p>
      <section class="announcements announcements-board" aria-labelledby="announcements-board-title">
        <div class="announcements-head">
          <div class="announcements-title-row">
            <h2 class="announcements-heading" id="announcements-board-title">${escapeHtml(t('announcements.title'))}</h2>
          </div>
          <div class="announcement-tabs" role="group" aria-label="${escapeHtml(t('announcements.filterLabel'))}">${renderAnnouncementTabs(ctx)}</div>
        </div>
        <div class="announcement-list">${cards}</div>
        <p class="announcement-empty" hidden>${escapeHtml(t('announcements.empty'))}</p>
      </section>`,
  };
}

export function renderAnnouncementDetail(
  announcement: Announcement,
  ctx: ViewContext,
): ViewResult {
  const { lang, t } = ctx;
  const author =
    announcement.author === 'system' ? t('announcements.system') : `@${announcement.author}`;
  const pinnedBadge = announcement.pinned
    ? `<span class="announcement-pin">${escapeHtml(t('announcements.pinnedBadge'))}</span>`
    : '';
  const body = renderAnnouncementBody(pick(announcement.body, lang));
  const linkHtml = announcement.link ? renderLinkButton(announcement.link, ctx) : '';
  return {
    title: pick(announcement.title, lang),
    html: `<a class="back-link" href="#/announcements">${escapeHtml(t('announcements.back'))}</a>
      <article class="detail-card card announcement-detail">
        <div class="announcement-head">
          ${pinnedBadge}
          <span class="announcement-number">${escapeHtml(t('announcements.numberLabel', { number: announcement.number ?? 0 }))}</span>
          <span class="announcement-kind kind-${announcement.kind}">${escapeHtml(t(KIND_LABEL_KEYS[announcement.kind]))}</span>
        </div>
        <h1 class="detail-title">${escapeHtml(pick(announcement.title, lang))}</h1>
        <div class="announcement-meta">
          <span>${escapeHtml(author)}</span>
          <time datetime="${escapeHtml(announcement.createdAt)}">${escapeHtml(announcement.createdAt.slice(0, 10))}</time>
        </div>
        <p class="announcement-body">${body.html}</p>
        ${linkHtml ? `<div class="announcement-detail-actions">${linkHtml}</div>` : ''}
      </article>`,
  };
}
