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
        `<symbol id="i-pixel-${name}" viewBox="0 0 24 24">${pixelBitmap(PIXEL_BITMAPS[name])}</symbol>`,
    )
    .join('');
  return `<svg class="svg-defs" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${symbols}</svg>`;
}

export function icon(name: IconName, className = 'icon'): string {
  const pixel =
    typeof document !== 'undefined' && document.documentElement.dataset.iconSet === 'pixel';
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#i-${pixel ? 'pixel-' : ''}${name}"></use></svg>`;
}
