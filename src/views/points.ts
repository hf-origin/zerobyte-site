import { escapeHtml } from '../lib/html';
import type { MessageKey } from '../i18n';
import type { PointLedgerType } from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired } from './guards';

const TYPE_LABEL_KEYS: Record<PointLedgerType, MessageKey> = {
  checkin: 'points.types.checkin',
  theme_earning: 'points.types.theme_earning',
  theme_purchase: 'points.types.theme_purchase',
  work_points: 'points.types.work_points',
  admin_adjustment: 'points.types.admin_adjustment',
  activity_reward: 'points.types.activity_reward',
  point_shop_purchase: 'points.types.point_shop_purchase',
};

export function renderPoints(ctx: ViewContext): ViewResult {
  const { currentAccount, pointLedger, pointLedgerError, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'points.title');
  const head = `<div class="page-head">
      <h1 class="page-title">${escapeHtml(t('points.title'))}</h1>
      <div class="page-actions">
        <a class="text-link" href="#/profile">${escapeHtml(t('points.backProfile'))}</a>
      </div>
    </div>`;
  if (pointLedgerError) {
    return {
      title: t('points.title'),
      html: `${head}<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('points.unavailable'))}</p></div>`,
    };
  }
  if (!pointLedger) {
    return {
      title: t('points.title'),
      html: `${head}<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('points.loading'))}</p></div>`,
    };
  }
  const rows = pointLedger.entries
    .map((entry) => {
      const sign = entry.delta > 0 ? '+' : '';
      const direction = entry.delta > 0 ? 'is-positive' : entry.delta < 0 ? 'is-negative' : '';
      return `<div class="points-row">
        <div class="points-main">
          <span class="points-type">${escapeHtml(t(TYPE_LABEL_KEYS[entry.type]))}</span>
          <span class="points-reason">${escapeHtml(entry.reason)}</span>
        </div>
        <span class="points-delta ${direction}">${escapeHtml(`${sign}${entry.delta}`)}</span>
        <time class="points-time" datetime="${escapeHtml(entry.createdAt)}">${escapeHtml(entry.createdAt.slice(0, 16).replace('T', ' '))}</time>
      </div>`;
    })
    .join('');
  return {
    title: t('points.title'),
    html: `${head}
      <section class="points-summary card" aria-label="${escapeHtml(t('points.available'))}">
        <span class="points-summary-label">${escapeHtml(t('points.available'))}</span>
        <strong class="points-summary-value">${pointLedger.available}</strong>
      </section>
      <section class="points-section" aria-labelledby="points-entries-title">
        <h2 class="section-title" id="points-entries-title">${escapeHtml(t('points.entries'))}</h2>
        <div class="points-list card">${rows || `<p class="admin-empty">${escapeHtml(t('points.empty'))}</p>`}</div>
      </section>`,
  };
}
