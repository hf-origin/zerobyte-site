import type { SiteContent, ThemeCatalogItem } from './types';

/** 指定页面：直接填写以 `#/` 开头的站内链接；随机页面填写 `random`。 */
export const HUNT_RANDOM_PLACEMENT = 'random';

/** 修改此值会让所有已存在的随机目标重新分配页面（包括页面内随机位置）。 */
export const HUNT_RANDOM_SALT = 'hunt-v2';

export function normalizeHuntPlacement(value: string): string | null {
  const raw = value.trim();
  if (raw === HUNT_RANDOM_PLACEMENT) return HUNT_RANDOM_PLACEMENT;
  if (!/^#\/\S*$/.test(raw)) return null;
  if (raw.length > 300) return null;
  let normalized = raw.length > 2 && raw.endsWith('/') ? raw.replace(/\/+$/, '') : raw;
  if (normalized === '#/hunts') normalized = '#/activities';
  if (isSpecificWorkPage(normalized)) return null;
  return normalized;
}

export function isValidHuntPlacement(value: string): boolean {
  return normalizeHuntPlacement(value) !== null;
}

export function normalizeHuntPath(value: string): string {
  const raw = (value || '#/home').trim();
  const hashIndex = raw.indexOf('#');
  let path = hashIndex >= 0 ? raw.slice(hashIndex) : `#${raw}`;
  if (!path.startsWith('#')) path = `#${path}`;
  if (path.length > 2 && path.endsWith('/')) path = path.replace(/\/+$/, '');
  if (path === '#/') path = '#/home';
  if (path === '#/hunts') path = '#/activities';
  return path;
}

/** 是否指向某个具体作品（作品详情、游玩、编辑页）；活动目标不允许放在这些页面。 */
export function isSpecificWorkPage(value: string): boolean {
  const path = normalizeHuntPath(value);
  const match = /^#\/works\/([^/?#]+)(?:\/.*)?$/.exec(path);
  return Boolean(match && match[1] !== 'mine' && match[1] !== 'new');
}

export function huntPlacementDisplay(placement: string, lang: 'zh' | 'en'): string {
  const normalized = normalizeHuntPlacement(placement);
  if (normalized === HUNT_RANDOM_PLACEMENT) {
    return lang === 'zh' ? '随机页面' : 'Random page';
  }
  return normalized ?? placement;
}

/**
 * 构建随机页面池：当前站点所有登录用户可访问的页面，包括主页面、
 * 公告/讨论详情、文档、用户主页和主题预览页；不包含具体作品详情/游玩页。
 */
export function buildHuntRandomPool(
  content: SiteContent,
  themes: readonly ThemeCatalogItem[],
): string[] {
  const pool = [
    '#/home',
    '#/announcements',
    '#/activities',
    '#/works',
    '#/discussions',
    '#/tickets',
    '#/shop',
    '#/themes',
    '#/points',
    '#/profile',
    '#/settings',
    '#/docs',
    '#/docs/works-bridge',
    '#/docs/theme-authoring',
  ];
  for (const announcement of content.announcements) {
    pool.push(`#/announcements/${encodeURIComponent(announcement.id)}`);
  }
  for (const discussion of content.discussions) {
    pool.push(`#/discussions/${encodeURIComponent(discussion.id)}`);
  }
  for (const account of content.accounts) {
    pool.push(`#/u/${encodeURIComponent(account.handle)}`);
  }
  for (const theme of themes) {
    pool.push(`#/themes/preview/${encodeURIComponent(theme.id)}`);
  }
  return [...new Set(pool)];
}

/** 校验管理员填写的内联 SVG：只允许普通 `<svg>...</svg>`，拒绝脚本与事件属性。 */
export function sanitizeHuntSvg(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 20_000) return null;
  if (!/^<svg[\s>]/i.test(trimmed) || !/<\/svg>$/i.test(trimmed)) return null;
  if (
    /<script|<\/script|<foreignObject|<iframe|<object|<embed|<style|<!|javascript:|\son[a-z]+\s*=|data:text\/html/i.test(
      trimmed,
    )
  ) {
    return null;
  }
  return trimmed;
}

export function huntHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 解析某个目标在指定用户下显示于哪个页面。
 * 随机页面从 `randomPages`（前端按当前站点内容构建的全站可访问页面池）中确定性选择，
 * 指定页面直接返回以 `#/` 开头的站内链接。
 */
export function resolveHuntTargetPage(
  target: { id: string; placement: string },
  activityId: string,
  userId: string,
  randomPages: readonly string[],
): string | null {
  if (target.placement !== HUNT_RANDOM_PLACEMENT) {
    return normalizeHuntPlacement(target.placement);
  }
  if (randomPages.length === 0) return null;
  const index =
    huntHash(`${HUNT_RANDOM_SALT}:${userId}:${activityId}:${target.id}`) % randomPages.length;
  return normalizeHuntPath(randomPages[index]);
}
