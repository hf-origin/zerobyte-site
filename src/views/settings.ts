import { icon } from '../components/icons';
import { themeMarkHtml, themePreviewHtml } from '../components/theme';
import { escapeHtml, pick } from '../lib/html';
import type { SettingKey, Settings } from '../data/settings';
import type { MessageKey, Translate } from '../i18n';
import type { IconName } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

interface SettingRow {
  key: SettingKey;
  iconName: IconName;
  labelKey: MessageKey;
  isOn: (settings: Settings) => boolean;
  valueKey: (settings: Settings) => MessageKey;
}

const ROWS: readonly SettingRow[] = [
  {
    key: 'appearance',
    iconName: 'palette',
    labelKey: 'settings.appearanceMode',
    isOn: (settings) => settings.appearance === 'light',
    valueKey: (settings) =>
      settings.appearance === 'light' ? 'settings.appearance.light' : 'settings.appearance.dark',
  },
  {
    key: 'language',
    iconName: 'globe',
    labelKey: 'settings.language',
    isOn: (settings) => settings.language === 'zh',
    valueKey: (settings) =>
      settings.language === 'zh' ? 'settings.language.zh' : 'settings.language.en',
  },
  {
    key: 'notifications',
    iconName: 'bell',
    labelKey: 'settings.notifications',
    isOn: (settings) => settings.notifications,
    valueKey: (settings) =>
      settings.notifications ? 'settings.notifications.on' : 'settings.notifications.off',
  },
  {
    key: 'visibility',
    iconName: 'lock',
    labelKey: 'settings.privacy',
    isOn: (settings) => settings.visibility === 'public',
    valueKey: (settings) =>
      settings.visibility === 'public' ? 'settings.privacy.public' : 'settings.privacy.private',
  },
];

const APPEARANCE_ROW = ROWS[0];
const GENERAL_ROWS = ROWS.slice(1);

function renderRow(row: SettingRow, settings: Settings, t: Translate): string {
  const on = row.isOn(settings);
  const label = t(row.labelKey);
  return `<div class="row">
    ${icon(row.iconName, 'icon row-icon')}
    <span class="row-label">${escapeHtml(label)}</span>
    <span class="row-value">${escapeHtml(t(row.valueKey(settings)))}</span>
    <button type="button" class="toggle" role="switch" aria-checked="${on}" aria-label="${escapeHtml(label)}" data-setting="${row.key}">
      <span class="knob"></span>
    </button>
  </div>`;
}

const ACCENT_PRESETS = ['#3f51d8', '#0f9d8a', '#2f9e44', '#e07a1f', '#d6457a', '#7a4fd8'];

function renderAccent(ctx: ViewContext): string {
  const { settings, t } = ctx;
  const current = settings.accent;
  const swatches = ACCENT_PRESETS.map(
    (color) =>
      `<button type="button" class="accent-swatch${current === color ? ' is-active' : ''}" style="--swatch:${color}" data-accent="${color}" aria-label="${escapeHtml(color)}" aria-pressed="${current === color ? 'true' : 'false'}"></button>`,
  ).join('');
  return `<div class="row accent-row">
    ${icon('palette', 'icon row-icon')}
    <span class="row-label">${escapeHtml(t('settings.accent'))}</span>
    <span class="row-value accent-value">${escapeHtml(current || t('settings.accent.default'))}</span>
  </div>
  <div class="accent-panel">
    <div class="accent-swatches" role="group" aria-label="${escapeHtml(t('settings.accent'))}">${swatches}</div>
    <label class="accent-custom">
      <span>${escapeHtml(t('settings.accent.custom'))}</span>
      <input type="color" data-accent-picker value="${escapeHtml(current || '#3f51d8')}" aria-label="${escapeHtml(t('settings.accent.custom'))}" />
    </label>
    <button type="button" class="text-link accent-reset" data-accent=""${current ? '' : ' disabled'}>${escapeHtml(t('settings.accent.reset'))}</button>
  </div>`;
}

function renderThemes(ctx: ViewContext): string {
  const { settings, currentAccount, shop, themes, lang, t } = ctx;
  const cards = themes
    .map((theme) => {
      const name = pick(theme.name, lang);
      const description = pick(theme.description, lang);
      const current = settings.skin === theme.id;
      const basePrice = theme.originalPrice ?? theme.price;
      const available =
        theme.id === 'default' ||
        basePrice === 0 ||
        Boolean(shop?.isOwner) ||
        Boolean(currentAccount && shop?.unlocked.includes(theme.id));
      const status = current
        ? t('themes.current')
        : basePrice === 0
          ? t('shop.free')
          : available
          ? t(shop?.isOwner ? 'themes.ownerFree' : 'themes.owned')
          : `${t('themes.locked')} · ${theme.price > 0 ? `${theme.price} ${t('shop.pointsUnit')}` : t('shop.free')}`;
      const author =
        theme.custom && theme.author
          ? `<span class="theme-author">${escapeHtml(t('shop.submittedBy', { handle: theme.author }))}</span>`
          : '';
      return `<button type="button" class="theme-card${current ? ' is-current' : ''}${available ? '' : ' is-locked'}" data-theme-pick="${theme.id}" data-theme-locked="${available ? 'false' : 'true'}">
        ${themePreviewHtml(theme)}
        <span class="theme-card-head">
          <span class="theme-title-row">${themeMarkHtml(theme)}<span class="theme-title">${escapeHtml(name)}</span></span>
          ${current ? `<span class="theme-badge">${escapeHtml(t('themes.inUse'))}</span>` : ''}
        </span>
        <span class="theme-desc">${escapeHtml(description)}</span>
        ${author}
        <span class="theme-meta">${escapeHtml(status)}</span>
      </button>`;
    })
    .join('');
  return `<div class="themes-section themes-in-settings">
    <div class="themes-head">
      <h3 class="settings-subhead-title">${escapeHtml(t('themes.title'))}</h3>
      <span class="themes-links">
        <a class="text-link" href="#/shop">${escapeHtml(t('themes.goShop'))}</a>
        <a class="text-link" href="#/themes">${escapeHtml(t('themes.submitTitle'))}</a>
      </span>
    </div>
    <p class="section-hint">${escapeHtml(t('themes.hint'))}</p>
    <div class="theme-grid">${cards}</div>
  </div>`;
}

export function renderSettings(ctx: ViewContext): ViewResult {
  const { settings, t } = ctx;
  const generalRows = GENERAL_ROWS.map((row) => renderRow(row, settings, t)).join('');
  return {
    title: t('settings.title'),
    html: `<h1 class="page-title">${escapeHtml(t('settings.title'))}</h1>
      <section class="settings-section card" aria-labelledby="settings-appearance-title">
        <div class="settings-section-head">
          <h2 class="section-title" id="settings-appearance-title">${escapeHtml(t('settings.appearance'))}</h2>
          <p class="section-hint">${escapeHtml(t('settings.appearanceHint'))}</p>
        </div>
        ${renderRow(APPEARANCE_ROW, settings, t)}
        ${renderAccent(ctx)}
        ${renderThemes(ctx)}
      </section>
      <section class="settings-section card" aria-labelledby="settings-general-title">
        <div class="settings-section-head">
          <h2 class="section-title" id="settings-general-title">${escapeHtml(t('settings.general'))}</h2>
        </div>
        ${generalRows}
      </section>`,
  };
}
