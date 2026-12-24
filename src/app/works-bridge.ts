import type { WorkBridgeState, WorkLeaderboard, WorkSave } from '../shared/types';

export interface WorkBridgeHostOptions {
  iframe: HTMLIFrameElement;
  previewUrl: string;
  workId: string;
  getState: () => WorkBridgeState;
  changePoints: (delta: number, reason: string) => Promise<WorkBridgeState>;
  getSave: (workId?: string) => Promise<WorkSave>;
  setSave: (data: unknown, workId?: string) => Promise<WorkSave>;
  getLeaderboard: (options: { workId?: string; limit?: number }) => Promise<WorkLeaderboard>;
  submitScore: (score: number, workId?: string) => Promise<WorkLeaderboard>;
  openLogin: () => void;
  onState?: (state: WorkBridgeState) => void;
}

class BridgeRequestError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** 站点端桥接：在作品预览 iframe 与其父页面之间转发账号、积分和积分变更请求。 */
export class WorkBridgeHost {
  private readonly iframe: HTMLIFrameElement;
  private readonly previewOrigin: string;
  private readonly targetOrigin: string;
  private readonly options: WorkBridgeHostOptions;
  private destroyed = false;

  constructor(options: WorkBridgeHostOptions) {
    this.options = options;
    this.iframe = options.iframe;
    try {
      const url = new URL(options.previewUrl, window.location.href);
      this.previewOrigin = url.origin;
      this.targetOrigin =
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url.origin) &&
        url.pathname.startsWith('/preview/')
          ? '*'
          : url.origin;
    } catch {
      this.previewOrigin = 'null';
      this.targetOrigin = '*';
    }
  }

  start(): void {
    window.addEventListener('message', this.handleMessage);
    this.iframe.addEventListener('load', this.handleLoad);
    // 兼容 iframe 在 host 初始化前已加载完成的情况：child SDK 会发送 hello。
  }

  destroy(): void {
    this.destroyed = true;
    window.removeEventListener('message', this.handleMessage);
    this.iframe.removeEventListener('load', this.handleLoad);
  }

  pushState(state = this.options.getState()): void {
    this.post({ type: 'zerobyte:works:event', event: 'state', data: state });
  }

  private readonly handleLoad = (): void => {
    this.sendReady();
  };

  private readonly handleMessage = (event: MessageEvent): void => {
    if (this.destroyed) return;
    if (event.source !== this.iframe.contentWindow) return;
    if (!this.isAllowedOrigin(event.origin)) return;
    const data: unknown = event.data;
    if (!data || typeof data !== 'object') return;
    const message = data as Record<string, unknown>;
    if (message.source !== 'zerobyte-works-sdk') return;
    if (message.type === 'zerobyte:works:hello') {
      this.sendReady();
      return;
    }
    if (message.type !== 'zerobyte:works:request') return;
    const id = typeof message.id === 'string' ? message.id : '';
    const method = typeof message.method === 'string' ? message.method : '';
    const params =
      message.params && typeof message.params === 'object'
        ? (message.params as Record<string, unknown>)
        : {};
    if (!id || !method) return;
    void this.handleRequest(id, method, params);
  };

  private isAllowedOrigin(origin: string): boolean {
    if (origin === this.previewOrigin) return true;
    return (
      origin === 'null' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(this.previewOrigin)
    );
  }

  private sendReady(): void {
    if (this.destroyed) return;
    const state = this.options.getState();
    this.post({ type: 'zerobyte:works:ready', data: state, workId: this.options.workId });
    this.pushState(state);
  }

  private optionalWorkId(params: Record<string, unknown>): string | undefined {
    return typeof params.workId === 'string' && params.workId.trim()
      ? params.workId.trim()
      : undefined;
  }

  private resolveWorkId(params: Record<string, unknown>): string {
    return this.optionalWorkId(params) ?? this.options.workId;
  }

  private respond(payload: {
    id: string;
    ok: boolean;
    result?: unknown;
    error?: { code: string; message: string };
  }): void {
    this.post({
      type: 'zerobyte:works:response',
      source: 'zerobyte:works:host',
      ...payload,
    });
  }

  private post(message: Record<string, unknown>): void {
    if (this.destroyed) return;
    const target = this.iframe.contentWindow;
    if (!target) return;
    try {
      target.postMessage({ source: 'zerobyte:works:host', ...message }, this.targetOrigin);
    } catch {
      target.postMessage({ source: 'zerobyte:works:host', ...message }, '*');
    }
  }

  private async handleRequest(
    id: string,
    method: string,
    params: Record<string, unknown>,
  ): Promise<void> {
    try {
      let result: unknown;
      switch (method) {
        case 'state.get':
          result = this.options.getState();
          break;
        case 'account.get':
          result = this.options.getState().account;
          break;
        case 'points.get':
          result = this.options.getState().points;
          break;
        case 'points.change': {
          const delta = params.delta;
          const reason = typeof params.reason === 'string' ? params.reason.trim() : '';
          if (typeof delta !== 'number' || !Number.isInteger(delta) || delta === 0) {
            throw new BridgeRequestError('bad_delta', '积分变更量需为非零整数');
          }
          if (!reason) throw new BridgeRequestError('bad_reason', '请填写积分变更原因');
          const state = await this.options.changePoints(delta, reason);
          this.options.onState?.(state);
          this.pushState(state);
          result = state;
          break;
        }
        case 'save.get': {
          result = await this.options.getSave(this.optionalWorkId(params));
          break;
        }
        case 'save.set': {
          if (!Object.prototype.hasOwnProperty.call(params, 'data') || params.data === undefined) {
            throw new BridgeRequestError('bad_save', '缺少存档数据 data');
          }
          const targetWorkId = this.resolveWorkId(params);
          const save = await this.options.setSave(params.data, targetWorkId);
          this.post({
            type: 'zerobyte:works:event',
            event: 'save',
            workId: targetWorkId,
            data: save,
          });
          result = save;
          break;
        }
        case 'login.open': {
          const state = this.options.getState();
          if (state.loggedIn) {
            result = { loggedIn: true, redirecting: false };
          } else {
            result = { loggedIn: false, redirecting: true };
            window.setTimeout(() => {
              if (!this.destroyed) this.options.openLogin();
            }, 0);
          }
          break;
        }
        case 'leaderboard.get': {
          const limitRaw = params.limit;
          const limit =
            typeof limitRaw === 'number' && Number.isFinite(limitRaw)
              ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
              : undefined;
          result = await this.options.getLeaderboard({
            workId: this.optionalWorkId(params),
            limit,
          });
          break;
        }
        case 'leaderboard.submit': {
          const score = params.score;
          if (typeof score !== 'number' || !Number.isFinite(score)) {
            throw new BridgeRequestError('bad_score', 'score 需为有限数字');
          }
          result = await this.options.submitScore(score, this.optionalWorkId(params));
          break;
        }
        default:
          throw new BridgeRequestError('unknown_method', `未知的作品接口方法：${method}`);
      }
      this.respond({ id, ok: true, result });
    } catch (error) {
      const code =
        error instanceof BridgeRequestError
          ? error.code
          : (error as { code?: string }).code || 'bridge_error';
      const message =
        error instanceof Error && error.message ? error.message : '作品接口调用失败';
      this.respond({ id, ok: false, error: { code, message } });
    }
  }
}
