/** 2027 跨年活动时间窗口（北京时间）。 */
export const NEWYEAR_EVENT_START_MS = Date.parse('2026-12-31T00:00:00+08:00');
export const NEWYEAR_TARGET_MS = Date.parse('2027-01-01T00:00:00+08:00');
export const NEWYEAR_EVENT_END_MS = Date.parse('2027-01-10T23:59:59+08:00');
export const NEWYEAR_WISH_MAX_LENGTH = 120;

export type NewyearPhase = 'before' | 'after' | 'ended';

export function newyearPhase(nowMs: number): NewyearPhase {
  if (nowMs < NEWYEAR_TARGET_MS) return 'before';
  if (nowMs <= NEWYEAR_EVENT_END_MS) return 'after';
  return 'ended';
}
