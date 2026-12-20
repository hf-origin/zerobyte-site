export interface AccentPalette {
  accent: string;
  onAccent: string;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

export function normalizeAccentColor(value: unknown): string {
  return typeof value === 'string' && isHexColor(value) ? value.toLowerCase() : '';
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const channel = (value: number): string =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/** 按权重混合两个颜色：weightA 为第一个颜色的占比。 */
function mixColors(colorA: string, colorB: string, weightA: number): string {
  const [ar, ag, ab] = hexToRgb(colorA);
  const [br, bg, bb] = hexToRgb(colorB);
  return rgbToHex(
    ar * weightA + br * (1 - weightA),
    ag * weightA + bg * (1 - weightA),
    ab * weightA + bb * (1 - weightA),
  );
}

/**
 * 自定义强调色只覆盖 --accent / --on-accent / --focus；
 * --accent-soft / --accent-softer 由 CSS 用 color-mix 按当前主题的 surface 自动推导。
 */
export function buildAccentPalette(
  accentColor: string,
  theme: 'light' | 'dark',
): AccentPalette | null {
  if (!isHexColor(accentColor)) return null;
  const base = accentColor.toLowerCase();
  if (theme === 'light') {
    // 以白色为基准计算对比色；主题的深色强调色在暗色模式下自动提亮。
    return { accent: base, onAccent: onAccentForColor(base) };
  }
  const accent = mixColors(base, '#ffffff', 0.65);
  return { accent, onAccent: onAccentForColor(accent) };
}
import { onAccentForColor } from '../shared/themes';
