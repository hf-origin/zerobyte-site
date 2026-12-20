import type { MessageKey } from '../i18n';
import { escapeHtml, pick } from '../lib/html';
import type { AnnouncementKind } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

const KIND_LABEL_KEYS: Record<AnnouncementKind, MessageKey> = {
  update: 'announcements.update',
  role: 'announcements.role',
  custom: 'announcements.custom',
};

function renderAnnouncements(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const items = [...(content.announcements ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  if (items.length === 0) return '';
  const cards = items
    .map((announcement) => {
      const author =
        announcement.author === 'system' ? t('announcements.system') : `@${announcement.author}`;
      return `<article class="announcement-card card">
        <div class="announcement-head">
          <span class="announcement-kind kind-${announcement.kind}">${escapeHtml(t(KIND_LABEL_KEYS[announcement.kind]))}</span>
          <h3 class="announcement-title">${escapeHtml(pick(announcement.title, lang))}</h3>
        </div>
        <p class="announcement-body">${escapeHtml(pick(announcement.body, lang))}</p>
        <div class="announcement-meta">
          <span>${escapeHtml(author)}</span>
          <time datetime="${escapeHtml(announcement.createdAt)}">${escapeHtml(announcement.createdAt.slice(0, 10))}</time>
        </div>
      </article>`;
    })
    .join('');
  return `<section class="announcements" aria-labelledby="announcements-title">
    <h2 class="announcements-heading" id="announcements-title">${escapeHtml(t('announcements.title'))}</h2>
    <div class="announcement-list">${cards}</div>
  </section>`;
}

export function renderHome(ctx: ViewContext): ViewResult {
  const { t } = ctx;
  return {
    title: '',
    html: `<div class="statement-wrap">
      <div class="statement-panel">
        <div class="accent-line" aria-hidden="true"></div>
        <h1 class="statement">${escapeHtml(t('home.taglineLine1'))}<br />${escapeHtml(t('home.taglineLine2'))}</h1>
      </div>
    </div>
    ${renderAnnouncements(ctx)}`,
  };
}
