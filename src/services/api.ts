import { siteContent } from '../data/content';
import type { Account, MeResponse, SiteContent, SiteResponse } from '../shared/types';

/**
 * 站点内容接口。所有视图只依赖这个接口，不直接依赖数据源。
 * - StaticSiteApi：纯静态模式，读取打包进前端的 `siteContent`。
 * - HttpSiteApi：配置了 `VITE_SITE_API_BASE` 后，从 Cloudflare Worker 的 `/api/site` 拉取。
 */
export interface SiteApi {
  getSiteContent(): Promise<SiteContent>;
}

/**
 * 当前登录会话接口。静态模式下没有登录系统，始终返回 null（匿名）。
 * 接入认证后（例如 Worker 的 Cookie 或 Bearer Token），这里会返回当前账号。
 */
export interface SessionApi {
  getCurrentAccount(): Promise<Account | null>;
}

export class StaticSiteApi implements SiteApi {
  async getSiteContent(): Promise<SiteContent> {
    return siteContent;
  }
}

export class StaticSessionApi implements SessionApi {
  async getCurrentAccount(): Promise<Account | null> {
    return null;
  }
}

/** 远端 API 不可达时回退到打包进前端的静态内容，避免页面空白。 */
export class FallbackSiteApi implements SiteApi {
  constructor(
    private readonly remote: SiteApi,
    private readonly local: SiteApi,
  ) {}

  async getSiteContent(): Promise<SiteContent> {
    try {
      return await this.remote.getSiteContent();
    } catch (error) {
      console.warn('Site API unavailable; falling back to bundled content.', error);
      return this.local.getSiteContent();
    }
  }
}

/** 远端会话接口不可达时按未登录处理。 */
export class FallbackSessionApi implements SessionApi {
  constructor(
    private readonly remote: SessionApi,
    private readonly local: SessionApi,
  ) {}

  async getCurrentAccount(): Promise<Account | null> {
    try {
      return await this.remote.getCurrentAccount();
    } catch (error) {
      console.warn('Session API unavailable; falling back to anonymous.', error);
      return this.local.getCurrentAccount();
    }
  }
}

export class HttpSiteApi implements SiteApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async getSiteContent(): Promise<SiteContent> {
    const response = await fetch(`${this.baseUrl}/api/site`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Site API responded with ${response.status}`);
    }
    const payload = (await response.json()) as SiteResponse;
    if (!payload || typeof payload !== 'object' || !payload.content) {
      throw new Error('Site API returned an unexpected payload');
    }
    return payload.content;
  }
}

export class HttpSessionApi implements SessionApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async getCurrentAccount(): Promise<Account | null> {
    const response = await fetch(`${this.baseUrl}/api/me`, {
      headers: { Accept: 'application/json' },
    });
    if (response.status === 401) return null;
    if (!response.ok) {
      throw new Error(`Session API responded with ${response.status}`);
    }
    const payload = (await response.json()) as MeResponse;
    if (!payload || typeof payload !== 'object' || !('account' in payload)) {
      throw new Error('Session API returned an unexpected payload');
    }
    return payload.account ?? null;
  }
}

function readConfiguredApiBase(): string | null {
  const fromEnv = import.meta.env.VITE_SITE_API_BASE as string | undefined;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();
  const meta = document.querySelector<HTMLMetaElement>('meta[name="site-api-base"]');
  const fromMeta = meta?.content.trim();
  if (fromMeta) return fromMeta;
  const fromWindow = (window as Window & { __SITE_API_BASE__?: unknown }).__SITE_API_BASE__;
  if (typeof fromWindow === 'string' && fromWindow.trim()) return fromWindow.trim();
  return null;
}

export function createSiteApi(): SiteApi {
  const baseUrl = readConfiguredApiBase();
  return baseUrl
    ? new FallbackSiteApi(new HttpSiteApi(baseUrl), new StaticSiteApi())
    : new StaticSiteApi();
}

export function createSessionApi(): SessionApi {
  const baseUrl = readConfiguredApiBase();
  return baseUrl
    ? new FallbackSessionApi(new HttpSessionApi(baseUrl), new StaticSessionApi())
    : new StaticSessionApi();
}
