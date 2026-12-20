import type { SettingKey, Settings } from '../shared/types';
import { normalizeAccentColor } from '../lib/color';
import { isSkinId } from '../shared/themes';

export type { SettingKey, Settings };

export const SETTINGS_STORAGE_KEY = 'zerobyte.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  appearance: 'light',
  language: 'zh',
  notifications: true,
  visibility: 'public',
  accent: '',
  skin: 'default',
};

/** 校验 localStorage 里读出来的任意值，拼回一个完整合法的 Settings。 */
export function normalizeSettings(raw: unknown): Settings {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    appearance: value.appearance === 'dark' ? 'dark' : 'light',
    language: value.language === 'en' ? 'en' : 'zh',
    notifications:
      typeof value.notifications === 'boolean'
        ? value.notifications
        : DEFAULT_SETTINGS.notifications,
    visibility: value.visibility === 'private' ? 'private' : 'public',
    accent: normalizeAccentColor(value.accent),
    skin: isSkinId(value.skin) ? value.skin : 'default',
  };
}

export const SETTING_KEYS: readonly SettingKey[] = [
  'appearance',
  'language',
  'notifications',
  'visibility',
];

export function isSettingKey(value: string): value is SettingKey {
  return (SETTING_KEYS as readonly string[]).includes(value);
}

export function toggleSetting(settings: Settings, key: SettingKey): Settings {
  switch (key) {
    case 'appearance':
      return { ...settings, appearance: settings.appearance === 'light' ? 'dark' : 'light' };
    case 'language':
      return { ...settings, language: settings.language === 'zh' ? 'en' : 'zh' };
    case 'notifications':
      return { ...settings, notifications: !settings.notifications };
    case 'visibility':
      return {
        ...settings,
        visibility: settings.visibility === 'public' ? 'private' : 'public',
      };
  }
}
