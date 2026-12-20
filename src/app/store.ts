import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  normalizeSettings,
  toggleSetting,
} from '../data/settings';
import { buildAccentPalette, normalizeAccentColor } from '../lib/color';
import { builtinThemeCatalog, DEFAULT_SKIN, normalizeThemeId } from '../shared/themes';
import { readJson, writeJson } from '../services/storage';
import type { SettingKey, Settings, ThemeCatalogItem, ThemeId } from '../shared/types';

let current: Settings = { ...DEFAULT_SETTINGS };
let initialized = false;
let themeCatalog: ThemeCatalogItem[] = builtinThemeCatalog();

const CUSTOM_THEME_VARS = [
  '--bg',
  '--surface',
  '--sidebar-bg',
  '--text',
  '--text-sub',
  '--text-muted',
  '--accent',
  '--on-accent',
  '--border',
  '--toggle-off',
  '--knob',
  '--focus',
  '--radius-card',
];

export function getSettings(): Settings {
  return current;
}

/** 读取本地偏好并立刻应用到 <html> 上（主题 / 语言）。 */
export function initSettings(): Settings {
  current = normalizeSettings(readJson(SETTINGS_STORAGE_KEY));
  initialized = true;
  applySettings(current);
  return current;
}

/** 更新主题目录并重新应用当前主题（用于加载 /api/themes 后）。 */
export function setThemeCatalog(catalog: ThemeCatalogItem[]): void {
  themeCatalog = catalog.length > 0 ? catalog : builtinThemeCatalog();
  if (initialized) applySettings(current);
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

export function setSkin(skin: ThemeId): Settings {
  current = { ...current, skin: normalizeThemeId(skin) };
  writeJson(SETTINGS_STORAGE_KEY, current);
  applySettings(current);
  return current;
}

function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = settings.appearance;
  root.lang = settings.language === 'zh' ? 'zh-CN' : 'en';

  const theme = themeCatalog.find((item) => item.id === settings.skin);
  const customSpec = theme?.custom ? theme.spec : undefined;
  if (customSpec) {
    root.dataset.skin = 'custom';
    root.dataset.customBg = customSpec.background;
    root.dataset.customHeading = customSpec.headingFont;
    root.dataset.iconSet = customSpec.iconSet;
    const colors = settings.appearance === 'dark' ? customSpec.dark : customSpec.light;
    root.style.setProperty('--bg', colors.bg);
    root.style.setProperty('--surface', colors.surface);
    root.style.setProperty('--sidebar-bg', colors.sidebarBg);
    root.style.setProperty('--text', colors.text);
    root.style.setProperty('--text-sub', colors.textSub);
    root.style.setProperty('--text-muted', colors.textMuted);
    root.style.setProperty('--accent', colors.accent);
    root.style.setProperty('--on-accent', colors.onAccent);
    root.style.setProperty('--border', colors.border);
    root.style.setProperty('--toggle-off', colors.toggleOff);
    root.style.setProperty('--knob', colors.surface);
    root.style.setProperty('--focus', colors.accent);
    root.style.setProperty('--radius-card', `${customSpec.radius}px`);
  } else {
    for (const name of CUSTOM_THEME_VARS) root.style.removeProperty(name);
    delete root.dataset.customBg;
    delete root.dataset.customHeading;
    const builtin = theme && !theme.custom ? theme : undefined;
    root.dataset.skin = builtin?.id ?? DEFAULT_SKIN;
    root.dataset.iconSet = builtin?.iconSet ?? 'line';
  }

  root.style.removeProperty('--accent-soft');
  root.style.removeProperty('--accent-softer');
  const palette = buildAccentPalette(settings.accent, settings.appearance);
  const accentVars = ['--accent', '--on-accent', '--focus'];
  if (palette) {
    root.style.setProperty('--accent', palette.accent);
    root.style.setProperty('--on-accent', palette.onAccent);
    root.style.setProperty('--focus', palette.accent);
  } else if (!customSpec) {
    for (const name of accentVars) root.style.removeProperty(name);
  }
}
