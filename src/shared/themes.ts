import type { Localized, SkinId } from './types';

export type IconSetName = 'line' | 'pixel';

export interface ThemeItem {
  id: SkinId;
  name: Localized;
  description: Localized;
  /** 兑换所需积分；0 表示默认免费主题 */
  price: number;
  iconSet: IconSetName;
}

export const DEFAULT_SKIN: SkinId = 'default';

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

export function getThemeItem(id: SkinId): ThemeItem {
  return THEME_ITEMS.find((item) => item.id === id) ?? THEME_ITEMS[0];
}
