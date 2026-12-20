import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  normalizeSettings,
  toggleSetting,
} from '../data/settings';
import { buildAccentPalette, normalizeAccentColor } from '../lib/color';
import { builtinThemeCatalog, DEFAULT_SKIN, normalizeThemeId } from '../shared/themes';
import { readJson, writeJson } from '../services/storage';
import type {
  SettingKey,
  Settings,
  ThemeBodyFont,
  ThemeCatalogItem,
  ThemeId,
  ThemeLogo,
} from '../shared/types';

let current: Settings = { ...DEFAULT_SETTINGS };
let initialized = false;
let themeCatalog: ThemeCatalogItem[] = builtinThemeCatalog();
let activeThemeLogo: string | null = null;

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
  '--font-sans',
  '--custom-bg-image',
  '--custom-bg-size',
  '--custom-bg-repeat',
];

const FONT_STACKS: Record<ThemeBodyFont, string> = {
  sans: 'Inter, "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  serif: 'Georgia, "Times New Roman", "Songti SC", "Noto Serif SC", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "PingFang SC", monospace',
};

function assetSrc(asset: ThemeLogo): string {
  return asset.type === 'url'
    ? asset.value
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(asset.value)}`;
}

function assetCssUrl(asset: ThemeLogo): string {
  return `url("${assetSrc(asset).replace(/["\\\n\r]/g, '\\$&')}")`;
}

export function getSettings(): Settings {
  return current;
}

/** 当前正在预览或使用的投稿主题的自定义标志（URL 或 data URI）。 */
export function getActiveThemeLogo(): string | null {
  return activeThemeLogo;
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

/** 恢复用户自己的设置主题（离开主题预览或普通渲染时调用）。 */
export function applyCurrentSettings(): void {
  if (initialized) applySettings(current);
}

/** 临时应用主题预览；不写入本地设置，也不覆盖用户自定义强调色。 */
export function applyPreviewTheme(theme: ThemeCatalogItem, appearance: 'light' | 'dark'): void {
  applyThemeBase(theme, appearance);
}

function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.lang = settings.language === 'zh' ? 'zh-CN' : 'en';
  const theme = themeCatalog.find((item) => item.id === settings.skin);
  const customSpec = applyThemeBase(theme, settings.appearance);
  const palette = buildAccentPalette(settings.accent, settings.appearance);
  if (palette) {
    root.style.setProperty('--accent', palette.accent);
    root.style.setProperty('--on-accent', palette.onAccent);
    root.style.setProperty('--focus', palette.accent);
  } else if (!customSpec) {
    for (const name of ['--accent', '--on-accent', '--focus']) {
      root.style.removeProperty(name);
    }
  }
}

/** 应用主题基础外观；返回是否为自定义主题（自定义主题自带强调色）。 */
function applyThemeBase(theme: ThemeCatalogItem | undefined, appearance: 'light' | 'dark'): boolean {
  const root = document.documentElement;
  root.dataset.theme = appearance;
  for (const name of CUSTOM_THEME_VARS) root.style.removeProperty(name);
  root.style.removeProperty('--accent-soft');
  root.style.removeProperty('--accent-softer');
  activeThemeLogo = null;

  const spec = theme?.custom ? theme.spec : undefined;
  if (!spec) {
    delete root.dataset.customBg;
    delete root.dataset.customHeading;
    delete root.dataset.customCard;
    const builtin = theme && !theme.custom ? theme : undefined;
    root.dataset.skin = builtin?.id ?? DEFAULT_SKIN;
    root.dataset.iconSet = builtin?.iconSet ?? 'line';
    return false;
  }

  root.dataset.skin = 'custom';
  if (spec.background.type === 'image') {
    root.dataset.customBg = 'image';
    root.style.setProperty(
      '--custom-bg-image',
      assetCssUrl({ type: spec.background.source, value: spec.background.value }),
    );
    root.style.setProperty('--custom-bg-size', spec.background.size);
    root.style.setProperty('--custom-bg-repeat', spec.background.repeat ? 'repeat' : 'no-repeat');
  } else {
    root.dataset.customBg = spec.background.value;
  }
  root.dataset.customHeading = spec.headingFont;
  root.dataset.customCard = spec.cardStyle;
  root.dataset.iconSet = spec.iconSet;
  if (spec.logo) activeThemeLogo = assetSrc(spec.logo);

  const colors = appearance === 'dark' ? spec.dark : spec.light;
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
  root.style.setProperty('--radius-card', `${spec.radius}px`);
  root.style.setProperty('--font-sans', FONT_STACKS[spec.bodyFont]);
  return true;
}
