import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  normalizeSettings,
  toggleSetting,
} from '../data/settings';
import { buildAccentPalette, normalizeAccentColor } from '../lib/color';
import { getThemeItem } from '../shared/themes';
import { readJson, writeJson } from '../services/storage';
import type { SettingKey, Settings, SkinId } from '../shared/types';

let current: Settings = { ...DEFAULT_SETTINGS };

export function getSettings(): Settings {
  return current;
}

/** 读取本地偏好并立刻应用到 <html> 上（主题 / 语言）。 */
export function initSettings(): Settings {
  current = normalizeSettings(readJson(SETTINGS_STORAGE_KEY));
  applySettings(current);
  return current;
}

export function updateSetting(key: SettingKey): Settings {
  current = toggleSetting(current, key);
  writeJson(SETTINGS_STORAGE_KEY, current);
  applySettings(current);
  return current;
}

export function setAccentColor(accent: string): Settings {
  current = { ...current, accent: normalizeAccentColor(accent) };
  writeJson(SETTINGS_STORAGE_KEY, current);
  applySettings(current);
  return current;
}

export function setSkin(skin: SkinId): Settings {
  current = { ...current, skin };
  writeJson(SETTINGS_STORAGE_KEY, current);
  applySettings(current);
  return current;
}

function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = settings.appearance;
  root.dataset.skin = settings.skin;
  root.dataset.iconSet = getThemeItem(settings.skin).iconSet;
  root.lang = settings.language === 'zh' ? 'zh-CN' : 'en';
  const palette = buildAccentPalette(settings.accent, settings.appearance);
  const accentVars = ['--accent', '--on-accent', '--focus'];
  if (palette) {
    root.style.setProperty('--accent', palette.accent);
    root.style.setProperty('--on-accent', palette.onAccent);
    root.style.setProperty('--focus', palette.accent);
  } else {
    for (const name of accentVars) root.style.removeProperty(name);
  }
  root.style.removeProperty('--accent-soft');
  root.style.removeProperty('--accent-softer');
}
