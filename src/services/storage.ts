/**
 * localStorage 的安全封装：
 * `file://` 或隐私模式下 localStorage 可能抛异常，此时退回内存，保证设置仍可在当前会话生效。
 */
const memory = new Map<string, string>();

export function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}

export function readJson(key: string): unknown {
  const raw = safeGetItem(key);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

export function writeJson(key: string, value: unknown): void {
  safeSetItem(key, JSON.stringify(value));
}
