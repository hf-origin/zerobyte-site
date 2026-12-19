import { siteContent } from '../../src/data/content';
import type { HealthResponse, MeResponse, SiteResponse } from '../../src/shared/types';

export interface Env {
  /** 允许跨域的来源，部署时在 wrangler.toml / 控制台配置；`*` 表示不限制。 */
  ALLOWED_ORIGIN?: string;
}

function json(body: unknown, status: number, env: Env): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN ?? '*',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN ?? '*',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
        },
      });
    }

    if (request.method !== 'GET') {
      return json({ error: 'method_not_allowed' }, 405, env);
    }

    const { pathname } = new URL(request.url);

    if (pathname === '/api/health') {
      const body: HealthResponse = { ok: true };
      return json(body, 200, env);
    }

    if (pathname === '/api/site') {
      const body: SiteResponse = { content: siteContent };
      return json(body, 200, env);
    }

    // 账号系统尚未接入认证：始终返回匿名会话。接入后在这里解析登录态并返回当前账号。
    if (pathname === '/api/me') {
      const body: MeResponse = { account: null };
      return json(body, 200, env);
    }

    return json({ error: 'not_found' }, 404, env);
  },
} satisfies { fetch: (request: Request, env: Env) => Promise<Response> };
