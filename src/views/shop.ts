import { themePreviewHtml } from '../components/theme';
import { escapeHtml, pick } from '../lib/html';
import { THEME_ITEMS } from '../shared/themes';
import type { ThemeItem } from '../shared/themes';
import type { ViewContext, ViewResult } from './context';

function renderShopCard(theme: ThemeItem, ctx: ViewContext): string {
  const { currentAccount, shop, settings, lang, t } = ctx;
  const name = pick(theme.name, lang);
  const description = pick(theme.description, lang);
  const current = settings.skin === theme.id;
  const available =
    theme.id === 'default' ||
    Boolean(shop?.isOwner) ||
    Boolean(currentAccount && shop?.unlocked.includes(theme.id));
  const price = theme.price > 0 ? `${theme.price} ${t('shop.pointsUnit')}` : t('shop.free');

  let action: string;
  if (available) {
    action = current
      ? `<button type="button" class="primary-button small" disabled>${escapeHtml(t('themes.inUse'))}</button>`
      : `<button type="button" class="primary-button small" data-theme-apply="${theme.id}">${escapeHtml(t('shop.use'))}</button>`;
  } else if (!currentAccount) {
    action = `<a class="primary-button small" href="#/login">${escapeHtml(t('shop.loginToRedeem'))}</a>`;
  } else if (shop && theme.price > 0 && shop.points >= theme.price) {
    action = `<button type="button" class="primary-button small" data-redeem-theme="${theme.id}">${escapeHtml(t('shop.redeem'))} · ${escapeHtml(price)}</button>`;
  } else if (shop) {
    action = `<button type="button" class="primary-button small" disabled>${escapeHtml(t('shop.insufficient'))}</button>`;
  } else {
    action = `<button type="button" class="primary-button small" disabled>${escapeHtml(t('shop.unavailable'))}</button>`;
  }

  return `<article class="theme-card shop-card${current ? ' is-current' : ''}">
    ${themePreviewHtml(theme)}
    <div class="theme-card-head">
      <h2 class="theme-title">${escapeHtml(name)}</h2>
      ${current ? `<span class="theme-badge">${escapeHtml(t('themes.inUse'))}</span>` : ''}
    </div>
    <p class="theme-desc">${escapeHtml(description)}</p>
    <div class="shop-card-footer">
      <span class="shop-price${theme.price > 0 ? '' : ' is-free'}">${escapeHtml(price)}</span>
      ${action}
    </div>
  </article>`;
}

export function renderShop(ctx: ViewContext): ViewResult {
  const { currentAccount, shop, t } = ctx;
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
  const cards = THEME_ITEMS.map((theme) => renderShopCard(theme, ctx)).join('');
  return {
    title: t('shop.title'),
    html: `<h1 class="page-title">${escapeHtml(t('shop.title'))}</h1>
      <div class="shop-head">
        <p class="shop-hint">${escapeHtml(hint)}</p>
        ${balance}
      </div>
      <div class="theme-grid shop-grid">${cards}</div>`,
  };
}
