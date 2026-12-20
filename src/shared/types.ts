export type Lang = 'zh' | 'en';

export interface Localized {
  zh: string;
  en: string;
}

export type IconName =
  | 'home'
  | 'folder'
  | 'comments'
  | 'card'
  | 'gear'
  | 'arrow'
  | 'back'
  | 'code'
  | 'star'
  | 'palette'
  | 'globe'
  | 'bell'
  | 'lock'
  | 'shield'
  | 'store'
  | 'ticket';

/** 权限组：owner 站长、admin 管理员、developer 开发者、member 成员、banned 封禁 */
export type UserRole = 'owner' | 'admin' | 'developer' | 'member' | 'banned';

/** 主题皮肤 */
export type SkinId = 'default' | 'pixel' | 'paper' | 'aurora';

export type AnnouncementKind = 'update' | 'role' | 'custom';

export interface Announcement {
  id: string;
  kind: AnnouncementKind;
  title: Localized;
  body: Localized;
  /** 发布者 handle；`system` 表示站长/助手维护的更新日志 */
  author: string;
  createdAt: string;
}

export interface Work {
  id: string;
  /** 发布者账号的 handle（对应 `SiteContent.accounts[].handle`） */
  author: string;
  icon: IconName;
  title: Localized;
  summary: Localized;
  tags: Localized[];
  /** 站内预览目录（例如 `previews/my-game/`，对应 public/previews/my-game/） */
  preview?: string;
}

export interface Discussion {
  id: string;
  /** 发起者账号的 handle（对应 `SiteContent.accounts[].handle`） */
  author: string;
  votes: number;
  title: Localized;
  summary: Localized;
  tags: Localized[];
  replies: number;
  time: Localized;
  repliesList: DiscussionReply[];
}

export interface DiscussionReply {
  id: string;
  /** 回复者的账号 handle */
  author: string;
  body: string;
  createdAt: string;
}

export interface AccountLink {
  label: string;
  href?: string;
}

/** 一个账号的公开资料；`handle` 是主页地址 `#/u/:handle` 的唯一标识。 */
export interface Account {
  handle: string;
  name: string;
  avatar: string;
  /** 权限组 */
  accessRole: UserRole;
  /** 封禁原因（仅封禁状态返回） */
  banReason?: string;
  role: Localized;
  bio: Localized;
  links: AccountLink[];
}

export interface SiteMeta {
  name: string;
}

export interface SiteContent {
  site: SiteMeta;
  accounts: Account[];
  works: Work[];
  discussions: Discussion[];
  announcements: Announcement[];
}

/** Cloudflare Worker `GET /api/site` 的响应体。 */
export interface SiteResponse {
  content: SiteContent;
}

/** Cloudflare Worker `GET /api/health` 的响应体。 */
export interface HealthResponse {
  ok: true;
}

/** Cloudflare Worker `GET /api/me` 的响应体；未登录时 `account` 为 null。 */
export interface MeResponse {
  account: Account | null;
}

export interface RegisterInput {
  email: string;
  password: string;
  handle: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateWorkInput {
  icon: IconName;
  title: string;
  titleEn?: string;
  summary: string;
  summaryEn?: string;
  tags: string[];
  preview: string;
}

export interface CreateDiscussionInput {
  title: string;
  titleEn?: string;
  summary: string;
  summaryEn?: string;
  tags: string[];
}

export interface CreateReplyInput {
  body: string;
}

export interface SetRoleInput {
  accessRole: Exclude<UserRole, 'owner'>;
  /** 设为封禁时必填 */
  reason?: string;
}

export interface CheckinState {
  today: string;
  checkedInToday: boolean;
  points: number;
  streak: number;
  checkInPoints: number;
}

export interface CheckinResponse {
  checkin: CheckinState;
  earned?: number;
}

/** 积分商店状态：points 为可用积分（已获得减去已消费）。 */
export interface ShopState {
  points: number;
  isOwner: boolean;
  unlocked: SkinId[];
}

export interface ShopResponse {
  shop: ShopState;
}

export interface CreateAnnouncementInput {
  title: string;
  titleEn?: string;
  body: string;
  bodyEn?: string;
}

export interface AccountResponse {
  account: Account;
}

export interface WorkResponse {
  work: Work;
}

export interface DiscussionResponse {
  discussion: Discussion;
}

export interface ReplyResponse {
  reply: DiscussionReply;
}

export type TicketStatus = 'open' | 'processing' | 'resolved' | 'closed';
export type TicketCategory = 'issue' | 'feature' | 'account' | 'other';

export interface TicketSummary {
  id: string;
  /** 提交者账号 handle */
  author: string;
  title: string;
  category: TicketCategory;
  status: TicketStatus;
  replies: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketReply {
  id: string;
  /** 回复者账号 handle */
  author: string;
  body: string;
  createdAt: string;
}

export interface TicketDetail extends TicketSummary {
  body: string;
  repliesList: TicketReply[];
}

export interface CreateTicketInput {
  title: string;
  category: TicketCategory;
  body: string;
}

export interface CreateTicketReplyInput {
  body: string;
}

export interface UpdateTicketStatusInput {
  status: TicketStatus;
}

export interface TicketListResponse {
  tickets: TicketSummary[];
}

export interface TicketDetailResponse {
  ticket: TicketDetail;
}

export interface TicketReplyResponse {
  reply: TicketReply;
}

export interface AnnouncementResponse {
  announcement: Announcement;
}

/** 设置页里的四个偏好，全部持久化在本地。 */
export interface Settings {
  /** 开（默认）= 浅色，关 = 深色 */
  appearance: 'light' | 'dark';
  /** 开（默认）= 中文，关 = English */
  language: Lang;
  /** 站内轻提示开关 */
  notifications: boolean;
  /** 开（默认）= 主页公开，关 = 私密（主页隐藏个人资料） */
  visibility: 'public' | 'private';
  /** 强调色（#rrggbb）；空字符串表示使用主题默认强调色 */
  accent: string;
  /** 主题皮肤 */
  skin: SkinId;
}

export type SettingKey = 'appearance' | 'language' | 'notifications' | 'visibility';
