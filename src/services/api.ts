import { siteContent } from '../data/content';
import type {
  Account,
  AccountResponse,
  AdjustPointsInput,
  AdjustPointsResponse,
  Announcement,
  AnnouncementResponse,
  CheckinResponse,
  CheckinState,
  ChangeWorkPointsInput,
  ChangeWorkPointsResponse,
  ChangePasswordInput,
  CreateAnnouncementInput,
  AnnouncementPinInput,
  AnnouncementReadsResponse,
  BuyPointShopItemInput,
  CreateDiscussionInput,
  CreateHuntInput,
  CreateInviteCodeInput,
  CreatePromotionInput,
  CreateReplyInput,
  CreateTicketInput,
  CreateTicketReplyInput,
  CreateThemeSubmissionInput,
  CreateWorkInput,
  Discussion,
  DiscussionReply,
  DiscussionResponse,
  InviteCode,
  InviteCodeListResponse,
  Hunt,
  HuntFindResponse,
  HuntHintResponse,
  HuntListResponse,
  InviteCodeResponse,
  LoginInput,
  MeResponse,
  NewyearResponse,
  NewyearState,
  PointAdjustmentListResponse,
  PointLedgerResponse,
  PointShopPurchaseResponse,
  PointShopResponse,
  PointShopState,
  PointShopUseResponse,
  RegisterInput,
  ReplyResponse,
  ReviewThemeSubmissionInput,
  ReviewWorkInput,
  PromotionListResponse,
  PromotionResponse,
  SetRoleInput,
  ShopPromotion,
  ShopResponse,
  ShopState,
  SiteContent,
  SiteResponse,
  ThemeCatalogItem,
  ThemeCatalogResponse,
  ThemeId,
  ThemeSubmission,
  ThemeSubmissionListResponse,
  ThemeSubmissionResponse,
  TicketDetail,
  TicketDetailResponse,
  TicketListResponse,
  TicketReply,
  TicketReplyResponse,
  TicketSummary,
  TicketUrgentResponse,
  UpdateTicketStatusInput,
  UpdateWorkInput,
  Work,
  WorkBridgeState,
  WorkLeaderboard,
  WorkLeaderboardResponse,
  WorkListResponse,
  WorkResponse,
  WorkSave,
  WorkSaveResponse,
} from '../shared/types';
import { builtinThemeCatalog } from '../shared/themes';
import { MAKEUP_CARD_ITEM_KEY } from '../shared/point-shop';

/** API 调用错误；`code === 'offline'` 表示当前为离线静态模式。 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function normalizeBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined && !(init.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const existing = init.headers as Record<string, string> | undefined;
  const response = await fetch(`${normalizeBase(baseUrl)}${path}`, {
    credentials: 'include',
    ...init,
    headers: { ...headers, ...(existing ?? {}) },
  });
  const raw = await response.text();
  let payload: unknown;
  if (raw) {
    try {
      payload = JSON.parse(raw) as unknown;
    } catch {
      payload = undefined;
    }
  }
  if (!response.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `HTTP ${response.status}`;
    throw new ApiError(response.status, message);
  }
  return payload as T;
}

/**
 * 站点内容接口。所有视图只依赖这个接口，不直接依赖数据源。
 * - StaticSiteApi：纯静态模式，读取打包进前端的 `siteContent`。
 * - HttpSiteApi：配置了 `VITE_SITE_API_BASE` 后，从 Cloudflare Worker 的 `/api/site` 拉取。
 */
export interface SiteApi {
  getSiteContent(): Promise<SiteContent>;
  getThemes(): Promise<ThemeCatalogItem[]>;
}

/** 当前登录会话接口。 */
export interface SessionApi {
  getCurrentAccount(): Promise<Account | null>;
}

export interface AuthApi {
  register(input: RegisterInput): Promise<Account>;
  login(input: LoginInput): Promise<Account>;
  logout(): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<void>;
}

export interface ContentApi {
  createWork(input: CreateWorkInput): Promise<Work>;
  createWorkWithUpload(formData: FormData): Promise<Work>;
  updateWork(id: string, input: UpdateWorkInput): Promise<Work>;
  updateWorkWithUpload(id: string, formData: FormData): Promise<Work>;
  getMyWorks(): Promise<Work[]>;
  getWorkReviews(): Promise<Work[]>;
  reviewWork(id: string, input: ReviewWorkInput): Promise<Work>;
  getWorkBridgeState(id: string): Promise<WorkBridgeState>;
  changeWorkPoints(id: string, input: ChangeWorkPointsInput): Promise<ChangeWorkPointsResponse>;
  getWorkSave(id: string): Promise<WorkSave>;
  setWorkSave(id: string, data: unknown): Promise<WorkSave>;
  getWorkLeaderboard(id: string, limit?: number): Promise<WorkLeaderboard>;
  submitWorkScore(id: string, score: number): Promise<WorkLeaderboard>;
  getInviteCodes(): Promise<InviteCode[]>;
  createInviteCode(input: CreateInviteCodeInput): Promise<InviteCode>;
  createDiscussion(input: CreateDiscussionInput): Promise<Discussion>;
  createReply(discussionId: string, input: CreateReplyInput): Promise<DiscussionReply>;
  createAnnouncement(input: CreateAnnouncementInput): Promise<Announcement>;
  updateAnnouncement(id: string, input: CreateAnnouncementInput): Promise<Announcement>;
  deleteAnnouncement(id: string): Promise<void>;
  setAnnouncementPin(id: string, input: AnnouncementPinInput): Promise<Announcement>;
  getAnnouncementReads(): Promise<string[]>;
  markAnnouncementRead(id: string): Promise<void>;
  getCheckin(): Promise<CheckinState>;
  checkIn(): Promise<CheckinResponse>;
  getNewyearState(): Promise<NewyearState>;
  submitNewyearWish(body: string): Promise<NewyearState>;
  getPointLedger(): Promise<PointLedgerResponse>;
  getPointAdjustments(): Promise<PointAdjustmentListResponse>;
  adjustPoints(input: AdjustPointsInput): Promise<AdjustPointsResponse>;
  getHunts(): Promise<Hunt[]>;
  getAdminHunts(): Promise<Hunt[]>;
  createHunt(input: CreateHuntInput): Promise<Hunt>;
  setHuntActive(id: string, input: { active: boolean }): Promise<void>;
  deleteHunt(id: string): Promise<void>;
  findHuntTarget(huntId: string, targetId: string): Promise<HuntFindResponse>;
  hintHuntTarget(huntId: string, targetId: string): Promise<HuntHintResponse>;
  getPointShop(): Promise<PointShopState>;
  buyPointShopItem(input: BuyPointShopItemInput): Promise<PointShopPurchaseResponse>;
  useMakeupCard(date: string): Promise<PointShopUseResponse>;
  getShop(): Promise<ShopState>;
  redeemTheme(themeId: ThemeId): Promise<ShopState>;
  getThemeSubmissions(scope: 'mine' | 'all'): Promise<ThemeSubmission[]>;
  createThemeSubmission(input: CreateThemeSubmissionInput): Promise<ThemeSubmission>;
  reviewThemeSubmission(id: string, input: ReviewThemeSubmissionInput): Promise<ThemeSubmission>;
  delistThemeSubmission(id: string): Promise<ThemeSubmission>;
  getPromotions(): Promise<ShopPromotion[]>;
  createPromotion(input: CreatePromotionInput): Promise<ShopPromotion>;
  deletePromotion(id: string): Promise<void>;
  getTickets(): Promise<TicketSummary[]>;
  getTicket(id: string): Promise<TicketDetail>;
  createTicket(input: CreateTicketInput): Promise<TicketDetail>;
  createTicketReply(ticketId: string, input: CreateTicketReplyInput): Promise<TicketReply>;
  updateTicketStatus(ticketId: string, input: UpdateTicketStatusInput): Promise<TicketDetail>;
  makeTicketUrgent(ticketId: string): Promise<TicketUrgentResponse>;
  setRole(handle: string, input: SetRoleInput): Promise<Account>;
  deleteWork(id: string): Promise<void>;
  deleteDiscussion(id: string): Promise<void>;
}

export class StaticSiteApi implements SiteApi {
  async getSiteContent(): Promise<SiteContent> {
    return siteContent;
  }

  async getThemes(): Promise<ThemeCatalogItem[]> {
    return builtinThemeCatalog();
  }
}

export class StaticSessionApi implements SessionApi {
  async getCurrentAccount(): Promise<Account | null> {
    return null;
  }
}

function offlineError(): ApiError {
  return new ApiError(0, 'offline', 'offline');
}

export class StaticAuthApi implements AuthApi {
  register(_input: RegisterInput): Promise<Account> {
    return Promise.reject(offlineError());
  }

  login(_input: LoginInput): Promise<Account> {
    return Promise.reject(offlineError());
  }

  logout(): Promise<void> {
    return Promise.reject(offlineError());
  }

  changePassword(_input: ChangePasswordInput): Promise<void> {
    return Promise.reject(offlineError());
  }
}

export class StaticContentApi implements ContentApi {
  createWork(_input: CreateWorkInput): Promise<Work> {
    return Promise.reject(offlineError());
  }

  createWorkWithUpload(_formData: FormData): Promise<Work> {
    return Promise.reject(offlineError());
  }

  updateWork(_id: string, _input: UpdateWorkInput): Promise<Work> {
    return Promise.reject(offlineError());
  }

  updateWorkWithUpload(_id: string, _formData: FormData): Promise<Work> {
    return Promise.reject(offlineError());
  }

  getMyWorks(): Promise<Work[]> {
    return Promise.reject(offlineError());
  }

  getWorkReviews(): Promise<Work[]> {
    return Promise.reject(offlineError());
  }

  reviewWork(_id: string, _input: ReviewWorkInput): Promise<Work> {
    return Promise.reject(offlineError());
  }

  getWorkBridgeState(_id: string): Promise<WorkBridgeState> {
    return Promise.reject(offlineError());
  }

  changeWorkPoints(
    _id: string,
    _input: ChangeWorkPointsInput,
  ): Promise<ChangeWorkPointsResponse> {
    return Promise.reject(offlineError());
  }

  getWorkSave(_id: string): Promise<WorkSave> {
    return Promise.reject(offlineError());
  }

  setWorkSave(_id: string, _data: unknown): Promise<WorkSave> {
    return Promise.reject(offlineError());
  }

  getWorkLeaderboard(_id: string, _limit?: number): Promise<WorkLeaderboard> {
    return Promise.reject(offlineError());
  }

  submitWorkScore(_id: string, _score: number): Promise<WorkLeaderboard> {
    return Promise.reject(offlineError());
  }

  getInviteCodes(): Promise<InviteCode[]> {
    return Promise.reject(offlineError());
  }

  createInviteCode(_input: CreateInviteCodeInput): Promise<InviteCode> {
    return Promise.reject(offlineError());
  }

  createDiscussion(_input: CreateDiscussionInput): Promise<Discussion> {
    return Promise.reject(offlineError());
  }

  createReply(_discussionId: string, _input: CreateReplyInput): Promise<DiscussionReply> {
    return Promise.reject(offlineError());
  }

  createAnnouncement(_input: CreateAnnouncementInput): Promise<Announcement> {
    return Promise.reject(offlineError());
  }

  setAnnouncementPin(_id: string, _input: AnnouncementPinInput): Promise<Announcement> {
    return Promise.reject(offlineError());
  }

  updateAnnouncement(_id: string, _input: CreateAnnouncementInput): Promise<Announcement> {
    return Promise.reject(offlineError());
  }

  deleteAnnouncement(_id: string): Promise<void> {
    return Promise.reject(offlineError());
  }

  getAnnouncementReads(): Promise<string[]> {
    return Promise.reject(offlineError());
  }

  markAnnouncementRead(_id: string): Promise<void> {
    return Promise.reject(offlineError());
  }

  getCheckin(): Promise<CheckinState> {
    return Promise.reject(offlineError());
  }

  checkIn(): Promise<CheckinResponse> {
    return Promise.reject(offlineError());
  }

  getNewyearState(): Promise<NewyearState> {
    return Promise.reject(offlineError());
  }

  submitNewyearWish(_body: string): Promise<NewyearState> {
    return Promise.reject(offlineError());
  }

  getPointLedger(): Promise<PointLedgerResponse> {
    return Promise.reject(offlineError());
  }

  getPointAdjustments(): Promise<PointAdjustmentListResponse> {
    return Promise.reject(offlineError());
  }

  adjustPoints(_input: AdjustPointsInput): Promise<AdjustPointsResponse> {
    return Promise.reject(offlineError());
  }

  getHunts(): Promise<Hunt[]> {
    return Promise.reject(offlineError());
  }

  getAdminHunts(): Promise<Hunt[]> {
    return Promise.reject(offlineError());
  }

  createHunt(_input: CreateHuntInput): Promise<Hunt> {
    return Promise.reject(offlineError());
  }

  setHuntActive(_id: string, _input: { active: boolean }): Promise<void> {
    return Promise.reject(offlineError());
  }

  deleteHunt(_id: string): Promise<void> {
    return Promise.reject(offlineError());
  }

  findHuntTarget(_huntId: string, _targetId: string): Promise<HuntFindResponse> {
    return Promise.reject(offlineError());
  }

  hintHuntTarget(_huntId: string, _targetId: string): Promise<HuntHintResponse> {
    return Promise.reject(offlineError());
  }

  getPointShop(): Promise<PointShopState> {
    return Promise.reject(offlineError());
  }

  buyPointShopItem(_input: BuyPointShopItemInput): Promise<PointShopPurchaseResponse> {
    return Promise.reject(offlineError());
  }

  useMakeupCard(_date: string): Promise<PointShopUseResponse> {
    return Promise.reject(offlineError());
  }

  getShop(): Promise<ShopState> {
    return Promise.reject(offlineError());
  }

  redeemTheme(_themeId: ThemeId): Promise<ShopState> {
    return Promise.reject(offlineError());
  }

  getThemeSubmissions(_scope: 'mine' | 'all'): Promise<ThemeSubmission[]> {
    return Promise.reject(offlineError());
  }

  createThemeSubmission(_input: CreateThemeSubmissionInput): Promise<ThemeSubmission> {
    return Promise.reject(offlineError());
  }

  reviewThemeSubmission(
    _id: string,
    _input: ReviewThemeSubmissionInput,
  ): Promise<ThemeSubmission> {
    return Promise.reject(offlineError());
  }

  delistThemeSubmission(_id: string): Promise<ThemeSubmission> {
    return Promise.reject(offlineError());
  }

  getPromotions(): Promise<ShopPromotion[]> {
    return Promise.reject(offlineError());
  }

  createPromotion(_input: CreatePromotionInput): Promise<ShopPromotion> {
    return Promise.reject(offlineError());
  }

  deletePromotion(_id: string): Promise<void> {
    return Promise.reject(offlineError());
  }

  getTickets(): Promise<TicketSummary[]> {
    return Promise.reject(offlineError());
  }

  getTicket(_id: string): Promise<TicketDetail> {
    return Promise.reject(offlineError());
  }

  createTicket(_input: CreateTicketInput): Promise<TicketDetail> {
    return Promise.reject(offlineError());
  }

  createTicketReply(_ticketId: string, _input: CreateTicketReplyInput): Promise<TicketReply> {
    return Promise.reject(offlineError());
  }

  updateTicketStatus(_ticketId: string, _input: UpdateTicketStatusInput): Promise<TicketDetail> {
    return Promise.reject(offlineError());
  }

  makeTicketUrgent(_ticketId: string): Promise<TicketUrgentResponse> {
    return Promise.reject(offlineError());
  }

  setRole(_handle: string, _input: SetRoleInput): Promise<Account> {
    return Promise.reject(offlineError());
  }

  deleteWork(_id: string): Promise<void> {
    return Promise.reject(offlineError());
  }

  deleteDiscussion(_id: string): Promise<void> {
    return Promise.reject(offlineError());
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

  async getThemes(): Promise<ThemeCatalogItem[]> {
    try {
      return await this.remote.getThemes();
    } catch (error) {
      console.warn('Themes API unavailable; falling back to bundled themes.', error);
      return this.local.getThemes();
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
    this.baseUrl = normalizeBase(baseUrl);
  }

  async getSiteContent(): Promise<SiteContent> {
    const payload = await requestJson<SiteResponse>(this.baseUrl, '/api/site');
    if (!payload || typeof payload !== 'object' || !payload.content) {
      throw new Error('Site API returned an unexpected payload');
    }
    return payload.content;
  }

  async getThemes(): Promise<ThemeCatalogItem[]> {
    const payload = await requestJson<ThemeCatalogResponse>(this.baseUrl, '/api/themes');
    if (!Array.isArray(payload?.themes)) {
      throw new Error('Themes API returned an unexpected payload');
    }
    return payload.themes;
  }
}

export class HttpSessionApi implements SessionApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = normalizeBase(baseUrl);
  }

  async getCurrentAccount(): Promise<Account | null> {
    const response = await fetch(`${this.baseUrl}/api/me`, {
      credentials: 'include',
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

export class HttpAuthApi implements AuthApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = normalizeBase(baseUrl);
  }

  async register(input: RegisterInput): Promise<Account> {
    const payload = await requestJson<AccountResponse>(this.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.account) throw new ApiError(500, '注册响应异常');
    return payload.account;
  }

  async login(input: LoginInput): Promise<Account> {
    const payload = await requestJson<AccountResponse>(this.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.account) throw new ApiError(500, '登录响应异常');
    return payload.account;
  }

  async logout(): Promise<void> {
    await requestJson<{ ok: boolean }>(this.baseUrl, '/api/auth/logout', { method: 'POST' });
  }

  async changePassword(input: ChangePasswordInput): Promise<void> {
    await requestJson<{ ok: boolean }>(this.baseUrl, '/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
}

export class HttpContentApi implements ContentApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = normalizeBase(baseUrl);
  }

  async createWork(input: CreateWorkInput): Promise<Work> {
    const payload = await requestJson<WorkResponse>(this.baseUrl, '/api/works', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.work) throw new ApiError(500, '发布响应异常');
    return payload.work;
  }

  async createWorkWithUpload(formData: FormData): Promise<Work> {
    const payload = await requestJson<WorkResponse>(this.baseUrl, '/api/works/upload', {
      method: 'POST',
      body: formData,
    });
    if (!payload?.work) throw new ApiError(500, '发布响应异常');
    return payload.work;
  }

  async updateWork(id: string, input: UpdateWorkInput): Promise<Work> {
    const payload = await requestJson<WorkResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/update`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.work) throw new ApiError(500, '更新响应异常');
    return payload.work;
  }

  async updateWorkWithUpload(id: string, formData: FormData): Promise<Work> {
    const payload = await requestJson<WorkResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/upload`,
      { method: 'POST', body: formData },
    );
    if (!payload?.work) throw new ApiError(500, '更新响应异常');
    return payload.work;
  }

  async getMyWorks(): Promise<Work[]> {
    const payload = await requestJson<WorkListResponse>(this.baseUrl, '/api/works/mine');
    if (!Array.isArray(payload?.works)) throw new ApiError(500, '作品列表响应异常');
    return payload.works;
  }

  async getWorkReviews(): Promise<Work[]> {
    const payload = await requestJson<WorkListResponse>(this.baseUrl, '/api/works/reviews');
    if (!Array.isArray(payload?.works)) throw new ApiError(500, '作品审核列表响应异常');
    return payload.works;
  }

  async reviewWork(id: string, input: ReviewWorkInput): Promise<Work> {
    const payload = await requestJson<WorkResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.work) throw new ApiError(500, '作品审核响应异常');
    return payload.work;
  }

  async getWorkBridgeState(id: string): Promise<WorkBridgeState> {
    return requestJson<WorkBridgeState>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/state`,
    );
  }

  async changeWorkPoints(
    id: string,
    input: ChangeWorkPointsInput,
  ): Promise<ChangeWorkPointsResponse> {
    return requestJson<ChangeWorkPointsResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/points`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  async getWorkSave(id: string): Promise<WorkSave> {
    const payload = await requestJson<WorkSaveResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/save`,
    );
    if (!payload?.save) throw new ApiError(500, '云存档响应异常');
    return payload.save;
  }

  async setWorkSave(id: string, data: unknown): Promise<WorkSave> {
    const payload = await requestJson<WorkSaveResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/save`,
      { method: 'POST', body: JSON.stringify({ data }) },
    );
    if (!payload?.save) throw new ApiError(500, '云存档响应异常');
    return payload.save;
  }

  async getWorkLeaderboard(id: string, limit?: number): Promise<WorkLeaderboard> {
    const query = limit === undefined ? '' : `?limit=${encodeURIComponent(String(limit))}`;
    const payload = await requestJson<WorkLeaderboardResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/leaderboard${query}`,
    );
    if (!payload?.leaderboard) throw new ApiError(500, '排行榜响应异常');
    return payload.leaderboard;
  }

  async submitWorkScore(id: string, score: number): Promise<WorkLeaderboard> {
    const payload = await requestJson<WorkLeaderboardResponse>(
      this.baseUrl,
      `/api/works/${encodeURIComponent(id)}/bridge/leaderboard`,
      { method: 'POST', body: JSON.stringify({ score }) },
    );
    if (!payload?.leaderboard) throw new ApiError(500, '排行榜响应异常');
    return payload.leaderboard;
  }

  async getInviteCodes(): Promise<InviteCode[]> {
    const payload = await requestJson<InviteCodeListResponse>(this.baseUrl, '/api/invite-codes');
    if (!Array.isArray(payload?.inviteCodes)) throw new ApiError(500, '邀请码响应异常');
    return payload.inviteCodes;
  }

  async createInviteCode(input: CreateInviteCodeInput): Promise<InviteCode> {
    const payload = await requestJson<InviteCodeResponse>(this.baseUrl, '/api/invite-codes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.inviteCode) throw new ApiError(500, '邀请码响应异常');
    return payload.inviteCode;
  }

  async createDiscussion(input: CreateDiscussionInput): Promise<Discussion> {
    const payload = await requestJson<DiscussionResponse>(this.baseUrl, '/api/discussions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.discussion) throw new ApiError(500, '发布响应异常');
    return payload.discussion;
  }

  async createReply(discussionId: string, input: CreateReplyInput): Promise<DiscussionReply> {
    const payload = await requestJson<ReplyResponse>(
      this.baseUrl,
      `/api/discussions/${encodeURIComponent(discussionId)}/replies`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.reply) throw new ApiError(500, '回复响应异常');
    return payload.reply;
  }

  async createAnnouncement(input: CreateAnnouncementInput): Promise<Announcement> {
    const payload = await requestJson<AnnouncementResponse>(this.baseUrl, '/api/announcements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.announcement) throw new ApiError(500, '公告响应异常');
    return payload.announcement;
  }

  async setAnnouncementPin(id: string, input: AnnouncementPinInput): Promise<Announcement> {
    const payload = await requestJson<AnnouncementResponse>(
      this.baseUrl,
      `/api/announcements/${encodeURIComponent(id)}/pin`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.announcement) throw new ApiError(500, '公告响应异常');
    return payload.announcement;
  }

  async updateAnnouncement(
    id: string,
    input: CreateAnnouncementInput,
  ): Promise<Announcement> {
    const payload = await requestJson<AnnouncementResponse>(
      this.baseUrl,
      `/api/announcements/${encodeURIComponent(id)}`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.announcement) throw new ApiError(500, '公告响应异常');
    return payload.announcement;
  }

  async deleteAnnouncement(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/announcements/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  }

  async getAnnouncementReads(): Promise<string[]> {
    const payload = await requestJson<AnnouncementReadsResponse>(
      this.baseUrl,
      '/api/announcements/reads',
    );
    if (!Array.isArray(payload?.readIds)) throw new ApiError(500, '公告已读状态响应异常');
    return payload.readIds;
  }

  async markAnnouncementRead(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/announcements/${encodeURIComponent(id)}/read`,
      { method: 'POST' },
    );
  }

  async getCheckin(): Promise<CheckinState> {
    const payload = await requestJson<CheckinResponse>(this.baseUrl, '/api/checkin');
    if (!payload?.checkin) throw new ApiError(500, '签到响应异常');
    return payload.checkin;
  }

  async checkIn(): Promise<CheckinResponse> {
    const payload = await requestJson<CheckinResponse>(this.baseUrl, '/api/checkin', {
      method: 'POST',
    });
    if (!payload?.checkin) throw new ApiError(500, '签到响应异常');
    return payload;
  }

  async getNewyearState(): Promise<NewyearState> {
    const payload = await requestJson<NewyearResponse>(this.baseUrl, '/api/newyear');
    if (!payload?.state) throw new ApiError(500, '跨年活动响应异常');
    return payload.state;
  }

  async submitNewyearWish(body: string): Promise<NewyearState> {
    const payload = await requestJson<NewyearResponse>(this.baseUrl, '/api/newyear/wishes', {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
    if (!payload?.state) throw new ApiError(500, '跨年活动响应异常');
    return payload.state;
  }

  async getPointLedger(): Promise<PointLedgerResponse> {
    const payload = await requestJson<PointLedgerResponse>(
      this.baseUrl,
      '/api/points/ledger',
    );
    if (!Array.isArray(payload?.entries)) throw new ApiError(500, '积分流水响应异常');
    return payload;
  }

  async getPointAdjustments(): Promise<PointAdjustmentListResponse> {
    const payload = await requestJson<PointAdjustmentListResponse>(
      this.baseUrl,
      '/api/points/adjustments',
    );
    if (!Array.isArray(payload?.adjustments)) throw new ApiError(500, '积分调整响应异常');
    return payload;
  }

  async adjustPoints(input: AdjustPointsInput): Promise<AdjustPointsResponse> {
    return requestJson<AdjustPointsResponse>(this.baseUrl, '/api/points/adjust', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async getHunts(): Promise<Hunt[]> {
    const payload = await requestJson<HuntListResponse>(this.baseUrl, '/api/hunts');
    if (!Array.isArray(payload?.hunts)) throw new ApiError(500, '活动响应异常');
    return payload.hunts;
  }

  async getAdminHunts(): Promise<Hunt[]> {
    const payload = await requestJson<HuntListResponse>(this.baseUrl, '/api/hunts/admin');
    if (!Array.isArray(payload?.hunts)) throw new ApiError(500, '活动响应异常');
    return payload.hunts;
  }

  async createHunt(input: CreateHuntInput): Promise<Hunt> {
    const payload = await requestJson<{ hunt?: Hunt }>(this.baseUrl, '/api/hunts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.hunt) throw new ApiError(500, '活动响应异常');
    return payload.hunt;
  }

  async setHuntActive(id: string, input: { active: boolean }): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/hunts/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  async deleteHunt(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/hunts/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  }

  async findHuntTarget(huntId: string, targetId: string): Promise<HuntFindResponse> {
    const payload = await requestJson<HuntFindResponse>(
      this.baseUrl,
      `/api/hunts/${encodeURIComponent(huntId)}/targets/${encodeURIComponent(targetId)}/find`,
      { method: 'POST' },
    );
    if (!payload?.hunt) throw new ApiError(500, '活动响应异常');
    return payload;
  }

  async hintHuntTarget(huntId: string, targetId: string): Promise<HuntHintResponse> {
    const payload = await requestJson<HuntHintResponse>(
      this.baseUrl,
      `/api/hunts/${encodeURIComponent(huntId)}/targets/${encodeURIComponent(targetId)}/hint`,
      { method: 'POST' },
    );
    if (!payload?.hunt || !payload.pointShop) throw new ApiError(500, '活动响应异常');
    return payload;
  }

  async getPointShop(): Promise<PointShopState> {
    const payload = await requestJson<PointShopResponse>(this.baseUrl, '/api/points-shop');
    if (!payload?.pointShop) throw new ApiError(500, '积分商店响应异常');
    return payload.pointShop;
  }

  async buyPointShopItem(input: BuyPointShopItemInput): Promise<PointShopPurchaseResponse> {
    const payload = await requestJson<PointShopPurchaseResponse>(
      this.baseUrl,
      '/api/points-shop/buy',
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.pointShop) throw new ApiError(500, '积分商店响应异常');
    return payload;
  }

  async useMakeupCard(date: string): Promise<PointShopUseResponse> {
    const payload = await requestJson<PointShopUseResponse>(
      this.baseUrl,
      '/api/points-shop/use',
      { method: 'POST', body: JSON.stringify({ itemKey: MAKEUP_CARD_ITEM_KEY, date }) },
    );
    if (!payload?.pointShop || !payload.checkin) throw new ApiError(500, '积分商店响应异常');
    return payload;
  }

  async getShop(): Promise<ShopState> {
    const payload = await requestJson<ShopResponse>(this.baseUrl, '/api/shop');
    if (!payload?.shop) throw new ApiError(500, '商店响应异常');
    return payload.shop;
  }

  async redeemTheme(themeId: ThemeId): Promise<ShopState> {
    const payload = await requestJson<ShopResponse & { themeId?: ThemeId }>(
      this.baseUrl,
      '/api/shop/redeem',
      { method: 'POST', body: JSON.stringify({ themeId }) },
    );
    if (!payload?.shop) throw new ApiError(500, '商店响应异常');
    return payload.shop;
  }

  async getThemeSubmissions(scope: 'mine' | 'all'): Promise<ThemeSubmission[]> {
    const payload = await requestJson<ThemeSubmissionListResponse>(
      this.baseUrl,
      `/api/theme-submissions${scope === 'mine' ? '?scope=mine' : ''}`,
    );
    if (!Array.isArray(payload?.submissions)) throw new ApiError(500, '主题投稿响应异常');
    return payload.submissions;
  }

  async createThemeSubmission(input: CreateThemeSubmissionInput): Promise<ThemeSubmission> {
    const payload = await requestJson<ThemeSubmissionResponse>(
      this.baseUrl,
      '/api/theme-submissions',
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.submission) throw new ApiError(500, '主题投稿响应异常');
    return payload.submission;
  }

  async reviewThemeSubmission(
    id: string,
    input: ReviewThemeSubmissionInput,
  ): Promise<ThemeSubmission> {
    const payload = await requestJson<ThemeSubmissionResponse>(
      this.baseUrl,
      `/api/theme-submissions/${encodeURIComponent(id)}/review`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.submission) throw new ApiError(500, '主题审核响应异常');
    return payload.submission;
  }

  async delistThemeSubmission(id: string): Promise<ThemeSubmission> {
    const payload = await requestJson<ThemeSubmissionResponse>(
      this.baseUrl,
      `/api/theme-submissions/${encodeURIComponent(id)}/delist`,
      { method: 'POST' },
    );
    if (!payload?.submission) throw new ApiError(500, '主题下架响应异常');
    return payload.submission;
  }

  async getPromotions(): Promise<ShopPromotion[]> {
    const payload = await requestJson<PromotionListResponse>(this.baseUrl, '/api/promotions');
    if (!Array.isArray(payload?.promotions)) throw new ApiError(500, '优惠列表响应异常');
    return payload.promotions;
  }

  async createPromotion(input: CreatePromotionInput): Promise<ShopPromotion> {
    const payload = await requestJson<PromotionResponse>(this.baseUrl, '/api/promotions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.promotion) throw new ApiError(500, '优惠响应异常');
    return payload.promotion;
  }

  async deletePromotion(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/promotions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
  }

  async getTickets(): Promise<TicketSummary[]> {
    const payload = await requestJson<TicketListResponse>(this.baseUrl, '/api/tickets');
    if (!Array.isArray(payload?.tickets)) throw new ApiError(500, '工单响应异常');
    return payload.tickets;
  }

  async getTicket(id: string): Promise<TicketDetail> {
    const payload = await requestJson<TicketDetailResponse>(
      this.baseUrl,
      `/api/tickets/${encodeURIComponent(id)}`,
    );
    if (!payload?.ticket) throw new ApiError(500, '工单响应异常');
    return payload.ticket;
  }

  async createTicket(input: CreateTicketInput): Promise<TicketDetail> {
    const payload = await requestJson<TicketDetailResponse>(this.baseUrl, '/api/tickets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!payload?.ticket) throw new ApiError(500, '工单响应异常');
    return payload.ticket;
  }

  async createTicketReply(
    ticketId: string,
    input: CreateTicketReplyInput,
  ): Promise<TicketReply> {
    const payload = await requestJson<TicketReplyResponse>(
      this.baseUrl,
      `/api/tickets/${encodeURIComponent(ticketId)}/replies`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.reply) throw new ApiError(500, '工单回复响应异常');
    return payload.reply;
  }

  async updateTicketStatus(
    ticketId: string,
    input: UpdateTicketStatusInput,
  ): Promise<TicketDetail> {
    const payload = await requestJson<TicketDetailResponse>(
      this.baseUrl,
      `/api/tickets/${encodeURIComponent(ticketId)}/status`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.ticket) throw new ApiError(500, '工单响应异常');
    return payload.ticket;
  }

  async makeTicketUrgent(ticketId: string): Promise<TicketUrgentResponse> {
    const payload = await requestJson<TicketUrgentResponse>(
      this.baseUrl,
      `/api/tickets/${encodeURIComponent(ticketId)}/urgent`,
      { method: 'POST' },
    );
    if (!payload?.ticket || !payload.pointShop) throw new ApiError(500, '工单响应异常');
    return payload;
  }

  async setRole(handle: string, input: SetRoleInput): Promise<Account> {
    const payload = await requestJson<AccountResponse>(
      this.baseUrl,
      `/api/users/${encodeURIComponent(handle)}/role`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    if (!payload?.account) throw new ApiError(500, '权限组响应异常');
    return payload.account;
  }

  async deleteWork(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(this.baseUrl, `/api/works/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async deleteDiscussion(id: string): Promise<void> {
    await requestJson<{ ok: boolean }>(
      this.baseUrl,
      `/api/discussions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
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

export function configuredApiBase(): string | null {
  return readConfiguredApiBase();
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

export function createAuthApi(): AuthApi {
  const baseUrl = readConfiguredApiBase();
  return baseUrl ? new HttpAuthApi(baseUrl) : new StaticAuthApi();
}

export function createContentApi(): ContentApi {
  const baseUrl = readConfiguredApiBase();
  return baseUrl ? new HttpContentApi(baseUrl) : new StaticContentApi();
}
