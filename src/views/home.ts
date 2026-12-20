import type { MessageKey } from '../i18n';
import { escapeHtml, pick } from '../lib/html';
import type { AnnouncementKind } from '../shared/types';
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

function renderAnnouncements(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const items = [...(content.announcements ?? [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const tabs = FILTERS.map(
    ({ kind, labelKey }) =>
      `<button type="button" class="announcement-tab${kind === 'all' ? ' is-active' : ''}" data-action="filter-announcements" data-kind="${kind}" aria-pressed="${kind === 'all' ? 'true' : 'false'}">${escapeHtml(t(labelKey))}</button>`,
  ).join('');
  const cards = items
    .map((announcement) => {
      const author =
        announcement.author === 'system' ? t('announcements.system') : `@${announcement.author}`;
      return `<article class="announcement-card card" data-kind="${announcement.kind}">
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
    <div class="announcements-head">
      <h2 class="announcements-heading" id="announcements-title">${escapeHtml(t('announcements.title'))}</h2>
      <div class="announcement-tabs" role="group" aria-label="${escapeHtml(t('announcements.filterLabel'))}">${tabs}</div>
    </div>
    <div class="announcement-list">${cards}</div>
    <p class="announcement-empty" hidden>${escapeHtml(t('announcements.empty'))}</p>
  </section>`;
}

function renderCheckin(ctx: ViewContext): string {
  const { currentAccount, checkin, t } = ctx;
  if (!currentAccount) {
    return `<section class="checkin-panel card checkin-guest" aria-labelledby="checkin-title">
      <h2 class="section-title" id="checkin-title">${escapeHtml(t('checkin.title'))}</h2>
      <p class="checkin-hint">${escapeHtml(t('checkin.loginHint'))}</p>
      <div class="checkin-login">
        <a class="primary-button" href="#/login">${escapeHtml(t('checkin.login'))}</a>
        <a class="text-link" href="#/register">${escapeHtml(t('checkin.register'))}</a>
      </div>
    </section>`;
  }
  if (!checkin) {
    return `<section class="checkin-panel card" aria-labelledby="checkin-title">
      <h2 class="section-title" id="checkin-title">${escapeHtml(t('checkin.title'))}</h2>
      <p class="checkin-hint">${escapeHtml(t('checkin.unavailable'))}</p>
    </section>`;
  }
  const action = checkin.checkedInToday
    ? `<button type="button" class="primary-button checkin-button" disabled>${escapeHtml(t('checkin.doneButton'))}</button>`
    : `<form class="checkin-form" data-form="checkin">
        <button type="submit" class="primary-button checkin-button">${escapeHtml(t('checkin.button'))}</button>
        <p class="form-error" data-form-error role="alert" hidden></p>
      </form>`;
  return `<section class="checkin-panel card" aria-labelledby="checkin-title">
    <div class="checkin-head">
      <h2 class="section-title" id="checkin-title">${escapeHtml(t('checkin.title'))}</h2>
      <span class="checkin-points">${escapeHtml(t('checkin.pointsLabel'))} <strong>${checkin.points}</strong></span>
    </div>
    <p class="checkin-hint">${escapeHtml(t('checkin.hint', { points: checkin.checkInPoints }))}</p>
    <div class="checkin-body">
      <div class="checkin-stat">
        <span class="checkin-stat-value">${checkin.streak}</span>
        <span class="checkin-stat-label">${escapeHtml(t('checkin.streakLabel'))}</span>
      </div>
      <div class="checkin-action">
        <span class="checkin-status">${escapeHtml(t(checkin.checkedInToday ? 'checkin.checkedToday' : 'checkin.notChecked'))}</span>
        ${action}
      </div>
    </div>
    <p class="checkin-footnote">${escapeHtml(t('checkin.unusedHint'))}</p>
  </section>`;
}

export function renderHome(ctx: ViewContext): ViewResult {
  const { t } = ctx;
  return {
    title: '',
    html: `<div class="home-layout">
      <div class="home-top">
        <div class="statement-panel">
          <div class="accent-line" aria-hidden="true"></div>
          <h1 class="statement">${escapeHtml(t('home.taglineLine1'))}<br />${escapeHtml(t('home.taglineLine2'))}</h1>
        </div>
      </div>
      <div class="home-bottom">
        ${renderAnnouncements(ctx)}
        ${renderCheckin(ctx)}
      </div>
    </div>`,
  };
}
