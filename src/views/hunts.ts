import { escapeHtml, pick } from '../lib/html';
import { HUNT_HINT_ITEM_KEY, pointShopItemDef } from '../shared/point-shop';
import { buildHuntRandomPool, resolveHuntTargetPage } from '../shared/hunts';
import type { Hunt, HuntTarget } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

export function huntTargetHtml(target: HuntTarget, className = 'hunt-target-content'): string {
  if (target.contentType === 'svg') {
    return `<span class="${className} hunt-target-svg">${target.content}</span>`;
  }
  return `<span class="${className} hunt-target-text">${escapeHtml(target.content)}</span>`;
}

function renderReward(hunt: Hunt, ctx: ViewContext): string {
  const { themes, lang, t } = ctx;
  if (hunt.rewardType === 'theme') {
    const theme = themes.find((item) => item.id === hunt.rewardThemeId);
    const name = theme ? pick(theme.name, lang) : hunt.rewardThemeId ?? '';
    return t('hunts.rewardTheme', { name });
  }
  return t('hunts.rewardPoints', { points: hunt.rewardPoints });
}

function renderActivityPromotions(ctx: ViewContext): string {
  const { promotions, promotionsError, themes, lang, t } = ctx;
  const active = (promotions ?? []).filter(
    (promotion) => !promotion.endsAt || Date.parse(promotion.endsAt) > Date.now(),
  );
  let body: string;
  if (promotionsError && !promotions) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('promotions.unavailable'))}</p></div>`;
  } else if (promotions === null) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('promotions.loading'))}</p></div>`;
  } else if (active.length === 0) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.promotionsEmpty'))}</p></div>`;
  } else {
    body = `<div class="promotion-list">${active
      .map((promotion) => {
        const themeNames =
          promotion.scope === 'all'
            ? t('promotions.scope.all')
            : promotion.themeIds
                .map((id) => {
                  const theme = themes.find((item) => item.id === id);
                  return theme ? pick(theme.name, lang) : id;
                })
                .join('、');
        return `<article class="promotion-card card">
          <div class="promotion-head">
            <span class="promotion-discount">-${promotion.discountPercent}%</span>
            <span class="promotion-scope">${escapeHtml(themeNames || t('promotions.scope.all'))}</span>
          </div>
          <p class="promotion-reason">${escapeHtml(t('promotions.reasonLabel'))}: ${escapeHtml(promotion.reason)}</p>
          <p class="promotion-meta">${escapeHtml(t('promotions.createdBy'))}: @${escapeHtml(promotion.createdBy)} · ${escapeHtml(promotion.createdAt.slice(0, 16).replace('T', ' '))}</p>
          ${promotion.endsAt ? `<p class="promotion-meta">${escapeHtml(t('promotions.endsAtDisplay'))}: ${escapeHtml(`${promotion.endsAt.slice(0, 16).replace('T', ' ')} UTC`)}</p>` : ''}
        </article>`;
      })
      .join('')}</div>`;
  }
  return `<section class="activity-promotions" aria-labelledby="activity-promotions-title">
    <div class="activity-promotions-head">
      <div>
        <h2 class="section-title" id="activity-promotions-title">${escapeHtml(t('hunts.promotionsTitle'))}</h2>
        <p class="section-hint">${escapeHtml(t('hunts.promotionsHint'))}</p>
      </div>
      <a class="text-link" href="#/shop">${escapeHtml(t('hunts.promotionsShopLink'))}</a>
    </div>
    ${body}
  </section>`;
}

export function renderHunts(ctx: ViewContext): ViewResult {
  const { currentAccount, hunts, huntsError, t } = ctx;
  const head = `<div class="page-head">
      <h1 class="page-title">${escapeHtml(t('hunts.title'))}</h1>
    </div>`;
  const newyearBanner = `<a class="newyear-banner" href="#/newyear">
    <div>
      <p class="newyear-banner-eyebrow">2026 → 2027</p>
      <h2>${escapeHtml(t('newyear.bannerTitle'))}</h2>
      <p>${escapeHtml(t('newyear.bannerText'))}</p>
    </div>
    <span class="primary-button small">${escapeHtml(t('newyear.bannerCta'))}</span>
  </a>`;
  if (huntsError && !hunts) {
    return {
      title: t('hunts.title'),
      html: `${head}${newyearBanner}<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.unavailable'))}</p></div>${renderActivityPromotions(ctx)}`,
    };
  }

  const list = hunts ?? [];
  const hintItem = pointShopItemDef(HUNT_HINT_ITEM_KEY);
  const hintPrice = hintItem?.price ?? 0;
  const hintPool = currentAccount ? buildHuntRandomPool(ctx.content, ctx.themes) : [];
  const currentUserId = currentAccount?.id ?? currentAccount?.handle ?? '';
  const cards = list
    .map((hunt) => {
      const found = new Set(hunt.foundTargetIds);
      const total = hunt.targets.length;
      const foundCount = hunt.targets.filter((target) => found.has(target.id)).length;
      const targetHtml = hunt.targets
        .map((target) => {
          const isFound = found.has(target.id);
          const hinted = Boolean(hunt.hintedTargetIds?.includes(target.id));
          let hintHtml = '';
          if (currentAccount && !isFound && !hunt.completed) {
            if (hinted) {
              const hintPath = resolveHuntTargetPage(
                target,
                hunt.id,
                currentUserId,
                hintPool,
              );
              if (hintPath) {
                hintHtml = `<p class="hunt-target-hint">${escapeHtml(t('hunts.hintLabel'))} <a class="text-link" href="${escapeHtml(hintPath)}">${escapeHtml(hintPath)}</a></p>`;
              }
            } else {
              hintHtml = `<button type="button" class="text-link hunt-hint-button" data-hunt-hint data-hunt-id="${escapeHtml(hunt.id)}" data-hunt-target="${escapeHtml(target.id)}">${escapeHtml(t('hunts.hintButton', { points: hintPrice }))}</button>`;
            }
          }
          return `<div class="hunt-target${isFound ? ' is-found' : ''}">
            ${huntTargetHtml(target)}
            <span class="hunt-target-state">${escapeHtml(t(isFound ? 'hunts.found' : 'hunts.notFound'))}</span>
            ${hintHtml}
          </div>`;
        })
        .join('');
      const rewardBadge = `<span class="hunt-reward">${escapeHtml(renderReward(hunt, ctx))}</span>`;
      const completedBadge = hunt.completed
        ? `<span class="hunt-completed">${escapeHtml(t('hunts.completed'))}</span>`
        : '';
      const endsText = hunt.endsAt
        ? `<span class="hunt-meta">${escapeHtml(t('hunts.endsAt', { time: `${hunt.endsAt.slice(0, 16).replace('T', ' ')} UTC` }))}</span>`
        : '';
      const body = currentAccount
        ? `<p class="hunt-desc">${escapeHtml(hunt.description || t('hunts.defaultDescription'))}</p>
          <p class="section-hint">${escapeHtml(t('hunts.findHint'))}</p>
          <div class="hunt-progress">
            <span class="hunt-progress-label">${escapeHtml(t('hunts.progress', { found: foundCount, total }))}</span>
            <span class="hunt-progress-bar" aria-hidden="true"><span style="width:${total > 0 ? Math.round((foundCount / total) * 100) : 0}%"></span></span>
          </div>
          <div class="hunt-targets">${targetHtml}</div>
          ${hunt.completed ? `<p class="hunt-completed-hint">${escapeHtml(t('hunts.completedHint'))}</p>` : ''}`
        : `<p class="hunt-desc">${escapeHtml(hunt.description || t('hunts.defaultDescription'))}</p>
          <p class="section-hint">${escapeHtml(t('hunts.guestHint', { total }))}</p>
          <div class="hunt-guest-actions">
            <a class="primary-link small" href="#/login">${escapeHtml(t('nav.login'))}</a>
            <a class="text-link" href="#/register">${escapeHtml(t('nav.register'))}</a>
          </div>`;
      return `<article class="hunt-card card">
        <div class="hunt-card-head">
          <h2 class="hunt-title">${escapeHtml(hunt.title)}</h2>
          <div class="hunt-badges">
            ${rewardBadge}
            ${completedBadge}
          </div>
        </div>
        <div class="hunt-meta-row">
          <span class="hunt-meta">${escapeHtml(t('hunts.targetCount', { count: total }))}</span>
          <span class="hunt-meta">@${escapeHtml(hunt.createdBy)} · ${escapeHtml(hunt.createdAt.slice(0, 10))}</span>
          ${endsText}
        </div>
        ${body}
      </article>`;
    })
    .join('');

  return {
    title: t('hunts.title'),
    html: `${head}
      ${newyearBanner}
      <p class="section-hint">${escapeHtml(t('hunts.pageHint'))}</p>
      ${cards ? `<div class="hunt-list">${cards}</div>` : `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.empty'))}</p></div>`}
      ${renderActivityPromotions(ctx)}`,
  };
}
