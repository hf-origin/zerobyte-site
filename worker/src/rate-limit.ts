import type { Env } from './env';

export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
  lockMs: number;
}

export interface LoginRateKeys {
  ipKey: string;
  accountKey: string;
}

interface RateLimitRow {
  key: string;
  failures: number;
  window_start: string;
  locked_until: string | null;
}

export const LOGIN_IP_POLICY: RateLimitPolicy = {
  limit: 10,
  windowMs: 10 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
};

export const LOGIN_ACCOUNT_POLICY: RateLimitPolicy = {
  limit: 5,
  windowMs: 10 * 60 * 1000,
  lockMs: 10 * 60 * 1000,
};

export function clientIp(request: Request): string {
  const direct = request.headers.get('CF-Connecting-IP')?.trim();
  if (direct) return direct;
  const forwarded = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim();
  return forwarded || 'unknown';
}

export function loginRateKeys(request: Request, identifier: string): LoginRateKeys {
  return {
    ipKey: `ip:${clientIp(request)}`,
    accountKey: `account:${identifier.trim().toLowerCase()}`,
  };
}

export async function getLoginLock(
  env: Env,
  keys: LoginRateKeys,
): Promise<{ retryAfterMs: number; lockedUntil: string } | null> {
  const now = Date.now();
  for (const key of [keys.ipKey, keys.accountKey]) {
    const row = await env.DB.prepare(
      'SELECT key, failures, window_start, locked_until FROM login_rate_limits WHERE key = ?',
    )
      .bind(key)
      .first<RateLimitRow>();
    if (!row?.locked_until) continue;
    const until = Date.parse(row.locked_until);
    if (Number.isFinite(until) && until > now) {
      return { retryAfterMs: until - now, lockedUntil: row.locked_until };
    }
  }
  return null;
}

export async function recordLoginFailure(
  env: Env,
  key: string,
  policy: RateLimitPolicy,
): Promise<{ retryAfterMs: number; lockedUntil: string } | null> {
  const now = Date.now();
  const row = await env.DB.prepare(
    'SELECT key, failures, window_start, locked_until FROM login_rate_limits WHERE key = ?',
  )
    .bind(key)
    .first<RateLimitRow>();
  let failures = 1;
  let windowStart = new Date(now).toISOString();
  let lockedUntil: string | null = null;
  if (row && now - Date.parse(row.window_start) < policy.windowMs) {
    failures = Number(row.failures) + 1;
    windowStart = row.window_start;
    if (row.locked_until && Date.parse(row.locked_until) > now) {
      lockedUntil = row.locked_until;
    }
  }
  if (failures >= policy.limit) {
    lockedUntil = new Date(now + policy.lockMs).toISOString();
  }
  await env.DB.prepare(
    `INSERT INTO login_rate_limits (key, failures, window_start, locked_until)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       failures = excluded.failures,
       window_start = excluded.window_start,
       locked_until = excluded.locked_until`,
  )
    .bind(key, failures, windowStart, lockedUntil)
    .run();
  try {
    const staleBefore = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    await env.DB.prepare(
      'DELETE FROM login_rate_limits WHERE window_start < ? AND (locked_until IS NULL OR locked_until < ?)',
    )
      .bind(staleBefore, new Date(now).toISOString())
      .run();
  } catch (error) {
    console.warn('cleanup login rate limits failed', error);
  }
  if (lockedUntil && Date.parse(lockedUntil) > now) {
    return { retryAfterMs: Date.parse(lockedUntil) - now, lockedUntil };
  }
  return null;
}

export async function clearLoginFailures(env: Env, keys: LoginRateKeys): Promise<void> {
  await env.DB.prepare('DELETE FROM login_rate_limits WHERE key IN (?, ?)')
    .bind(keys.ipKey, keys.accountKey)
    .run();
}
