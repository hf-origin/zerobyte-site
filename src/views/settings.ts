import { icon } from '../components/icons';
import { escapeHtml } from '../lib/html';
import type { SettingKey, Settings } from '../data/settings';
import { roleLabelKey } from '../i18n';
import type { MessageKey, Translate } from '../i18n';
import { ASSIGNABLE_ROLES, canManageRoles } from '../shared/roles';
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

function renderRoleManager(ctx: ViewContext): string {
  const { content, currentAccount, t } = ctx;
  if (!currentAccount || !canManageRoles(currentAccount.accessRole)) return '';
  const targets = content.accounts.filter(
    (account) => account.handle !== currentAccount.handle && account.accessRole !== 'owner',
  );
  const rows = targets
    .map((account) => {
      const options = ASSIGNABLE_ROLES.map(
        (role) =>
          `<option value="${role}"${account.accessRole === role ? ' selected' : ''}>${escapeHtml(t(roleLabelKey(role)))}</option>`,
      ).join('');
      return `<form class="row role-row" data-form="role" data-handle="${escapeHtml(account.handle)}">
        <span class="row-label">${escapeHtml(account.name)}<span class="role-handle">@${escapeHtml(account.handle)}</span></span>
        <select name="accessRole" class="role-select" aria-label="${escapeHtml(t('roles.title'))}">${options}</select>
        <button type="submit" class="primary-button small">${escapeHtml(t('roles.save'))}</button>
      </form>`;
    })
    .join('');
  return `<section class="roles-section" aria-labelledby="roles-title">
    <h2 class="section-title" id="roles-title">${escapeHtml(t('roles.title'))}</h2>
    <p class="section-hint">${escapeHtml(t('roles.hint'))}</p>
    <div class="settings-card card role-list">${rows || `<p class="field-hint role-empty">${escapeHtml(t('roles.empty'))}</p>`}</div>
  </section>`;
}

export function renderSettings(ctx: ViewContext): ViewResult {
  const { settings, t } = ctx;
  const rows = ROWS.map((row) => renderRow(row, settings, t)).join('');
  return {
    title: t('settings.title'),
    html: `<h1 class="page-title">${escapeHtml(t('settings.title'))}</h1>
      <div class="settings-card card">${rows}</div>
      ${renderRoleManager(ctx)}`,
  };
}
