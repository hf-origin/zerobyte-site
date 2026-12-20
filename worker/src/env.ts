import type { D1Database } from './d1';

export interface KVNamespace {
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: ArrayBuffer | ArrayBufferView | string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  DB: D1Database;
  PREVIEWS: KVNamespace;
  /** 逗号分隔的允许跨域来源（需要带 credentials 的精确 Origin）。 */
  ALLOWED_ORIGINS?: string;
}
