export interface AccentPalette {
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentSofter: string;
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

function relativeLuminance(hex: string): number {
  const toLinear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function buildAccentPalette(
  accentColor: string,
  theme: 'light' | 'dark',
): AccentPalette | null {
  if (!isHexColor(accentColor)) return null;
  const base = accentColor.toLowerCase();
  if (theme === 'light') {
    const onAccent = relativeLuminance(base) > 0.19 ? '#0e1015' : '#ffffff';
    return {
      accent: base,
      onAccent,
      accentSoft: mixColors(base, '#ffffff', 0.1),
      accentSofter: mixColors(base, '#ffffff', 0.05),
    };
  }
  const accent = mixColors(base, '#ffffff', 0.65);
  const onAccent = relativeLuminance(accent) > 0.19 ? '#0e1015' : '#ffffff';
  return {
    accent,
    onAccent,
    accentSoft: mixColors(base, '#0e1015', 0.28),
    accentSofter: mixColors(base, '#0e1015', 0.14),
  };
}
