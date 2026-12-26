import { escapeHtml } from '../lib/html';
import { compareAnnouncementsForDisplay, withAnnouncementNumbers } from '../shared/announcements';
import type { ViewContext, ViewResult } from './context';
import { renderAnnouncementCard, renderAnnouncementTabs } from './announcements';

function renderAnnouncements(ctx: ViewContext): string {
  const { content, t, announcementReads } = ctx;
  const unreadItems = withAnnouncementNumbers(content.announcements ?? [])
    .filter((announcement) => !announcementReads.has(announcement.id))
    .sort(compareAnnouncementsForDisplay);
  const cards = unreadItems
    .map((announcement) => renderAnnouncementCard(announcement, ctx, { read: false }))
    .join('');
  return `<section class="announcements" aria-labelledby="announcements-title">
    <div class="announcements-head">
      <div class="announcements-title-row">
        <h2 class="announcements-heading" id="announcements-title">${escapeHtml(t('announcements.title'))}</h2>
        <a class="text-link announcement-all-link" href="#/announcements">${escapeHtml(t('announcements.viewAll'))}</a>
      </div>
      <div class="announcement-tabs" role="group" aria-label="${escapeHtml(t('announcements.filterLabel'))}">${renderAnnouncementTabs(ctx)}</div>
    </div>
    <div class="announcement-list">${cards}</div>
    <p class="announcement-empty" hidden>${escapeHtml(t('announcements.emptyUnread'))} <a class="text-link" href="#/announcements">${escapeHtml(t('announcements.viewAll'))}</a></p>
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
      <span class="checkin-points">${escapeHtml(t('checkin.pointsLabel'))} <strong>${checkin.points}</strong> · <a class="text-link" href="#/points">${escapeHtml(t('points.homeLink'))}</a></span>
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
