/** 每日基础签到积分。 */
export const CHECKIN_BASE_POINTS = 5;
/** 每连续 7 天额外奖励。 */
export const CHECKIN_WEEKLY_BONUS = 15;
/** 每满 30 天在 7 天奖励基础上再额外奖励。 */
export const CHECKIN_MONTHLY_BONUS = 30;

/** 连续签到达到 milestone 时获得的额外积分（补签本身不调用此规则）。 */
export function checkinMilestoneReward(streak: number): number {
  if (!Number.isFinite(streak) || streak <= 0) return 0;
  if (streak % 30 === 0) return CHECKIN_WEEKLY_BONUS + CHECKIN_MONTHLY_BONUS;
  if (streak % 7 === 0) return CHECKIN_WEEKLY_BONUS;
  return 0;
}

/** 当前连续天数之后的下一个里程碑（第 7/14/21/28…天或第 30/60…天）。 */
export function nextCheckinMilestone(streak: number): { day: number; reward: number } {
  let day = Math.max(0, Math.floor(streak)) + 1;
  while (day % 7 !== 0 && day % 30 !== 0) day += 1;
  return { day, reward: checkinMilestoneReward(day) };
}
