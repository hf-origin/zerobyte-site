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
export type SkinId = 'default' | 'pixel' | 'paper' | 'aurora' | 'christmas' | 'newyear2027';
/** 任意主题 id：内置主题或用户投稿并审核通过的主题 */
export type ThemeId = string;

export type ThemeIconSet = 'line' | 'pixel' | 'christmas' | 'newyear';
export type ThemePresetBackground = 'plain' | 'dots' | 'grid' | 'aurora';
export type ThemeBackground =
  | { type: 'preset'; value: ThemePresetBackground }
  | {
      type: 'image';
      source: 'url' | 'svg';
      value: string;
      size: 'cover' | 'contain' | 'auto';
      repeat: boolean;
    };
export interface ThemeLogo {
  type: 'url' | 'svg';
  value: string;
}
export type ThemeHeadingFont = 'sans' | 'serif' | 'mono';
export type ThemeBodyFont = 'sans' | 'serif' | 'mono';
export type ThemeCardStyle = 'default' | 'flat' | 'outline' | 'glass';
export type ThemeSubmissionStatus = 'pending' | 'approved' | 'rejected' | 'delisted';

export interface ThemeColors {
  bg: string;
  surface: string;
  sidebarBg: string;
  text: string;
  textSub: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  border: string;
  toggleOff: string;
}

export interface ThemeSpec {
  light: ThemeColors;
  dark: ThemeColors;
  background: ThemeBackground;
  logo?: ThemeLogo;
  headingFont: ThemeHeadingFont;
  bodyFont: ThemeBodyFont;
  cardStyle: ThemeCardStyle;
  iconSet: ThemeIconSet;
  radius: number;
  /** 自定义图标覆盖：图标名 → 内联 SVG（覆盖主题图标集中的同名图标） */
  icons?: Partial<Record<IconName, string>>;
}

export interface ThemeCatalogItem {
  id: string;
  name: Localized;
  description: Localized;
  /** 兑换所需积分；0 表示免费主题 */
  price: number;
  iconSet: ThemeIconSet;
  /** true 表示用户投稿主题 */
  custom: boolean;
  /** 投稿者 handle（仅 custom） */
  author?: string;
  /** 自定义主题的配色与样式规格 */
  spec?: ThemeSpec;
  /** 原价（参加优惠时提供，price 为优惠后价格） */
  originalPrice?: number;
  /** 优惠折扣百分比（1–100） */
  discountPercent?: number;
  /** 生效的优惠 id */
  promotionId?: string;
  /** 生效的优惠理由 */
  promotionReason?: string;
  /** 生效的优惠截止时间（ISO）；无截止时间时不返回 */
  promotionEndsAt?: string;
  /** 仅能通过活动奖励获得，不能免费使用或积分兑换 */
  rewardOnly?: boolean;
  /** 用户投稿主题通过审核上线的时间（ISO） */
  publishedAt?: string;
}

export type PromotionScope = 'all' | 'selected';

export interface ShopPromotion {
  id: string;
  scope: PromotionScope;
  themeIds: string[];
  discountPercent: number;
  reason: string;
  createdBy: string;
  createdAt: string;
  /** 优惠自动结束时间（ISO）；null 表示不自动结束，需手动取消 */
  endsAt: string | null;
}

export interface CreatePromotionInput {
  scope: PromotionScope;
  themeIds: string[];
  discountPercent: number;
  reason: string;
  /** 可选：优惠结束时间（ISO）；不填表示长期有效直至手动取消 */
  endsAt?: string;
}

export interface PromotionListResponse {
  promotions: ShopPromotion[];
}

export interface PromotionResponse {
  promotion: ShopPromotion;
}

export interface ThemeSubmission {
  id: string;
  author: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  price: number;
  spec: ThemeSpec;
  status: ThemeSubmissionStatus;
  reviewNote: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface CreateThemeSubmissionInput {
  /** 主题包 JSON 文本 */
  format: string;
}

export interface ReviewThemeSubmissionInput {
  status: 'approved' | 'rejected';
  note?: string;
}

export interface ThemeCatalogResponse {
  themes: ThemeCatalogItem[];
}

export interface ThemeSubmissionResponse {
  submission: ThemeSubmission;
}

export interface ThemeSubmissionListResponse {
  submissions: ThemeSubmission[];
}

export type AnnouncementKind = 'update' | 'role' | 'custom';

export interface Announcement {
  id: string;
  kind: AnnouncementKind;
  title: Localized;
  body: Localized;
  /** 发布者 handle；`system` 表示站长/助手维护的更新日志 */
  author: string;
  createdAt: string;
  /** 公告编号（按发布时间升序，从 1 开始） */
  number?: number;
  /** 置顶公告优先显示（最多 3 条自定义公告） */
  pinned?: boolean;
  /** 可选跳转链接（http/https 或站内 #/ 路径） */
  link?: AnnouncementLink;
}

export interface AnnouncementLink {
  url: string;
  /** 链接按钮文字；缺省显示“查看详情” */
  label?: Localized;
}

export interface NewyearWish {
  author: string;
  name: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewyearState {
  wishes: NewyearWish[];
  total: number;
  myWish: NewyearWish | null;
  now: string;
}

export interface NewyearResponse {
  state: NewyearState;
}

export type HomeNotificationKind =
  | 'announcement'
  | 'checkin'
  | 'theme'
  | 'ticket'
  | 'points'
  | 'discussion';

export interface HomeNotification {
  id: string;
  kind: HomeNotificationKind;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  /** 关联对象 id（公告/主题/工单/积分流水/讨论） */
  ref?: string;
}

export type WorkReviewStatus = 'approved' | 'pending' | 'rejected';

/** 自动扫描到的作品接口使用位置。 */
export interface WorkBridgeUsage {
  file: string;
  line: number;
  kind: string;
  excerpt: string;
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
  /** 作品审核状态：使用作品接口的作品需先审核；缺省视为已发布 */
  reviewStatus?: WorkReviewStatus;
  /** 是否使用了站点作品接口 */
  usesBridge?: boolean;
  /** 提交者填写的接口使用情况与用处 */
  bridgePurpose?: string;
  /** 程序扫描出的接口使用位置 */
  bridgeUsage?: WorkBridgeUsage[];
  /** 审核备注（驳回原因等） */
  reviewNote?: string;
}

/** 作品接口同步给作品的账号信息（仅公开字段）。 */
export interface WorkBridgeAccount {
  /** 站点账号 id（user id） */
  id: string;
  handle: string;
  name: string;
  role: UserRole;
  isOwner: boolean;
}

/** 作品接口同步给作品的状态。 */
export interface WorkBridgeState {
  loggedIn: boolean;
  account: WorkBridgeAccount | null;
  points: number | null;
}

export interface ChangeWorkPointsInput {
  delta: number;
  reason: string;
}

export interface ChangeWorkPointsResponse {
  delta: number;
  state: WorkBridgeState;
}

export interface ReviewWorkInput {
  status: 'approved' | 'rejected';
  note?: string;
}

export interface WorkListResponse {
  works: Work[];
}

/** 云存档：data 为 null 且 updatedAt 为 null 表示尚无存档。 */
export interface WorkSave {
  data: unknown;
  updatedAt: string | null;
}

export interface WorkSaveResponse {
  save: WorkSave;
}

export interface WorkLeaderboardEntry {
  rank: number;
  accountId: string;
  handle: string;
  name: string;
  score: number;
  updatedAt: string;
}

export interface WorkLeaderboard {
  entries: WorkLeaderboardEntry[];
  /** 当前账号的排行；未上榜或未登录为 null */
  me: WorkLeaderboardEntry | null;
}

export interface WorkLeaderboardResponse {
  leaderboard: WorkLeaderboard;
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
  /** 账号 id（静态内容中的账号可能没有） */
  id?: string;
  handle: string;
  name: string;
  avatar: string;
  /** 权限组 */
  accessRole: UserRole;
  /** 封禁原因（仅封禁状态返回） */
  banReason?: string;
  /** 封禁自动结束时间（ISO，仅封禁状态返回） */
  banExpiresAt?: string;
  role: Localized;
  bio: Localized;
  links: AccountLink[];
  /** 已购买的积分商店个人主页徽章 id */
  badges?: string[];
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
  /** 邮箱注册时使用；邀请码注册可不填 */
  email?: string;
  /** 邀请码注册时使用；邮箱注册不填 */
  inviteCode?: string;
  password: string;
  handle: string;
  name: string;
}

export interface LoginInput {
  /** 邮箱或邀请码 */
  identifier: string;
  password: string;
  /** 快速登录：会话级 Cookie + 短时服务端会话，不保留长期登录态 */
  quick?: boolean;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface InviteCode {
  id: string;
  code: string;
  createdBy: string;
  note: string;
  createdAt: string;
  usedAt?: string;
  usedBy?: string;
}

export interface CreateInviteCodeInput {
  note?: string;
}

export interface InviteCodeListResponse {
  inviteCodes: InviteCode[];
}

export interface InviteCodeResponse {
  inviteCode: InviteCode;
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

export interface UpdateWorkInput {
  icon: IconName;
  title: string;
  titleEn?: string;
  summary: string;
  summaryEn?: string;
  tags: string[];
  /** 手动预览目录；上传型作品会忽略该字段 */
  preview?: string;
  /** 使用作品接口的作品可更新用途说明 */
  bridgePurpose?: string;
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
  /** 可选：封禁结束时间（ISO）；不填表示永久封禁直到手动解除 */
  banExpiresAt?: string;
}

export type CheckinDayStatus = 'checked' | 'makeup' | 'missed' | 'today' | 'future';

export interface CheckinDay {
  date: string;
  day: number;
  status: CheckinDayStatus;
  points: number;
  bonusPoints: number;
}

export interface CheckinState {
  today: string;
  checkedInToday: boolean;
  points: number;
  streak: number;
  checkInPoints: number;
  longestStreak: number;
  nextMilestoneDay: number;
  nextMilestoneReward: number;
  month: string;
  days: CheckinDay[];
}

export interface CheckinResponse {
  checkin: CheckinState;
  earned?: number;
  basePoints?: number;
  bonusPoints?: number;
}

export type PointLedgerType =
  | 'checkin'
  | 'theme_earning'
  | 'theme_purchase'
  | 'work_points'
  | 'admin_adjustment'
  | 'activity_reward'
  | 'point_shop_purchase';

export interface PointLedgerEntry {
  id: string;
  type: PointLedgerType;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface PointLedgerResponse {
  available: number;
  entries: PointLedgerEntry[];
}

export interface PointAdjustment {
  id: string;
  handle: string;
  delta: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface AdjustPointsInput {
  handle: string;
  delta: number;
  reason: string;
}

export interface AdjustPointsResponse {
  adjustment: PointAdjustment;
  available: number;
}

export interface PointAdjustmentListResponse {
  adjustments: PointAdjustment[];
}

export type HuntRewardType = 'points' | 'theme';
export type HuntTargetType = 'svg' | 'text';

export interface HuntTarget {
  id: string;
  contentType: HuntTargetType;
  content: string;
  /** `random` 或页面 key（如 `home`、`works`） */
  placement: string;
}

export interface Hunt {
  id: string;
  title: string;
  description: string;
  active: boolean;
  rewardType: HuntRewardType;
  rewardPoints: number;
  rewardThemeId?: string;
  createdBy: string;
  createdAt: string;
  endsAt?: string;
  targets: HuntTarget[];
  foundTargetIds: string[];
  /** 当前用户已购买提示的目标 id（仅登录用户） */
  hintedTargetIds?: string[];
  completed: boolean;
  completedAt?: string;
  /** 仅管理端返回：完成人数 */
  completionCount?: number;
}

export interface HuntListResponse {
  hunts: Hunt[];
}

export interface CreateHuntTargetInput {
  contentType: HuntTargetType;
  content: string;
  placement: string;
}

export interface CreateHuntInput {
  title: string;
  description: string;
  rewardType: HuntRewardType;
  rewardPoints?: number;
  rewardThemeId?: string;
  endsAt?: string;
  targets: CreateHuntTargetInput[];
}

export interface HuntActiveInput {
  active: boolean;
}

export interface HuntFindResponse {
  hunt: Hunt;
  newlyCompleted: boolean;
}

/** 积分商店权益状态。 */
export interface PointShopState {
  /** 未使用的补签卡数量 */
  makeupCards: number;
  /** 已购买的主页徽章 id */
  badges: string[];
  /** 已购买提示的目标 id */
  hintedTargetIds: string[];
  /** 已加急的本人工单 id */
  urgentTicketIds: string[];
  /** 最近 7 天内可补签的缺失日期（YYYY-MM-DD） */
  missedDates: string[];
}

/** 积分商店状态：points 为可用积分（已获得减去已消费）。 */
export interface ShopState {
  points: number;
  isOwner: boolean;
  unlocked: ThemeId[];
}

export interface ShopResponse {
  shop: ShopState;
}

export interface PointShopResponse {
  pointShop: PointShopState;
}

export interface PointShopPurchaseResponse {
  pointShop: PointShopState;
  points: number;
}

export interface PointShopUseResponse extends PointShopPurchaseResponse {
  checkin: CheckinState;
}

export interface HuntHintResponse extends PointShopPurchaseResponse {
  hunt: Hunt;
}

export interface TicketUrgentResponse extends PointShopPurchaseResponse {
  ticket: TicketDetail;
}

export interface BuyPointShopItemInput {
  itemKey: string;
  badgeId?: string;
}

export interface CreateAnnouncementInput {
  title: string;
  titleEn?: string;
  body: string;
  bodyEn?: string;
  pinned?: boolean;
  /** 可选跳转链接：http(s):// 或 #/ 开头 */
  linkUrl?: string;
  linkLabel?: string;
  linkLabelEn?: string;
}

export interface AnnouncementPinInput {
  pinned: boolean;
}

export interface AnnouncementReadsResponse {
  readIds: string[];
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
  /** 是否已加急 */
  urgent?: boolean;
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
  skin: ThemeId;
}

export type SettingKey = 'appearance' | 'language' | 'notifications' | 'visibility';
