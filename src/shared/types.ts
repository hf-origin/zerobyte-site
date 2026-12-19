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
  | 'lock';

export interface Work {
  id: string;
  /** 发布者账号的 handle（对应 `SiteContent.accounts[].handle`） */
  author: string;
  icon: IconName;
  title: Localized;
  summary: Localized;
  tags: Localized[];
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
}

export type SettingKey = keyof Settings;
