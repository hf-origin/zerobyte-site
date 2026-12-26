import type { IconName } from '../shared/types';

/** 图标源（24×24 线性图标），以 SVG symbol 形式内联。 */
const SYMBOLS: Record<IconName, string> = {
  home: '<path d="M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5M9.5 21v-6h5v6"/>',
  folder:
    '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  comments:
    '<path d="M4 5h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 4V7a2 2 0 0 1 2-2Z"/><path d="M7 9h7M7 12h5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2.2 3-2.2s2.5.7 3 2.2M15 10h3M15 14h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 13.9H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1H21v4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
  star: '<path d="m12 3 2.7 5.6 6.3.9-4.5 4.4 1.1 6.1-5.6-3-5.6 3 1.1-6.1L3 9.5l6.3-.9L12 3Z"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="7.5" r="1"/><circle cx="17.5" cy="11" r="1"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-3 7-3 7h18s-3-1-3-7Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.1 7.7 7.5 9.5 4.4-1.8 7.5-5 7.5-9.5V6L12 3Z"/>',
  store: '<path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z"/><path d="M14 8v8"/>',
};

/** 像素风图标（8×8 像素格，每格 3px，填充当前文字色）。 */
const PIXEL_BITMAPS: Record<IconName, readonly string[]> = {
  home: ['...##...', '..####..', '.######.', '########', '#..##..#', '#..##..#', '#..##..#', '########'],
  folder: ['.###....', '#####...', '########', '########', '########', '########', '########', '########'],
  comments: ['.######.', '########', '########', '########', '.######.', '..#.....', '.#......', '#.......'],
  card: ['########', '#......#', '#.##...#', '#.##...#', '#......#', '#..###.#', '#......#', '########'],
  gear: ['..#..#..', '########', '.######.', '###..###', '###..###', '.######.', '########', '..#..#..'],
  arrow: ['....####', '.....###', '....####', '...#.#..', '..#.....', '.#......', '#.......', '........'],
  back: ['...#....', '..##....', '.#######', '########', '.#######', '..##....', '...#....', '........'],
  code: ['..#..#..', '.#....#.', '#......#', '........', '........', '#......#', '.#....#.', '..#..#..'],
  star: ['...##...', '...##...', '########', '.######.', '..####..', '.##..##.', '##....##', '........'],
  palette: ['.######.', '#.#..#.#', '#......#', '###..###', '#......#', '#.#..#.#', '.######.', '........'],
  globe: ['..####..', '.#....#.', '#.#..#.#', '#......#', '#.#..#.#', '.#....#.', '..####..', '........'],
  bell: ['...##...', '..####..', '..####..', '..####..', '.######.', '########', '...##...', '........'],
  lock: ['..####..', '.#....#.', '.#....#.', '########', '###..###', '###..###', '########', '........'],
  shield: ['########', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
  store: ['..#..#..', '.######.', '########', '#.#..#.#', '########', '#......#', '#......#', '########'],
  ticket: ['########', '#...##.#', '#...##.#', '#......#', '#...##.#', '#...##.#', '########', '........'],
};

/** 圣诞主题图标集：在侧边栏导航图标上加入圣诞元素（礼物、雪花、圣诞树、铃铛等）。 */
const CHRISTMAS_SYMBOLS: Record<IconName, string> = {
  home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M9.5 20v-5h5v5"/><circle cx="12" cy="17" r="2.1" stroke-width="1.1"/><path d="M12 15.4v3.2M10.9 16.1l2.2 1.8M13.1 16.1l-2.2 1.8" stroke-width="0.9"/>',
  folder:
    '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 13h18M12 9v11"/><path d="M12 9c-1.7-3.4-5.8-3.4-5.8-1.2 0 1.9 3.1 1.4 5.8 1.2Zm0 0c1.7-3.4 5.8-3.4 5.8-1.2 0 1.9-3.1 1.4-5.8 1.2Z"/>',
  comments:
    '<path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="m12 7.5 1.2 2.4 2.6.4-1.9 1.9.4 2.6-2.3-1.2-2.3 1.2.4-2.6L8.2 10.3l2.6-.4L12 7.5Z" stroke-width="1.3"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="9" cy="11.5" r="2"/><path d="M6 16.2c.5-1.4 1.6-2.1 3-2.1s2.5.7 3 2.1M15 10.5h3M15 14.5h3"/><path d="M6.3 9.7 9 6.3l2.7 3.4" stroke-width="1.2"/><path d="M9 6.3V5.2" stroke-width="1.2"/>',
  gear: '<circle cx="12" cy="11" r="1.6" fill="currentColor" stroke="none"/><path d="M12 2v18M3.5 6.5l17 9M20.5 6.5l-17 9"/><path d="m9.7 3.2 2.3 1.8 2.3-1.8M9.7 18.8l2.3-1.8 2.3 1.8M4.6 9.2l.4 2.8-2.5 1.5M19.4 9.2l-.4 2.8 2.5 1.5" stroke-width="1.2"/>',
  arrow:
    '<path d="M6 18 18 6M9 6h9v9"/><path d="m4.5 10 .7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7.7-1.5ZM18.5 15l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5.5-1Z" fill="currentColor" stroke="none"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/><path d="m4 8 .6 1.2 1.2.6-1.2.6L4 11.6l-.6-1.2L2.2 9.8l1.2-.6L4 8Z" fill="currentColor" stroke="none"/>',
  code: '<path d="M20 12 12 20H4v-8L12 4h8v8Z"/><path d="m8.5 10.5-2 2 2 2M15.5 10.5l2 2-2 2M13 9.5l-2 6"/>',
  star: '<path d="m12 3 2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8L6.7 19.5l1-6L3.4 9.3l6-.9L12 3Z"/>',
  palette:
    '<circle cx="12" cy="14" r="6.5"/><path d="M12 7.5c0-2 1-3 2.5-3.5M9.5 7h5"/><path d="M8.5 11.5c1.5 1 5.5 1 7 0M8.5 15.5c1.5-1 5.5-1 7 0" stroke-width="1.2"/>',
  globe:
    '<circle cx="12" cy="10.5" r="6.5"/><path d="M8 20h8M10 17.5h4"/><path d="M9.5 10 12 6l2.5 4M12 6v5" stroke-width="1.3"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-3 7-3 7h18s-3-1-3-7Z"/><path d="M10 19a2 2 0 0 0 4 0"/><path d="M8.5 5.2c.7-1.3 2.2-1.3 3 0M12.5 5.2c.7-1.3 2.2-1.3 3 0" stroke-width="1.2"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 10v11"/><path d="M12 10c-1.5-2.5-4.5-2.5-4.5-.7s3 1 4.5.7Zm0 0c1.5-2.5 4.5-2.5 4.5-.7s-3 1-4.5.7Z" stroke-width="1.2"/>',
  shield:
    '<path d="M12 3 4.5 6v5.5c0 4.5 3.1 7.7 7.5 9.5 4.4-1.8 7.5-5 7.5-9.5V6L12 3Z"/><path d="M12 7.5 9 12h6l-3-4.5ZM12 12v3M10.5 15h3" stroke-width="1.2"/>',
  store:
    '<path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/><path d="M12 12v5M9.5 14.5h5" stroke-width="1.2"/>',
  ticket:
    '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z"/><path d="M14 8v8"/><path d="M7 10.5c.5-.8 1.5-.8 2 0M7 13.5c.5-.8 1.5-.8 2 0" stroke-width="1.2"/>',
};

const NEWYEAR_SPARKLE =
  "<path d='M4 1.6l.62 1.28 1.4.2-1.02 1 .24 1.4L4 4.82l-1.24.66.24-1.4-1.02-1 1.4-.2L4 1.6Z' fill='#e7b33f' stroke='none'/>";

const NEWYEAR_SYMBOLS = Object.fromEntries(
  (Object.keys(SYMBOLS) as IconName[]).map((name) => [
    name,
    `${SYMBOLS[name]}${NEWYEAR_SPARKLE}`,
  ]),
) as Record<IconName, string>;

interface ThemeIconSymbol {
  viewBox: string;
  body: string;
}

let themeIconSymbols: Partial<Record<IconName, ThemeIconSymbol>> = {};

function parseThemeIconSvg(svg: string): ThemeIconSymbol | null {
  const trimmed = svg.trim();
  const match = /^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i.exec(trimmed);
  if (!match) return null;
  const viewBoxMatch = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(match[1]);
  const viewBox =
    (viewBoxMatch?.[1] ?? '0 0 24 24').replace(/[^0-9.,\s-]/g, '').trim() || '0 0 24 24';
  return { viewBox, body: match[2] };
}

/** 当前应用主题的自定义图标覆盖；传入 undefined/空对象恢复图标集默认。 */
export function setThemeIconSymbols(icons?: Partial<Record<IconName, string>>): void {
  const next: Partial<Record<IconName, ThemeIconSymbol>> = {};
  if (icons) {
    for (const [name, svg] of Object.entries(icons) as [IconName, string][]) {
      const parsed = parseThemeIconSvg(svg);
      if (parsed) next[name] = parsed;
    }
  }
  themeIconSymbols = next;
}

function pixelBitmap(rows: readonly string[]): string {
  const rects: string[] = [];
  rows.forEach((row, y) => {
    let start = -1;
    for (let x = 0; x <= 8; x += 1) {
      const on = row[x] === '#';
      if (on && start === -1) start = x;
      if (!on && start !== -1) {
        rects.push(
          `<rect x="${start * 3}" y="${y * 3}" width="${(x - start) * 3}" height="3"/>`,
        );
        start = -1;
      }
    }
  });
  return `<g fill="currentColor" stroke="none">${rects.join('')}</g>`;
}

export function iconSprite(): string {
  const names = Object.keys(SYMBOLS) as IconName[];
  const symbols = names
    .map(
      (name) =>
        `<symbol id="i-${name}" viewBox="0 0 24 24">${SYMBOLS[name]}</symbol>` +
        `<symbol id="i-pixel-${name}" viewBox="0 0 24 24">${pixelBitmap(PIXEL_BITMAPS[name])}</symbol>` +
        `<symbol id="i-christmas-${name}" viewBox="0 0 24 24">${CHRISTMAS_SYMBOLS[name]}</symbol>` +
        `<symbol id="i-newyear-${name}" viewBox="0 0 24 24">${NEWYEAR_SYMBOLS[name]}</symbol>`,
    )
    .join('');
  const themeSymbols = (Object.entries(themeIconSymbols) as [IconName, ThemeIconSymbol][])
    .map(
      ([name, symbol]) =>
        `<symbol id="i-theme-${name}" viewBox="${symbol.viewBox}">${symbol.body}</symbol>`,
    )
    .join('');
  return `<svg class="svg-defs" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${symbols}${themeSymbols}</svg>`;
}

export function icon(name: IconName, className = 'icon'): string {
  const iconSet =
    typeof document !== 'undefined' ? document.documentElement.dataset.iconSet : undefined;
  const prefix = themeIconSymbols[name]
    ? 'theme-'
    : iconSet === 'pixel'
      ? 'pixel-'
      : iconSet === 'christmas'
        ? 'christmas-'
        : iconSet === 'newyear'
          ? 'newyear-'
          : '';
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#i-${prefix}${name}"></use></svg>`;
}
