import { escapeHtml } from '../lib/html';
import type { MessageKey } from '../i18n';
import { icon } from '../components/icons';
import type { HomeNotificationKind, IconName } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

const NOTIFICATION_ICONS: Record<HomeNotificationKind, IconName> = {
  announcement: 'bell',
  checkin: 'star',
  theme: 'palette',
  ticket: 'ticket',
  points: 'card',
  discussion: 'comments',
};

const NOTIFICATION_KIND_KEYS: Record<HomeNotificationKind, MessageKey> = {
  announcement: 'notifications.kind.announcement',
  checkin: 'notifications.kind.checkin',
  theme: 'notifications.kind.theme',
  ticket: 'notifications.kind.ticket',
  points: 'notifications.kind.points',
  discussion: 'notifications.kind.discussion',
};

function renderNotifications(ctx: ViewContext): string {
  const { notifications, t } = ctx;
  const items = notifications
    .map((notification) => {
      const content = `<span class="notification-icon">${icon(NOTIFICATION_ICONS[notification.kind])}</span>
        <span class="notification-content">
          <span class="notification-head">
            <span class="notification-title">${escapeHtml(notification.title)}</span>
            <span class="notification-kind">${escapeHtml(t(NOTIFICATION_KIND_KEYS[notification.kind]))}</span>
          </span>
          <span class="notification-body">${escapeHtml(notification.body)}</span>
          ${notification.createdAt ? `<time class="notification-time" datetime="${escapeHtml(notification.createdAt)}">${escapeHtml(notification.createdAt.slice(0, 16).replace('T', ' '))}</time>` : ''}
        </span>
        <span class="notification-unread" aria-hidden="true"></span>`;
      if (notification.kind === 'checkin') {
        return `<button type="button" class="notification-item notification-item-checkin" data-notification-action="checkin" data-notification-kind="checkin">${content}</button>`;
      }
      return `<a class="notification-item" href="${escapeHtml(notification.href)}" data-notification-kind="${escapeHtml(notification.kind)}"${notification.ref ? ` data-notification-ref="${escapeHtml(notification.ref)}"` : ''}>${content}</a>`;
    })
    .join('');
  return `<section class="announcements notifications" aria-labelledby="notifications-title">
    <div class="announcements-head">
      <div class="announcements-title-row">
        <h2 class="announcements-heading" id="notifications-title">${escapeHtml(t('notifications.title'))}</h2>
        <span class="notifications-count">${escapeHtml(t('notifications.unreadCount', { count: notifications.length }))}</span>
      </div>
      <a class="text-link announcement-all-link" href="#/announcements">${escapeHtml(t('notifications.viewAnnouncements'))}</a>
    </div>
    ${items ? `<div class="announcement-list notification-list">${items}</div>` : `<p class="announcement-empty">${escapeHtml(t('notifications.empty'))} <a class="text-link" href="#/announcements">${escapeHtml(t('announcements.viewAll'))}</a></p>`}
  </section>`;
}

const CHECKIN_WEEKDAY_KEYS: MessageKey[] = [
  'checkin.weekday.mon',
  'checkin.weekday.tue',
  'checkin.weekday.wed',
  'checkin.weekday.thu',
  'checkin.weekday.fri',
  'checkin.weekday.sat',
  'checkin.weekday.sun',
];

const CHECKIN_STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  checked: 'checkin.legend.checked',
  makeup: 'checkin.legend.makeup',
  missed: 'checkin.legend.missed',
  today: 'checkin.legend.today',
  future: 'checkin.legend.future',
};

function renderCheckin(ctx: ViewContext): string {
  const { currentAccount, checkin, pointShop, t } = ctx;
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
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((checkin.streak / Math.max(1, checkin.nextMilestoneDay)) * 100)),
  );
  const [year, monthNumber] = checkin.today.split('-').map(Number);
  const leadingBlanks = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const dayCells = checkin.days
    .map((day) => {
      const statusLabel = t(CHECKIN_STATUS_LABEL_KEYS[day.status]);
      const title = `${day.date} · ${statusLabel}`;
      const mark =
        day.status === 'checked'
          ? '✓'
          : day.status === 'makeup'
            ? '补'
            : day.status === 'today'
              ? '今'
              : day.status === 'missed'
                ? '·'
                : '';
      return `<span class="checkin-day is-${day.status}" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">
        <span class="checkin-day-number">${day.day}</span>
        ${mark ? `<span class="checkin-day-mark" aria-hidden="true">${escapeHtml(mark)}</span>` : ''}
      </span>`;
    })
    .join('');
  const missingCells = Array.from(
    { length: leadingBlanks },
    () => '<span class="checkin-day is-empty" aria-hidden="true"></span>',
  ).join('');
  const weekdays = CHECKIN_WEEKDAY_KEYS.map(
    (key) => `<span class="checkin-weekday">${escapeHtml(t(key))}</span>`,
  ).join('');
  const legend = (
    [
      ['checked', 'checkin.legend.checked'],
      ['makeup', 'checkin.legend.makeup'],
      ['missed', 'checkin.legend.missed'],
      ['today', 'checkin.legend.today'],
      ['future', 'checkin.legend.future'],
    ] as const
  )
    .map(
      ([status, key]) =>
        `<span class="checkin-legend-item"><span class="checkin-legend-dot is-${status}" aria-hidden="true"></span>${escapeHtml(t(key))}</span>`,
    )
    .join('');
  const missedDates = pointShop?.missedDates ?? [];
  let makeupHtml = '';
  if (pointShop) {
    if (missedDates.length === 0) {
      makeupHtml = `<p class="field-hint">${escapeHtml(t('checkin.makeupNoMissed'))}</p>`;
    } else if (pointShop.makeupCards > 0) {
      makeupHtml = `<p class="checkin-makeup-inventory">${escapeHtml(t('checkin.makeupHaveCards', { count: pointShop.makeupCards }))}</p>
        <form class="point-shop-use-form" data-form="point-shop-use">
          <label for="checkin-makeup-date">${escapeHtml(t('shop.pointShopMakeupDate'))}</label>
          <select id="checkin-makeup-date" name="date">${missedDates
            .map((date) => `<option value="${escapeHtml(date)}">${escapeHtml(date)}</option>`)
            .join('')}</select>
          <button type="submit" class="primary-button small">${escapeHtml(t('shop.pointShopUseMakeup'))}</button>
        </form>`;
    } else {
      makeupHtml = `<p class="field-hint">${escapeHtml(t('checkin.makeupNeedCard'))}</p>
        <a class="text-link" href="#/shop">${escapeHtml(t('checkin.makeupGoShop'))}</a>`;
    }
  }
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
      <div class="checkin-stat">
        <span class="checkin-stat-value">${checkin.longestStreak}</span>
        <span class="checkin-stat-label">${escapeHtml(t('checkin.longestStreakLabel'))}</span>
      </div>
      <div class="checkin-action">
        <span class="checkin-status">${escapeHtml(t(checkin.checkedInToday ? 'checkin.checkedToday' : 'checkin.notChecked'))}</span>
        ${action}
      </div>
    </div>
    <div class="checkin-milestone">
      <p class="checkin-milestone-text">${escapeHtml(t('checkin.nextMilestone', { day: checkin.nextMilestoneDay, reward: checkin.nextMilestoneReward }))}</p>
      <span class="checkin-progress-bar" aria-hidden="true"><span style="width:${progressPercent}%"></span></span>
    </div>
    <details class="checkin-calendar">
      <summary>${escapeHtml(t('checkin.calendarTitle'))}</summary>
      <div class="checkin-calendar-body">
        <div class="checkin-calendar-month">${escapeHtml(checkin.month)}</div>
        <div class="checkin-weekdays">${weekdays}</div>
        <div class="checkin-grid">${missingCells}${dayCells}</div>
        <div class="checkin-legend">${legend}</div>
        <div class="checkin-makeup">
          <h3 class="checkin-makeup-title">${escapeHtml(t('checkin.makeupTitle'))}</h3>
          <p class="field-hint">${escapeHtml(t('checkin.makeupHint'))}</p>
          ${makeupHtml}
        </div>
      </div>
    </details>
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
        <a class="sg-home-entry" href="#/game">
          <span>
            <strong>${escapeHtml(t('home.gameTitle'))}</strong>
            <small>${escapeHtml(t('home.gameHint'))}</small>
          </span>
          <span class="sg-home-entry-cta">${escapeHtml(t('home.gameCta'))}</span>
        </a>
        ${renderNotifications(ctx)}
        ${renderCheckin(ctx)}
      </div>
    </div>`,
  };
}
