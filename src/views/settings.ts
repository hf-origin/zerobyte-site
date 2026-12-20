import { icon } from '../components/icons';
import { escapeHtml } from '../lib/html';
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
    labelKey: 'settings.appearance',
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

export function renderSettings(ctx: ViewContext): ViewResult {
  const { settings, t } = ctx;
  const rows = ROWS.map((row) => renderRow(row, settings, t)).join('');
  return {
    title: t('settings.title'),
    html: `<h1 class="page-title">${escapeHtml(t('settings.title'))}</h1>
      <div class="settings-card card">${rows}${renderAccent(ctx)}</div>`,
  };
}
