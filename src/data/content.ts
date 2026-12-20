import type { SiteContent } from '../shared/types';
import { siteUpdates } from './updates';

/**
 * 全站内容源。
 * 纯静态模式下直接由前端读取；接入 Worker 后，修改这里再部署即可让 `/api/site` 返回新内容。
 * 添加真实外链时给 `accounts[].links[].href` 填上地址即可变为可点击链接（留空则只显示文字）。
 *
 * 作品与讨论目前没有真实内容，保持空数组；页面会显示真实的空状态。
 * 以后发布内容时在对应数组里追加项即可（结构见 `Work` / `Discussion`）。
 *
 * 账号系统：
 * - 每个账号通过 `handle` 唯一标识，公开主页地址为 `#/u/:handle`。
 * - 作品与讨论的 `author` 填账号的 handle，主页统计会按作者归属计算。
 * - 静态阶段没有登录系统，`#/profile`（我的主页）会显示未登录提示页。
 */
export const siteContent: SiteContent = {
  site: {
    name: 'ZeroByte_0X00',
  },
  accounts: [
    {
      handle: 'zerobyte',
      name: 'ZeroByte_0X00',
      avatar: '0X',
      accessRole: 'owner',
      role: {
        zh: '开发者 / 独立创作者',
        en: 'Developer / Independent creator',
      },
      bio: {
        zh: '把想法写成能跑的东西。这里放作品、写思考，也记录踩过的坑。',
        en: 'Turning ideas into things that run. Works, thoughts, and lessons learned along the way.',
      },
      links: [{ label: 'GitHub' }, { label: 'Email' }, { label: 'RSS' }],
    },
  ],
  works: [],
  discussions: [],
  announcements: siteUpdates,
};
