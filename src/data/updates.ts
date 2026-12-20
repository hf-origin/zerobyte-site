import type { Announcement } from '../shared/types';

/**
 * 站点更新公告（由助手随版本维护）。
 * 这些更新属于「更新」类公告：纯静态模式下直接展示；接入 Worker 后与数据库公告合并展示。
 * 新增条目时把最新的放在前面；`id` 需保持唯一。
 */
export const siteUpdates: Announcement[] = [
  {
    id: 'update-2026-12-20-announcements',
    kind: 'update',
    title: { zh: '公告系统与「封禁」权限组上线', en: 'Announcements and Banned role' },
    body: {
      zh: '新增公告功能：站点更新日志、权限组调整自动公告，以及管理员和站长可发布的自定义公告；新增「封禁」权限组，被封禁的账号无法登录。',
      en: 'Added announcements: site updates, automatic role-change notices, and custom notices from admins and the owner. Added a Banned role that blocks sign-in.',
    },
    author: 'system',
    createdAt: '2026-12-20T03:05:00.000Z',
  },
  {
    id: 'update-2026-12-20-security',
    kind: 'update',
    title: { zh: '站标上线与 HTTPS 登录修复', en: 'New logo and HTTPS sign-in fix' },
    body: {
      zh: '左上角与浏览器标签页换用「惊澜 JING LAN」标志；修复通过 HTTP 访问时登录、注册提示网络错误的问题，现在会自动跳转到 HTTPS。',
      en: 'The Jing Lan logo now appears in the sidebar and browser tab. Fixed sign-in and registration failing over HTTP by redirecting automatically to HTTPS.',
    },
    author: 'system',
    createdAt: '2026-12-20T02:50:00.000Z',
  },
  {
    id: 'update-2026-12-19-site',
    kind: 'update',
    title: { zh: '账号、发布与权限管理上线', en: 'Accounts, publishing and roles' },
    body: {
      zh: '站点接入 D1 数据库：支持邮箱注册登录、发布作品、发起讨论与回复；新增站长、管理员、开发者权限组，以及管理页面和内容删除功能。',
      en: 'The site now uses D1: email accounts, work publishing, discussions and replies; added owner, admin and developer roles, plus the admin page and content deletion.',
    },
    author: 'system',
    createdAt: '2026-12-19T10:00:00.000Z',
  },
];
