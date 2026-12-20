import type {
  Localized,
  SkinId,
  ThemeBackground,
  ThemeCatalogItem,
  ThemeColors,
  ThemeHeadingFont,
  ThemeIconSet,
  ThemeSpec,
} from './types';

export type IconSetName = ThemeIconSet;

export interface ThemeItem {
  id: SkinId;
  name: Localized;
  description: Localized;
  /** 兑换所需积分；0 表示默认免费主题 */
  price: number;
  iconSet: IconSetName;
}

export const DEFAULT_SKIN: SkinId = 'default';

/** 用户投稿主题审核通过后，其他用户购买时投稿者获得的分成比例。 */
export const THEME_AUTHOR_SHARE = 0.7;

export function themeAuthorShare(price: number): number {
  return Math.max(0, Math.floor(price * THEME_AUTHOR_SHARE));
}

export const THEME_ITEMS: readonly ThemeItem[] = [
  {
    id: 'default',
    name: { zh: '默认 · 简约', en: 'Default · Minimal' },
    description: {
      zh: '清爽白底、细边框与线性图标，保持现有的简洁观感。',
      en: 'Clean surfaces, thin borders and line icons — the original minimal look.',
    },
    price: 0,
    iconSet: 'line',
  },
  {
    id: 'pixel',
    name: { zh: '像素街机', en: 'Pixel Arcade' },
    description: {
      zh: '点阵背景、像素图标、硬朗边框与按压式按钮，带一点街机气质。',
      en: 'Dot-grid background, pixel icons, crisp borders and chunky pressable buttons.',
    },
    price: 20,
    iconSet: 'pixel',
  },
  {
    id: 'paper',
    name: { zh: '纸感手账', en: 'Paper Notes' },
    description: {
      zh: '暖色纸张与细网格背景，衬线标题和柔和卡片，像翻开一本手账。',
      en: 'Warm paper, subtle grid lines, serif headings and soft cards like a notebook.',
    },
    price: 30,
    iconSet: 'line',
  },
  {
    id: 'aurora',
    name: { zh: '玻璃极光', en: 'Aurora Glass' },
    description: {
      zh: '渐变极光背景与半透明毛玻璃卡片，轻盈通透。',
      en: 'Aurora gradient background with translucent frosted-glass cards.',
    },
    price: 50,
    iconSet: 'line',
  },
];

export function isSkinId(value: unknown): value is SkinId {
  return value === 'default' || value === 'pixel' || value === 'paper' || value === 'aurora';
}

export function isSafeThemeId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

export function normalizeThemeId(value: unknown): string {
  return isSafeThemeId(value) ? value : DEFAULT_SKIN;
}

export function getThemeItem(id: SkinId): ThemeItem {
  return THEME_ITEMS.find((item) => item.id === id) ?? THEME_ITEMS[0];
}

/** 所有内置主题的统一目录项（用于 API 与设置/商店展示）。 */
export function builtinThemeCatalog(): ThemeCatalogItem[] {
  return THEME_ITEMS.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
    price: item.price,
    iconSet: item.iconSet,
    custom: false,
  }));
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function readHex(value: unknown): string | null {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : null;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function mixHex(colorA: string, colorB: string, weightA: number): string {
  const [ar, ag, ab] = hexToRgb(colorA);
  const [br, bg, bb] = hexToRgb(colorB);
  const channel = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(ar * weightA + br * (1 - weightA))}${channel(ag * weightA + bg * (1 - weightA))}${channel(ab * weightA + bb * (1 - weightA))}`;
}

function relativeLuminance(hex: string): number {
  const linear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function onAccentForColor(accent: string): string {
  return relativeLuminance(accent) > 0.19 ? '#0e1015' : '#ffffff';
}

const REQUIRED_COLOR_KEYS = ['bg', 'surface', 'text', 'accent', 'border'] as const;
const OPTIONAL_COLOR_KEYS = ['sidebarBg', 'textSub', 'textMuted', 'onAccent', 'toggleOff'] as const;

function normalizeColors(input: unknown): ThemeColors | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const required: Partial<Record<keyof ThemeColors, string>> = {};
  for (const key of REQUIRED_COLOR_KEYS) {
    const value = readHex(raw[key]);
    if (!value) return null;
    required[key] = value;
  }
  for (const key of OPTIONAL_COLOR_KEYS) {
    if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') {
      if (!readHex(raw[key])) return null;
    }
  }
  const bg = required.bg as string;
  const surface = required.surface as string;
  const text = required.text as string;
  const accent = required.accent as string;
  const border = required.border as string;
  const optional = (key: (typeof OPTIONAL_COLOR_KEYS)[number]): string | null =>
    readHex(raw[key]);
  return {
    bg,
    surface,
    sidebarBg: optional('sidebarBg') ?? surface,
    text,
    textSub: optional('textSub') ?? mixHex(text, surface, 0.72),
    textMuted: optional('textMuted') ?? mixHex(text, surface, 0.5),
    accent,
    onAccent: optional('onAccent') ?? onAccentForColor(accent),
    border,
    toggleOff: optional('toggleOff') ?? border,
  };
}

/** 校验并补全主题规格（配色、背景、标题字体、图标集、圆角）。 */
export function normalizeThemeSpec(input: unknown): ThemeSpec | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const light = normalizeColors(raw.light);
  const dark = normalizeColors(raw.dark);
  if (!light || !dark) return null;

  const background: ThemeBackground =
    raw.background === undefined || raw.background === null || raw.background === ''
      ? 'plain'
      : (raw.background as ThemeBackground);
  if (!['plain', 'dots', 'grid', 'aurora'].includes(background)) return null;

  const headingFont: ThemeHeadingFont =
    raw.headingFont === undefined || raw.headingFont === null || raw.headingFont === ''
      ? 'sans'
      : (raw.headingFont as ThemeHeadingFont);
  if (!['sans', 'serif', 'mono'].includes(headingFont)) return null;

  const iconSet: ThemeIconSet =
    raw.iconSet === undefined || raw.iconSet === null || raw.iconSet === ''
      ? 'line'
      : (raw.iconSet as ThemeIconSet);
  if (!['line', 'pixel'].includes(iconSet)) return null;

  let radius = 14;
  if (raw.radius !== undefined && raw.radius !== null && raw.radius !== '') {
    if (
      typeof raw.radius !== 'number' ||
      !Number.isFinite(raw.radius) ||
      raw.radius < 0 ||
      raw.radius > 32
    ) {
      return null;
    }
    radius = Math.round(raw.radius);
  }

  return { light, dark, background, headingFont, iconSet, radius };
}

export interface ThemeSubmissionDraft {
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  price: number;
  spec: ThemeSpec;
}

/** 解析并校验用户提交的主题 JSON。 */
export function parseThemeSubmission(value: unknown): ThemeSubmissionDraft | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || name.length > 40) return null;
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  if (!description || description.length > 200) return null;
  const nameEn = typeof raw.nameEn === 'string' ? raw.nameEn.trim().slice(0, 60) : '';
  const descriptionEn =
    typeof raw.descriptionEn === 'string' ? raw.descriptionEn.trim().slice(0, 300) : '';
  const price = typeof raw.price === 'number' ? raw.price : NaN;
  if (!Number.isInteger(price) || price < 1 || price > 500) return null;
  const spec = normalizeThemeSpec(raw);
  if (!spec) return null;
  return { name, nameEn, description, descriptionEn, price, spec };
}

/** 主题投稿表单里预填的示例格式。 */
export function themeSubmissionTemplate(): string {
  return JSON.stringify(
    {
      name: '晨雾蓝',
      nameEn: 'Morning Mist',
      description: '淡蓝白底、柔和边框的清爽主题。',
      descriptionEn: 'A calm pale-blue theme with soft borders.',
      price: 30,
      background: 'dots',
      headingFont: 'sans',
      iconSet: 'line',
      radius: 14,
      light: {
        bg: '#f4f7fd',
        surface: '#ffffff',
        text: '#1b2433',
        accent: '#3b6ef5',
        border: '#dce4f2',
      },
      dark: {
        bg: '#0d1320',
        surface: '#151e30',
        text: '#eaf0ff',
        accent: '#8ea8ff',
        border: '#26334d',
      },
    },
    null,
    2,
  );
}
