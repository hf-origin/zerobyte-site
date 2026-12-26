import { themeMarkHtml, themePreviewHtml } from '../components/theme';
import { escapeHtml, pick } from '../lib/html';
import { THEME_AUTHOR_SHARE } from '../shared/themes';
import type { ThemeCatalogItem } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

function renderShopCard(theme: ThemeCatalogItem, ctx: ViewContext): string {
  const { currentAccount, shop, settings, lang, t } = ctx;
  const name = pick(theme.name, lang);
  const description = pick(theme.description, lang);
  const current = settings.skin === theme.id;
  const basePrice = theme.originalPrice ?? theme.price;
  const available =
    theme.id === 'default' ||
    (!theme.rewardOnly && basePrice === 0) ||
    Boolean(shop?.isOwner) ||
    Boolean(currentAccount && shop?.unlocked.includes(theme.id));
  const price = theme.rewardOnly
    ? t('shop.activityReward')
    : theme.price > 0
      ? `${theme.price} ${t('shop.pointsUnit')}`
      : t('shop.free');
  const discounted = Boolean(
    !theme.rewardOnly &&
      theme.discountPercent &&
      theme.originalPrice &&
      theme.originalPrice > theme.price,
  );
  const priceHtml = theme.rewardOnly
    ? `<span class="shop-price is-reward">${escapeHtml(price)}</span>`
    : discounted
    ? `<span class="shop-price-stack"><span class="shop-price">${escapeHtml(price)}</span><s class="shop-original">${escapeHtml(`${theme.originalPrice} ${t('shop.pointsUnit')}`)}</s></span>`
    : `<span class="shop-price${theme.price > 0 ? '' : ' is-free'}">${escapeHtml(price)}</span>`;
  const discountBadge = discounted
    ? `<span class="theme-badge discount-badge">${escapeHtml(t('shop.discountBadge', { percent: theme.discountPercent ?? 0 }))}</span>`
    : '';
  const promotionReason = theme.promotionReason
    ? `<p class="shop-promotion-reason">${escapeHtml(t('shop.promotionReason', { reason: theme.promotionReason }))}</p>`
    : '';
  const promotionEnds = theme.promotionEndsAt
    ? `<p class="shop-promotion-reason">${escapeHtml(t('shop.promotionEndsAt', { time: `${theme.promotionEndsAt.slice(0, 16).replace('T', ' ')} UTC` }))}</p>`
    : '';
  const previewLink = `<a class="text-link theme-preview-link" href="#/themes/preview/${encodeURIComponent(theme.id)}">${escapeHtml(t('themes.preview'))}</a>`;
  const mine = Boolean(theme.custom && currentAccount && theme.author === currentAccount.handle);
  const authorLine =
    theme.custom && theme.author
      ? `<p class="theme-author">${escapeHtml(t('shop.submittedBy', { handle: theme.author }))}${mine ? ` · ${escapeHtml(t('shop.mySubmission'))}` : ''}</p>`
      : '';

  let action: string;
  if (available) {
    action = current
      ? `<button type="button" class="primary-button small" disabled>${escapeHtml(t('themes.inUse'))}</button>`
      : `<button type="button" class="primary-button small" data-theme-apply="${theme.id}">${escapeHtml(t('shop.use'))}</button>`;
  } else if (!currentAccount) {
    action = `<a class="primary-button small" href="#/login">${escapeHtml(t('shop.loginToRedeem'))}</a>`;
  } else if (theme.rewardOnly) {
    action = `<a class="primary-button small" href="#/activities">${escapeHtml(t('shop.goHunts'))}</a>`;
  } else if (shop && theme.price > 0 && shop.points >= theme.price) {
    action = `<button type="button" class="primary-button small" data-redeem-theme="${theme.id}">${escapeHtml(t('shop.redeem'))} · ${escapeHtml(price)}</button>`;
  } else if (shop) {
    action = `<button type="button" class="primary-button small" disabled>${escapeHtml(t('shop.insufficient'))}</button>`;
  } else {
    action = `<button type="button" class="primary-button small" disabled>${escapeHtml(t('shop.unavailable'))}</button>`;
  }

  return `<article class="theme-card shop-card${current ? ' is-current' : ''}${theme.custom ? ' is-custom' : ''}">
    ${themePreviewHtml(theme)}
    <div class="theme-card-head">
      <div class="theme-title-row">${themeMarkHtml(theme)}<h2 class="theme-title">${escapeHtml(name)}</h2></div>
      <span class="theme-badges">${discountBadge}${current ? `<span class="theme-badge">${escapeHtml(t('themes.inUse'))}</span>` : ''}</span>
    </div>
    <p class="theme-desc">${escapeHtml(description)}</p>
    ${authorLine}
    <div class="theme-preview-links">${previewLink}</div>
    ${promotionReason}${promotionEnds}
    <div class="shop-card-footer">
      ${priceHtml}
      ${action}
    </div>
  </article>`;
}

export function renderShop(ctx: ViewContext): ViewResult {
  const { currentAccount, shop, themes, t } = ctx;
  const hint = !currentAccount
    ? t('shop.loginHint')
    : shop
      ? shop.isOwner
        ? t('shop.ownerHint')
        : t('shop.hint')
      : t('shop.unavailable');
  const balance =
    currentAccount && shop
      ? `<span class="shop-balance">${escapeHtml(t('shop.balance'))} <strong>${shop.points}</strong></span>`
      : '';
  const cards = themes.map((theme) => renderShopCard(theme, ctx)).join('');
  return {
    title: t('shop.title'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('shop.title'))}</h1>
        <a class="primary-link" href="#/themes">${escapeHtml(t('themes.submitTitle'))}</a>
      </div>
      <div class="shop-head">
        <div class="shop-head-text">
          <p class="shop-hint">${escapeHtml(hint)}</p>
          <p class="shop-hint shop-commission">${escapeHtml(t('shop.commissionHint', { percent: Math.round(THEME_AUTHOR_SHARE * 100) }))}</p>
        </div>
        ${balance}
      </div>
      <div class="theme-grid shop-grid">${cards}</div>`,
  };
}
