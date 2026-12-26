import type { Announcement } from './types';

/** 公告按发布时间升序编号（最早为 1）；新公告总是获得更大的编号。 */
export function withAnnouncementNumbers(announcements: Announcement[]): Announcement[] {
  const chronological = [...announcements].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
  const numbers = new Map(
    chronological.map((item, index) => [item.id, item.number ?? index + 1]),
  );
  return announcements.map((item) => ({
    ...item,
    number: numbers.get(item.id) ?? 1,
  }));
}

/** 展示排序：置顶优先，其次按时间倒序。 */
export function compareAnnouncementsForDisplay(a: Announcement, b: Announcement): number {
  return (
    Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
    b.createdAt.localeCompare(a.createdAt) ||
    a.id.localeCompare(b.id)
  );
}
