import type { Settings } from '../data/settings';
import type { Translate } from '../i18n';
import type {
  Account,
  CheckinState,
  HomeNotification,
  NewyearState,
  Hunt,
  InviteCode,
  Lang,
  PointAdjustment,
  PointLedgerResponse,
  PointShopState,
  ShopState,
  ShopPromotion,
  SiteContent,
  ThemeCatalogItem,
  ThemeSubmission,
  TicketDetail,
  TicketSummary,
  Work,
} from '../shared/types';

export type AdminTab =
  | 'content'
  | 'review'
  | 'points'
  | 'hunts'
  | 'operations'
  | 'permissions';

export interface ViewContext {
  content: SiteContent;
  /** 当前登录账号；静态模式 / 未登录时为 null。 */
  currentAccount: Account | null;
  /** 当前账号的签到状态；未登录或签到服务不可用时为 null。 */
  checkin: CheckinState | null;
  /** 当前账号的商店状态；未登录或商店服务不可用时为 null。 */
  shop: ShopState | null;
  /** 工单列表；未加载或服务不可用时为 null。 */
  tickets: TicketSummary[] | null;
  ticketsError: boolean;
  /** 当前查看的工单详情；未加载或不可用时为 null。 */
  ticket: TicketDetail | null;
  ticketError: boolean;
  /** 当前主题目录（内置 + 审核通过的用户投稿主题）。 */
  themes: ThemeCatalogItem[];
  /** 主题投稿列表；未加载或不可用时为 null。 */
  themeSubmissions: ThemeSubmission[] | null;
  themeSubmissionsError: boolean;
  /** 商店优惠列表（管理页使用）；未加载或不可用时为 null。 */
  promotions: ShopPromotion[] | null;
  promotionsError: boolean;
  /** 主题预览页当前主题；未加载或不可用时为 null。 */
  previewTheme: ThemeCatalogItem | null;
  previewError: boolean;
  previewAppearance: 'light' | 'dark';
  /** 当前账号的全部作品（含待审核/已驳回）；未加载或不可用时为 null。 */
  myWorks: Work[] | null;
  myWorksError: boolean;
  /** 管理页作品接口审核列表；未加载或不可用时为 null。 */
  workReviews: Work[] | null;
  workReviewsError: boolean;
  /** 管理页邀请码列表；未加载或不可用时为 null。 */
  inviteCodes: InviteCode[] | null;
  inviteCodesError: boolean;
  /** 当前用户已读公告 id 集合（登录账号来自服务端，访客来自本地） */
  announcementReads: Set<string>;
  /** 首页通知（仅未读项；由应用层按阅读状态计算） */
  notifications: HomeNotification[];
  /** 积分商店权益状态；未登录或服务不可用时为 null。 */
  pointShop: PointShopState | null;
  pointShopError: boolean;
  newyear: NewyearState | null;
  newyearError: boolean;
  /** 管理页当前分类标签 */
  adminTab: AdminTab;
  /** 当前账号积分流水；未加载或不可用时为 null。 */
  pointLedger: PointLedgerResponse | null;
  pointLedgerError: boolean;
  /** 管理页最近积分调整记录；未加载或不可用时为 null。 */
  pointAdjustments: PointAdjustment[] | null;
  pointAdjustmentsError: boolean;
  /** 当前可见的活动（含当前用户进度） */
  hunts: Hunt[] | null;
  huntsError: boolean;
  /** 管理端全部活动 */
  adminHunts: Hunt[] | null;
  adminHuntsError: boolean;
  settings: Settings;
  lang: Lang;
  t: Translate;
}

export interface ViewResult {
  /** 为空时页面标题只显示站点名（首页）。 */
  title: string;
  /** 不含外层 `<section class="page">` 的页面 HTML。 */
  html: string;
}
