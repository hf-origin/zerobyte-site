import type { Localized } from './types';

/** 库存型商品：购买后得到补签卡，可在最近 7 天漏签日期中使用。 */
export const MAKEUP_CARD_ITEM_KEY = 'makeup_card';
/** 找一找提示卡：在活动页对某个尚未找到的目标使用，显示目标所在页面。 */
export const HUNT_HINT_ITEM_KEY = 'hunt_hint';
/** 工单加急：为自己的待处理工单加急，管理员列表优先显示。 */
export const TICKET_URGENT_ITEM_KEY = 'ticket_urgent';
/** 个人主页徽章：购买后永久展示在个人主页。 */
export const BADGE_ITEM_KEY = 'badge';

export interface PointShopItemDef {
  key: string;
  name: Localized;
  description: Localized;
  price: number;
}

export interface PointShopBadgeDef {
  id: string;
  name: Localized;
  description: Localized;
  price: number;
}

export const POINT_SHOP_ITEMS: readonly PointShopItemDef[] = [
  {
    key: MAKEUP_CARD_ITEM_KEY,
    name: { zh: '补签卡', en: 'Make-up check-in card' },
    description: {
      zh: '购买后可补签最近 7 天内漏签的任意一天，计入连续签到，但不额外发放签到积分。',
      en: 'Use it to make up any missed check-in within the last 7 days. It counts toward your streak but does not grant check-in points again.',
    },
    price: 20,
  },
  {
    key: HUNT_HINT_ITEM_KEY,
    name: { zh: '找一找提示卡', en: 'Hunt hint card' },
    description: {
      zh: '在活动页对某个尚未找到的目标使用，显示该目标当前所在的页面（页面内具体位置仍需自己寻找）。',
      en: 'Use it on an unfound target in an activity to reveal which page the target is currently on (you still need to find its position on that page).',
    },
    price: 10,
  },
  {
    key: TICKET_URGENT_ITEM_KEY,
    name: { zh: '工单加急', en: 'Ticket priority' },
    description: {
      zh: '为自己的待处理工单加急，管理员工单列表会优先显示加急工单。',
      en: 'Mark one of your open or processing tickets as urgent. Admins see urgent tickets first.',
    },
    price: 20,
  },
];

export const POINT_SHOP_BADGES: readonly PointShopBadgeDef[] = [
  {
    id: 'starlight',
    name: { zh: '星火徽章', en: 'Starlight Badge' },
    description: { zh: '像星火一样点亮个人主页。', en: 'Light up your profile like a spark.' },
    price: 20,
  },
  {
    id: 'explorer',
    name: { zh: '惊澜探索者', en: 'Jinglan Explorer' },
    description: { zh: '致敬喜欢探索站内每个角落的你。', en: 'For those who love exploring every corner of the site.' },
    price: 30,
  },
  {
    id: 'creator',
    name: { zh: '创作者', en: 'Creator' },
    description: { zh: '把创意和作品分享给更多人。', en: 'Share your ideas and creations with everyone.' },
    price: 40,
  },
  {
    id: 'guardian',
    name: { zh: '守护者', en: 'Guardian' },
    description: { zh: '感谢你一直守护惊澜社区。', en: 'Thank you for helping protect the Jinglan community.' },
    price: 60,
  },
];

export function pointShopItemDef(key: string): PointShopItemDef | undefined {
  return POINT_SHOP_ITEMS.find((item) => item.key === key);
}

export function pointShopBadgeDef(id: string): PointShopBadgeDef | undefined {
  return POINT_SHOP_BADGES.find((badge) => badge.id === id);
}

export function pointShopPurchaseLabel(
  itemKey: string,
  context?: { badgeId?: string; ticketId?: string; targetId?: string; activityId?: string },
): string {
  if (itemKey === BADGE_ITEM_KEY) {
    const badge = context?.badgeId ? pointShopBadgeDef(context.badgeId) : undefined;
    return `积分商店：主页徽章·${badge?.name.zh ?? context?.badgeId ?? '未知徽章'}`;
  }
  const item = pointShopItemDef(itemKey);
  if (!item) return `积分商店：${itemKey}`;
  return `积分商店：${item.name.zh}`;
}
