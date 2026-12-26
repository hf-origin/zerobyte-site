/** 指定页面：直接填写以 `#/` 开头的站内链接；随机页面填写 `random`。 */
export const HUNT_RANDOM_PLACEMENT = 'random';

export function normalizeHuntPlacement(value: string): string | null {
  const raw = value.trim();
  if (raw === HUNT_RANDOM_PLACEMENT) return HUNT_RANDOM_PLACEMENT;
  if (!/^#\/\S*$/.test(raw)) return null;
  if (raw.length > 300) return null;
  if (raw.length > 2 && raw.endsWith('/')) return raw.replace(/\/+$/, '');
  return raw;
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
  return path;
}

export function huntPlacementDisplay(placement: string, lang: 'zh' | 'en'): string {
  const normalized = normalizeHuntPlacement(placement);
  if (normalized === HUNT_RANDOM_PLACEMENT) {
    return lang === 'zh' ? '随机页面' : 'Random page';
  }
  return normalized ?? placement;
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
  const index = huntHash(`${userId}:${activityId}:${target.id}`) % randomPages.length;
  return normalizeHuntPath(randomPages[index]);
}
