import type { Localized } from './types';

export interface HuntPageOption {
  key: string;
  label: Localized;
}

/** 管理员可以指定目标的站内页面；`random` 由前端按用户与目标确定性分配。 */
export const HUNT_PAGES: readonly HuntPageOption[] = [
  { key: 'home', label: { zh: '首页', en: 'Home' } },
  { key: 'announcements', label: { zh: '公告', en: 'Announcements' } },
  { key: 'works', label: { zh: '作品', en: 'Works' } },
  { key: 'discussions', label: { zh: '讨论', en: 'Discussions' } },
  { key: 'tickets', label: { zh: '工单', en: 'Tickets' } },
  { key: 'shop', label: { zh: '商店', en: 'Shop' } },
  { key: 'themes', label: { zh: '主题投稿', en: 'Theme submissions' } },
  { key: 'points', label: { zh: '积分流水', en: 'Points history' } },
  { key: 'profile', label: { zh: '个人主页', en: 'Profile' } },
  { key: 'settings', label: { zh: '设置', en: 'Settings' } },
  { key: 'hunts', label: { zh: '找一找', en: 'Scavenger hunt' } },
];

export const HUNT_RANDOM_PAGES: readonly string[] = HUNT_PAGES.map((page) => page.key).filter(
  (key) => key !== 'hunts',
);

const PLACEMENT_KEYS = new Set(HUNT_PAGES.map((page) => page.key));

export function isValidHuntPlacement(value: string): boolean {
  return value === 'random' || PLACEMENT_KEYS.has(value);
}

export function huntPageLabel(key: string, lang: 'zh' | 'en'): string {
  if (key === 'random') return lang === 'zh' ? '随机页面' : 'Random page';
  return HUNT_PAGES.find((page) => page.key === key)?.label[lang] ?? key;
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

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 解析某个目标在指定用户下显示于哪个页面。
 * 随机页面采用「用户 + 活动 + 目标」的确定性哈希，刷新不会改变位置。
 */
export function resolveHuntTargetPage(
  target: { id: string; placement: string },
  activityId: string,
  userId: string,
): string {
  if (target.placement !== 'random') return target.placement;
  const index = hashString(`${userId}:${activityId}:${target.id}`) % HUNT_RANDOM_PAGES.length;
  return HUNT_RANDOM_PAGES[index];
}
