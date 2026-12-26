import type {
  IconName,
  Localized,
  SkinId,
  ThemeBackground,
  ThemeBodyFont,
  ThemeCardStyle,
  ThemeCatalogItem,
  ThemeColors,
  ThemeHeadingFont,
  ThemeIconSet,
  ThemeLogo,
  ThemePresetBackground,
  ThemeSpec,
} from './types';

export type IconSetName = ThemeIconSet;

/** 主题包 `icons` 字段允许覆盖的图标名（与站内图标集一致）。 */
export const THEME_ICON_NAMES: readonly IconName[] = [
  'home',
  'folder',
  'comments',
  'card',
  'gear',
  'arrow',
  'back',
  'code',
  'star',
  'palette',
  'globe',
  'bell',
  'lock',
  'shield',
  'store',
  'ticket',
];

export function sanitizeThemeIconSvg(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 12_000) return null;
  if (!/^<svg[\s>]/i.test(trimmed) || !/<\/svg>$/i.test(trimmed)) return null;
  if (
    /<script|<\/script|<foreignObject|<iframe|<object|<embed|<style|<!|javascript:|\son[a-z]+\s*=|data:text\/html|(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/)/i.test(
      trimmed,
    )
  ) {
    return null;
  }
  return trimmed;
}

export interface ThemeItem {
  id: SkinId;
  name: Localized;
  description: Localized;
  /** 兑换所需积分；0 表示默认免费主题 */
  price: number;
  iconSet: IconSetName;
  /** 可选的主题规格（内置主题也可使用完整主题包能力） */
  spec?: ThemeSpec;
  /** 仅通过活动奖励获得 */
  rewardOnly?: boolean;
}

export const DEFAULT_SKIN: SkinId = 'default';

/** 用户投稿主题审核通过后，其他用户购买时投稿者获得的分成比例。 */
export const THEME_AUTHOR_SHARE = 0.7;

export function themeAuthorShare(price: number): number {
  return Math.max(0, Math.floor(price * THEME_AUTHOR_SHARE));
}

const CHRISTMAS_BACKGROUND_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='52' height='52'>" +
  "<g fill='none' stroke='#d94b3f' stroke-opacity='.2' stroke-width='1.2' stroke-linecap='round'>" +
  "<path d='M10 2v14M3 9h14M6 5l8 8M14 5l-8 8'/>" +
  "<path d='M38 29v14M31 36h14M34 32l8 8M42 32l-8 8'/>" +
  '</g>' +
  "<g fill='#3f8f5a' fill-opacity='.22'><circle cx='38' cy='12' r='2'/><circle cx='10' cy='39' r='2'/><circle cx='48' cy='46' r='1.5'/></g>" +
  '</svg>';

const CHRISTMAS_LOGO_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'>" +
  "<circle cx='48' cy='52' r='40' fill='#1f5f45'/>" +
  "<circle cx='48' cy='52' r='37' fill='none' stroke='#f6d58b' stroke-width='2'/>" +
  "<path d='M48 22l10 17H53l8 15H57l9 16H30l9-16h-4l8-15h-5l10-17Z' fill='#2f8b5e'/>" +
  "<path d='M48 22l10 17H53l8 15H57l9 16h-6V22Z' fill='#24734d' opacity='.55'/>" +
  "<rect x='44' y='70' width='8' height='8' rx='1.5' fill='#b8322f'/>" +
  "<path d='M48 10l2.4 4.8 5.3.8-3.8 3.7.9 5.3L48 22.1l-4.8 2.5.9-5.3-3.8-3.7 5.3-.8L48 10Z' fill='#f6d58b'/>" +
  "<circle cx='28' cy='30' r='2' fill='#ffffff' fill-opacity='.8'/><circle cx='66' cy='38' r='1.6' fill='#ffffff' fill-opacity='.7'/><circle cx='24' cy='58' r='1.4' fill='#ffffff' fill-opacity='.6'/>" +
  '</svg>';

const CHRISTMAS_SPEC: ThemeSpec = {
  light: {
    bg: '#fff8f1',
    surface: '#fffdf9',
    sidebarBg: '#fff1e3',
    text: '#2b1a18',
    textSub: '#6b4a43',
    textMuted: '#9b7a70',
    accent: '#c8262e',
    onAccent: '#ffffff',
    border: '#f0d7c8',
    toggleOff: '#efdcd0',
  },
  dark: {
    bg: '#191214',
    surface: '#241a1d',
    sidebarBg: '#1e1518',
    text: '#fff4ec',
    textSub: '#e2c7b8',
    textMuted: '#b09284',
    accent: '#ff7770',
    onAccent: '#24100f',
    border: '#3d2b2e',
    toggleOff: '#3a2a2e',
  },
  background: {
    type: 'image',
    source: 'svg',
    value: CHRISTMAS_BACKGROUND_SVG,
    size: 'auto',
    repeat: true,
  },
  logo: { type: 'svg', value: CHRISTMAS_LOGO_SVG },
  headingFont: 'serif',
  bodyFont: 'sans',
  cardStyle: 'default',
  iconSet: 'christmas',
  radius: 18,
};

const NEWYEAR_2027_BACKGROUND_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>" +
  "<g fill='none' stroke-linecap='round'>" +
  "<g stroke='#d13a3a' stroke-opacity='.18' stroke-width='1.3'>" +
  "<path d='M28 26V14M28 26v12M28 26H16M28 26h12M20 18l-8-8M36 18l8-8M20 34l-8 8M36 34l8 8'/>" +
  "<path d='M84 92V80M84 92v12M84 92H72M84 92h12M76 84l-8-8M92 84l8-8M76 100l-8 8M92 100l8 8'/>" +
  '</g>' +
  "<g stroke='#e0a93b' stroke-opacity='.3' stroke-width='1.1'>" +
  "<path d='M58 64V52M58 64v12M58 64H46M58 64h12M50 56l-8-8M66 56l8-8M50 72l-8 8M66 72l8 8'/>" +
  '</g>' +
  '</g>' +
  "<g fill='#e0a93b' fill-opacity='.36'>" +
  "<circle cx='12' cy='12' r='1.6'/><circle cx='44' cy='10' r='1.3'/><circle cx='108' cy='30' r='1.8'/>" +
  "<circle cx='62' cy='40' r='1.2'/><circle cx='18' cy='68' r='1.5'/><circle cx='108' cy='66' r='1.3'/>" +
  "<circle cx='44' cy='110' r='1.7'/><circle cx='104' cy='112' r='1.4'/>" +
  '</g>' +
  "<g fill='#d13a3a' fill-opacity='.24'>" +
  "<path d='M74 20l1.7 3.6 3.9.6-2.8 2.7.7 3.9-3.5-1.9-3.5 1.9.7-3.9-2.8-2.7 3.9-.6L74 20Z'/>" +
  "<path d='M42 74l1.4 3 3.2.5-2.3 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.3-2.2 3.2-.5L42 74Z'/>" +
  "<path d='M104 46l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4L104 46Z'/>" +
  '</g>' +
  '</svg>';

const NEWYEAR_2027_LOGO_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'>" +
  "<defs><linearGradient id='ny27' x1='0' y1='0' x2='0' y2='1'>" +
  "<stop offset='0' stop-color='#e33a3a'/><stop offset='1' stop-color='#a41222'/>" +
  '</linearGradient></defs>' +
  "<circle cx='48' cy='48' r='44' fill='url(#ny27)'/>" +
  "<circle cx='48' cy='48' r='40' fill='none' stroke='#f7d27a' stroke-width='2.2'/>" +
  "<circle cx='48' cy='48' r='35' fill='none' stroke='#f7d27a' stroke-opacity='.45' stroke-width='1'/>" +
  "<g stroke='#f7d27a' stroke-width='1.5' stroke-linecap='round' fill='none' stroke-opacity='.9'>" +
  "<path d='M25 26v-7M25 26h7M21 22l4-4M29 22l-4-4'/>" +
  "<path d='M71 72v7M71 72h-7M75 76l-4 4M67 76l4 4'/>" +
  '</g>' +
  "<text x='48' y='59' text-anchor='middle' font-family='Georgia, serif' font-size='26' font-weight='700' fill='#ffe9b0'>2027</text>" +
  "<path d='M48 10l2.2 4.4 4.8.7-3.5 3.4.8 4.8L48 20.9l-4.3 2.4.8-4.8-3.5-3.4 4.8-.7L48 10Z' fill='#f7d27a'/>" +
  "<g fill='#ffe9b0'>" +
  "<path d='M18 50l1.2 2.4 2.6.4-1.9 1.9.4 2.6-2.3-1.2-2.3 1.2.4-2.6-1.9-1.9 2.6-.4L18 50Z'/>" +
  "<path d='M78 38l1 2 2.2.3-1.6 1.6.4 2.2-2-1-2 1 .4-2.2-1.6-1.6 2.2-.3L78 38Z'/>" +
  '</g>' +
  '</svg>';

const NEWYEAR_2027_SPEC: ThemeSpec = {
  light: {
    bg: '#fff7ef',
    surface: '#fffdfb',
    sidebarBg: '#fff0e4',
    text: '#2a1712',
    textSub: '#6b4034',
    textMuted: '#9b7466',
    accent: '#c9242c',
    onAccent: '#ffffff',
    border: '#f1d7c3',
    toggleOff: '#ecd8c8',
  },
  dark: {
    bg: '#170f13',
    surface: '#23161d',
    sidebarBg: '#1c1218',
    text: '#fff5ec',
    textSub: '#e9c9b8',
    textMuted: '#b69283',
    accent: '#f6c453',
    onAccent: '#241208',
    border: '#3b2831',
    toggleOff: '#382831',
  },
  background: {
    type: 'image',
    source: 'svg',
    value: NEWYEAR_2027_BACKGROUND_SVG,
    size: 'auto',
    repeat: true,
  },
  logo: { type: 'svg', value: NEWYEAR_2027_LOGO_SVG },
  headingFont: 'serif',
  bodyFont: 'sans',
  cardStyle: 'default',
  iconSet: 'newyear',
  radius: 18,
};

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
    id: 'christmas',
    name: { zh: '圣诞夜曲', en: 'Christmas Night' },
    description: {
      zh: '暖红与松绿的圣诞配色、雪花背景、主题徽标和圣诞图标集，免费使用。',
      en: 'Warm red and pine green, snowflake background, a theme emblem and a Christmas icon set — free for everyone.',
    },
    price: 0,
    iconSet: 'christmas',
    spec: CHRISTMAS_SPEC,
  },
  {
    id: 'newyear2027',
    name: { zh: '喜迎2027', en: 'Hello 2027' },
    description: {
      zh: '红金新年配色、烟花与星火背景、2027 主题徽标和新年图标集；完成「找一找」活动后解锁使用。',
      en: 'A red-and-gold New Year palette, fireworks and starlight, a 2027 emblem and a New Year icon set — unlocked by completing a Scavenger Hunt.',
    },
    price: 0,
    iconSet: 'newyear',
    spec: NEWYEAR_2027_SPEC,
    rewardOnly: true,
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
  return (
    value === 'default' ||
    value === 'christmas' ||
    value === 'pixel' ||
    value === 'paper' ||
    value === 'aurora' ||
    value === 'newyear2027'
  );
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
    ...(item.rewardOnly ? { rewardOnly: true } : {}),
    ...(item.spec ? { spec: item.spec } : {}),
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

const PRESET_BACKGROUNDS: readonly ThemePresetBackground[] = ['plain', 'dots', 'grid', 'aurora'];
const MAX_IMAGE_URL_LENGTH = 1000;
const MAX_SVG_LENGTH = 120000;

function normalizeAssetValue(value: unknown, kind: 'url' | 'svg'): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (kind === 'url') {
    if (trimmed.length > MAX_IMAGE_URL_LENGTH) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    } catch {
      return null;
    }
    return trimmed;
  }
  if (trimmed.length > MAX_SVG_LENGTH) return null;
  if (!/^<svg[\s>]/i.test(trimmed) && !/^<\?xml[\s\S]*?<svg[\s>]/i.test(trimmed)) return null;
  if (/<script|javascript:|on[a-z]+\s*=/i.test(trimmed)) return null;
  return trimmed;
}

function normalizeLogo(input: unknown): ThemeLogo | null {
  if (typeof input === 'string') {
    const value = normalizeAssetValue(input, 'url');
    return value ? { type: 'url', value } : null;
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  if (raw.type !== 'url' && raw.type !== 'svg') return null;
  const value = normalizeAssetValue(raw.value, raw.type);
  return value ? { type: raw.type, value } : null;
}

function normalizeBackground(input: unknown): ThemeBackground | null {
  if (input === undefined || input === null || input === '') {
    return { type: 'preset', value: 'plain' };
  }
  if (typeof input === 'string') {
    return PRESET_BACKGROUNDS.includes(input as ThemePresetBackground)
      ? { type: 'preset', value: input as ThemePresetBackground }
      : null;
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  if (raw.type === 'preset') {
    return typeof raw.value === 'string' &&
      PRESET_BACKGROUNDS.includes(raw.value as ThemePresetBackground)
      ? { type: 'preset', value: raw.value as ThemePresetBackground }
      : null;
  }
  const source =
    raw.type === 'image'
      ? raw.source === 'url' || raw.source === 'svg'
        ? raw.source
        : null
      : raw.type === 'url' || raw.type === 'svg'
        ? raw.type
        : null;
  if (!source) return null;
  const value = normalizeAssetValue(raw.value, source);
  if (!value) return null;
  const size = raw.size === undefined || raw.size === null || raw.size === '' ? 'cover' : raw.size;
  if (size !== 'cover' && size !== 'contain' && size !== 'auto') return null;
  return {
    type: 'image',
    source,
    value,
    size,
    repeat: raw.repeat === true,
  };
}

/** 校验并补全主题规格（配色、背景、标志、字体、卡片风格、图标集、圆角）。 */
export function normalizeThemeSpec(input: unknown): ThemeSpec | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const light = normalizeColors(raw.light);
  const dark = normalizeColors(raw.dark);
  if (!light || !dark) return null;

  const background = normalizeBackground(raw.background);
  if (!background) return null;

  let logo: ThemeLogo | undefined;
  if (raw.logo !== undefined && raw.logo !== null && raw.logo !== '') {
    const normalizedLogo = normalizeLogo(raw.logo);
    if (!normalizedLogo) return null;
    logo = normalizedLogo;
  }

  const headingFont: ThemeHeadingFont =
    raw.headingFont === undefined || raw.headingFont === null || raw.headingFont === ''
      ? 'sans'
      : (raw.headingFont as ThemeHeadingFont);
  if (!['sans', 'serif', 'mono'].includes(headingFont)) return null;

  const bodyFont: ThemeBodyFont =
    raw.bodyFont === undefined || raw.bodyFont === null || raw.bodyFont === ''
      ? 'sans'
      : (raw.bodyFont as ThemeBodyFont);
  if (!['sans', 'serif', 'mono'].includes(bodyFont)) return null;

  const cardStyle: ThemeCardStyle =
    raw.cardStyle === undefined || raw.cardStyle === null || raw.cardStyle === ''
      ? 'default'
      : (raw.cardStyle as ThemeCardStyle);
  if (!['default', 'flat', 'outline', 'glass'].includes(cardStyle)) return null;

  const iconSet: ThemeIconSet =
    raw.iconSet === undefined || raw.iconSet === null || raw.iconSet === ''
      ? 'line'
      : (raw.iconSet as ThemeIconSet);
  if (!['line', 'pixel', 'christmas', 'newyear'].includes(iconSet)) return null;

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

  let icons: Partial<Record<IconName, string>> | undefined;
  if (raw.icons !== undefined && raw.icons !== null && raw.icons !== '') {
    if (typeof raw.icons !== 'object' || Array.isArray(raw.icons)) return null;
    const iconEntries = Object.entries(raw.icons as Record<string, unknown>);
    if (iconEntries.length > THEME_ICON_NAMES.length) return null;
    const normalizedIcons: Partial<Record<IconName, string>> = {};
    for (const [name, value] of iconEntries) {
      if (!(THEME_ICON_NAMES as readonly string[]).includes(name)) return null;
      if (typeof value !== 'string') return null;
      const sanitized = sanitizeThemeIconSvg(value);
      if (!sanitized) return null;
      normalizedIcons[name as IconName] = sanitized;
    }
    if (Object.keys(normalizedIcons).length > 0) icons = normalizedIcons;
  }

  const spec: ThemeSpec = {
    light,
    dark,
    background,
    headingFont,
    bodyFont,
    cardStyle,
    iconSet,
    radius,
  };
  if (logo) spec.logo = logo;
  if (icons) spec.icons = icons;
  return spec;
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
      background: {
        type: 'svg',
        value:
          "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><circle cx='2' cy='2' r='1' fill='#3b6ef5' fill-opacity='.25'/></svg>",
        size: 'auto',
        repeat: true,
      },
      logo: {
        type: 'svg',
        value:
          "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='28' fill='#3b6ef5'/><path d='M20 35c6-11 18-11 24 0' fill='none' stroke='#ffffff' stroke-width='5' stroke-linecap='round'/></svg>",
      },
      headingFont: 'sans',
      bodyFont: 'sans',
      cardStyle: 'default',
      iconSet: 'line',
      icons: {
        home: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 11 12 4l8 7v9h-5v-6H9v6H4Z' fill='none' stroke='currentColor' stroke-width='2' stroke-linejoin='round'/></svg>",
      },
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
