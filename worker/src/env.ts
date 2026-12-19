import type { D1Database } from './d1';

export interface Env {
  DB: D1Database;
  /** 逗号分隔的允许跨域来源（需要带 credentials 的精确 Origin）。 */
  ALLOWED_ORIGINS?: string;
}
