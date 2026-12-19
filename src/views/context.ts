import type { Settings } from '../data/settings';
import type { Translate } from '../i18n';
import type { Account, Lang, SiteContent } from '../shared/types';

export interface ViewContext {
  content: SiteContent;
  /** 当前登录账号；静态模式 / 未登录时为 null。 */
  currentAccount: Account | null;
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
