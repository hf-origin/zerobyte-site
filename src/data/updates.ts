import type { Announcement } from '../shared/types';

/**
 * 站点更新公告（由助手随版本维护）。
 * 这些更新属于「更新」类公告：纯静态模式下直接展示；接入 Worker 后与数据库公告合并展示。
 * 新增条目时把最新的放在前面；`id` 需保持唯一。
 */
export const siteUpdates: Announcement[] = [
  {
    id: 'update-2026-12-31-newyear-event',
    kind: 'update',
    title: { zh: '2027 跨年活动上线：倒计时、烟花与许愿墙', en: '2027 New Year event: countdown, fireworks and a wish wall' },
    body: {
      zh: '跨年夜，惊澜上线「2027 跨年活动」：页面包含距离 2027 的实时倒计时、烟花动画和跨年许愿墙。登录后每人可以保存一条新年愿望，并可随时修改；活动持续到 2027-01-10 23:59（北京时间）。活动页还可直达「喜迎2027」主题活动和主题预览。',
      en: 'The 2027 New Year event is live: a live countdown to 2027, fireworks and a New Year wish wall. After signing in, each account can keep one wish and edit it anytime; the event runs until 2027-01-10 23:59 (Beijing time). The page also links to the Hello 2027 activity and theme preview.',
    },
    link: { url: '#/newyear', label: { zh: '进入跨年活动', en: 'Open the New Year event' } },
    author: 'system',
    createdAt: '2026-12-31T14:09:00.000Z',
  },
  {
    id: 'update-2026-12-27-quick-login',
    kind: 'update',
    title: { zh: '新增快速登录：关闭浏览器后登录态失效', en: 'Quick login added: sign-in ends when the browser closes' },
    body: {
      zh: '登录页新增「快速登录」按钮：仍然输入账号和密码，但使用会话级 Cookie 和最长约 12 小时的服务端会话，关闭浏览器后登录态失效，适合公共设备或临时使用。普通「登录」仍保留 30 天登录态。',
      en: 'The login page now has a Quick login button. It still uses your account and password, but issues a browser-session cookie and a server session of up to about 12 hours, so the login ends when the browser closes — useful on shared devices or for temporary sessions. Normal Log in still keeps you signed in for 30 days.',
    },
    author: 'system',
    createdAt: '2026-12-27T12:45:00.000Z',
  },
  {
    id: 'update-2026-12-27-checkin-v2',
    kind: 'update',
    title: { zh: '签到系统升级：连续里程碑、签到日历与补签入口', en: 'Check-in upgrade: streak milestones, calendar and make-up flow' },
    body: {
      zh: '每日签到现在有连续奖励：基础 +5 积分；每连续 7 天额外 +15；每满 30 天按 +15 +30 额外结算。首页签到栏显示当前连续天数、最高连续记录、下一次里程碑进度，并可下拉展开本月签到日历。补签卡使用入口已从商店移到首页签到栏下拉中，补签计入连续天数但不发签到积分；商店继续负责购买补签卡。',
      en: 'Daily check-in now has streak rewards: +5 base points; +15 extra for every 7-day streak; and +15 +30 extra at every 30-day milestone. The home check-in panel shows your current streak, best streak, next milestone progress, and an expandable calendar for the current month. Make-up cards are now used from the home check-in dropdown instead of the shop; make-up days count toward your streak without granting check-in points, while the shop still sells the cards.',
    },
    author: 'system',
    createdAt: '2026-12-27T12:32:00.000Z',
  },
  {
    id: 'update-2026-12-27-point-shop',
    kind: 'update',
    title: { zh: '积分商店上线：补签卡、活动提示、工单加急与主页徽章', en: 'Points shop is live: check-in make-up cards, hunt hints, ticket priority and profile badges' },
    body: {
      zh: '商店页新增「积分商店」，让积分有更多消费途径：补签卡（20 积分，补签最近 7 天内漏签日期）、活动提示卡（10 积分/次，在活动页对未找到的目标显示所在页面）、工单加急（20 积分，管理员列表优先显示）和个人主页徽章（20–60 积分，购买后永久展示在主页）。积分商店消费会写入积分流水并计入积分变更通知。',
      en: 'The shop now has a Points Shop with more ways to spend points: check-in make-up cards (20 points, make up a missed date within the last 7 days), hunt hint cards (10 points per use, reveal an unfound target page in Activities), ticket priority (20 points, urgent tickets appear first for admins) and profile badges (20–60 points, permanently displayed on your profile). Points shop purchases appear in the points ledger and points notifications.',
    },
    author: 'system',
    createdAt: '2026-12-27T12:24:00.000Z',
  },
  {
    id: 'update-2026-12-26-activities-notifications',
    kind: 'update',
    title: {
      zh: '「找一找」改为「活动」，商店优惠并入活动，首页新增通知',
      en: 'Scavenger hunt becomes Activities, shop promotions merge into Activities, and home gets notifications',
    },
    body: {
      zh: '侧边栏和页面中的「找一找」已统一改名为「活动」（#/activities，旧地址 #/hunts 会自动跳转）。商店优惠公告已并入活动页，管理页「活动」标签中可同时管理活动与商店优惠。首页原「公告」面板改为「通知」，只显示未读项：未读公告、签到提醒、新主题上线、工单推进、积分变更，以及自己发起的讨论收到的新回复；点击通知或阅读对应页面会清除已读。',
      en: 'The Scavenger Hunt entry and page are now called Activities (#/activities; the old #/hunts address redirects automatically). Shop promotion announcements are merged into the Activities page, and the admin Activities tab manages both activities and shop promotions. The home announcement panel is now Notifications and shows only unread items: unread announcements, check-in reminders, new themes, ticket updates, points changes and new replies to discussions you started. Clicking a notification or visiting the relevant page clears the unread state.',
    },
    author: 'system',
    createdAt: '2026-12-26T09:36:00.000Z',
  },
  {
    id: 'update-2026-12-26-hunts-exclude-work-pages',
    kind: 'update',
    title: { zh: '找一找不再出现在具体作品页面', en: 'Scavenger hunt targets no longer appear on specific work pages' },
    body: {
      zh: '找一找随机页面池已移除具体作品的详情页和游玩页，指定页面也不再允许填写具体作品链接（如 #/works/<id>）；作品列表页 #/works 仍可出现。同时随机版本已升级，已存在的随机目标会全部重新随机到新的页面和页面内位置。',
      en: 'The random page pool for scavenger hunts no longer includes specific work detail or play pages, and specified pages can no longer use specific work links (e.g. #/works/<id>); the works list page #/works is still allowed. The random version has also been bumped, so all existing random targets are re-randomized to new pages and in-page positions.',
    },
    author: 'system',
    createdAt: '2026-12-26T09:10:00.000Z',
  },
  {
    id: 'update-2026-12-26-owner-hunt-positions',
    kind: 'update',
    title: { zh: '站长可查看找一找目标的当前位置', en: 'Owner can view current scavenger hunt target positions' },
    body: {
      zh: '管理页「找一找」标签中，站长现在可以看到每个目标当前所在的页面位置：指定页面目标直接显示 #/ 站内链接；随机页面目标按站长账号计算所在页面（标注为站长视角，其他用户的随机页面可能不同）。点击位置链接可直接打开对应页面，查看目标在该页面中的随机位置。',
      en: 'In the admin Scavenger Hunt tab, the owner can now see the current page position of every target: specified-page targets show their #/ internal link; random-page targets are resolved for the owner account (marked as owner view — other users may get different random pages). Click a position link to open that page and see the target at its random position.',
    },
    author: 'system',
    createdAt: '2026-12-26T08:59:00.000Z',
  },
  {
    id: 'update-2026-12-26-theme-custom-icons',
    kind: 'update',
    title: { zh: '主题包支持自定义图标（icons）', en: 'Theme packages can now define custom icons (icons)' },
    body: {
      zh: '主题包新增可选 icons 字段：按图标名提供内联 SVG，即可覆盖 16 个内置图标中的任意个（home、folder、comments、card、gear、arrow、back、code、star、palette、globe、bell、lock、shield、store、ticket）；未列出的图标继续使用 iconSet 图标集。每个 SVG 最长 12000 字符，需为完整的 <svg>...</svg>，并拒绝脚本、事件属性、外链和危险内容。覆盖按图标名全站生效，包括侧边栏、空状态、个人主页统计和作品图标选项。具体格式见 [主题编写文档](#/docs/theme-authoring)。',
      en: 'Theme packages now support an optional icons field: provide inline SVGs keyed by icon name to override any of the 16 built-in icons (home, folder, comments, card, gear, arrow, back, code, star, palette, globe, bell, lock, shield, store, ticket); icons not listed keep using the iconSet. Each SVG is limited to 12000 characters, must be a complete <svg>...</svg>, and scripts, event attributes, external links and dangerous content are rejected. Overrides apply site-wide by icon name, including the sidebar, empty states, profile stats and work icon options. See the [theme authoring docs](#/docs/theme-authoring) for details.',
    },
    author: 'system',
    createdAt: '2026-12-26T06:09:00.000Z',
  },
  {
    id: 'update-2026-12-26-hunts-newyear2027',
    kind: 'update',
    title: { zh: '新增「找一找」活动，喜迎2027主题改为活动奖励', en: 'Scavenger Hunt and Hello 2027 as an activity reward' },
    body: {
      zh: '侧边栏新增「找一找」入口（#/hunts）。管理员和站长可在管理页「找一找」标签创建活动：设置若干文字或 SVG 目标，并选择随机页面（从全站可访问页面中随机选择，目标出现在页面随机位置）或直接填写 #/ 站内链接指定页面；登录用户在页面上点击收集全部目标后，自动获得积分或主题奖励。喜迎2027 主题现在不能免费使用或用积分兑换，只能通过「找一找」活动解锁；完成对应活动后即可在商店或设置中应用。详情可查看 [找一找页面](#/hunts) 和 [喜迎2027主题预览](#/themes/preview/newyear2027)。',
      en: 'A new Scavenger Hunt entry is available in the sidebar (#/hunts). Admins and the owner can create activities in the admin Scavenger Hunt tab: choose text or SVG targets and place them on random accessible pages at random positions, or on specified pages via #/ internal links; signed-in users click markers to collect every target and automatically receive points or a theme reward. Hello 2027 can no longer be used for free or redeemed with points — it is unlocked only by completing its Scavenger Hunt activity, then can be applied in the shop or settings. See the [Scavenger Hunt page](#/hunts) and the [Hello 2027 preview](#/themes/preview/newyear2027).',
    },
    author: 'system',
    createdAt: '2026-12-26T05:49:00.000Z',
  },
  {
    id: 'update-2026-12-26-password-points-admin-tools',
    kind: 'update',
    title: { zh: '账号安全、积分流水与后台工具更新', en: 'Account security, points history and admin tools' },
    body: {
      zh: '本次更新：1、设置页可修改密码，修改后其他设备会被退出；登录失败增加限流（账号多次失败会临时锁定）。2、新增积分流水页（#/points），可查看签到、主题分成、主题兑换、作品接口变更和管理员调整记录；首页签到面板可进入。3、管理页新增「积分管理」标签，可按用户名增加或扣减积分，所有调整都会留痕；同时公告支持编辑和删除，各管理列表增加搜索与分页。4、公告正文可用 [显示文字](#/站内路径) 插入站内链接，例如 [积分流水](#/points)。',
      en: 'This update: 1. Password change is available in Settings; other devices are signed out after changing it. Login failures are now rate-limited. 2. A new points history page (#/points) shows check-ins, theme earnings, theme purchases, works API changes and admin adjustments; it is linked from the home check-in panel. 3. The admin page has a new Points tab for adding or deducting points by handle, with every adjustment logged; announcements can now be edited and deleted, and admin lists have search and pagination. 4. In-site links can be inserted in announcement bodies with [label](#/path), e.g. [Points history](#/points).',
    },
    author: 'system',
    createdAt: '2026-12-26T05:15:00.000Z',
  },
  {
    id: 'update-2026-12-26-admin-tabs',
    kind: 'update',
    title: { zh: '管理页改为分类标签页', en: 'Admin page is now organized into tabs' },
    body: {
      zh: '管理页不再把所有区块堆成一条长页面，改为固定在顶部的分类标签：内容管理（作品、讨论）、审核中心（作品接口审核、主题投稿审核，显示待审数量）、运营管理（商店优惠、邀请码、公告发布与管理）、权限组（仅站长可见）。切换标签只显示当前分类，执行操作后仍停留在当前标签。',
      en: 'The admin page is no longer one long stack of sections. It now uses sticky category tabs: Content (works, discussions), Reviews (works API reviews and theme submissions, with pending counts), Operations (shop promotions, invite codes, announcements), and Roles (owner only). Only the selected category is shown, and actions keep you on the same tab.',
    },
    author: 'system',
    createdAt: '2026-12-26T05:10:00.000Z',
  },
  {
    id: 'update-2026-12-26-announcement-board-read-links',
    kind: 'update',
    title: { zh: '新增公告板块：编号、已读状态与正文站内链接', en: 'Announcement board: numbers, read state and inline site links' },
    body: {
      zh: '侧边栏新增「公告」板块（#/announcements），集中展示全部公告；首页公告区只显示未读公告，可点击「查看全部公告」进入板块。公告按发布时间编号（公告 #N），打开详情即标记已读：登录账号的已读状态跨设备保存，访客保存在本地。公告正文可用 [显示文字](#/站内路径) 在任意位置插入站内链接，例如 [查看全部公告](#/announcements) 或 [查看作品](#/works)；仍然不支持 Markdown/HTML。',
      en: 'A new Announcement board is available in the sidebar (#/announcements) with all announcements in one place. The home page now shows only unread announcements, with a link to view all. Announcements are numbered (#N); opening the detail page marks it as read — read state is stored server-side for signed-in accounts and locally for guests. In-site links can now be inserted anywhere in the body with [label](#/path), e.g. [View all announcements](#/announcements) or [Works](#/works); Markdown/HTML is still not supported.',
    },
    author: 'system',
    createdAt: '2026-12-26T04:50:00.000Z',
  },
  {
    id: 'update-2026-12-24-promotion-ban-expiry',
    kind: 'update',
    title: { zh: '主题优惠与封禁支持定时结束', en: 'Promotions and bans can now expire automatically' },
    body: {
      zh: '管理页「商店优惠」现在可以设置结束时间（可选）：到设定时间后优惠自动结束、不再生效，管理页会显示结束时间或“已结束”，商店显示优惠截止时间；留空则保持手动取消。站长设置封禁时可以填写封禁结束时间（可选）：到期后自动恢复为封禁前的权限组并清除封禁原因/时间；不填则为永久封禁。时间由服务端按当前时间判断，无需额外定时任务。',
      en: 'Shop promotions can now have an optional end time: when it arrives, the promotion stops applying automatically, the admin page shows the end time or "Ended", and the shop shows the offer deadline; leave it empty to keep manual cancellation. When banning an account, the owner can set an optional ban end time: on expiry the account is restored to its previous role and ban reason/time are cleared; leave it empty for a permanent ban. Times are evaluated server-side on each request, so no extra cron job is needed.',
    },
    author: 'system',
    createdAt: '2026-12-24T14:30:00.000Z',
  },
  {
    id: 'update-2026-12-24-announcement-pin-detail-links',
    kind: 'update',
    title: { zh: '公告支持置顶、独立详情页与跳转链接', en: 'Announcements now support pinning, detail pages and link buttons' },
    body: {
      zh: '公告新增：置顶（最多 3 条自定义公告，管理页可置顶/取消置顶）、独立详情页（#/announcements/<id>）、长公告首页摘要与“查看全文”，以及可选跳转链接按钮。公告正文保持纯文本显示（保留换行，不支持 Markdown/HTML）；跳转链接仅接受 http://、https:// 或站内 #/ 路径，点击外部链接会在新窗口打开。',
      en: 'Announcements now support pinning (up to 3 custom announcements, with pin/unpin controls in Admin), standalone detail pages (#/announcements/<id>), excerpts with a "Read more" link for long announcements, and an optional link button. Announcement bodies remain plain text with line breaks (no Markdown/HTML); links accept only http://, https:// or in-site #/ paths, and external links open in a new tab.',
    },
    author: 'system',
    createdAt: '2026-12-24T14:10:00.000Z',
  },
  {
    id: 'update-2026-12-24-work-new-window-play',
    kind: 'update',
    title: { zh: '「新窗口游玩」现已支持作品接口', en: '"Play in new tab" now supports the works API' },
    body: {
      zh: '作品详情页的「新窗口游玩」现在打开站点内的全屏游玩页面（#/works/<id>/play），仍由站点页面作为父页面提供作品接口桥接，因此在新窗口中也可以正常同步账号、积分、云存档、排行榜和 openLogin。直接打开预览资源域名（sites.jl0.cc.cd/...）仍然没有桥接，这是为避免任意作品站点直接接触站点登录态的安全设计。',
      en: 'The "Play in new tab" button on work detail pages now opens an in-site fullscreen play page (#/works/<id>/play). The site page remains the parent bridge host, so account, points, cloud saves, leaderboard and openLogin all work in the new tab. Opening the raw preview asset domain directly (sites.jl0.cc.cd/...) still has no bridge, by design, to keep untrusted works away from the site session.',
    },
    author: 'system',
    createdAt: '2026-12-24T13:50:00.000Z',
  },
  {
    id: 'update-2026-12-24-lingxiang-account-cloud-save',
    kind: 'update',
    title: { zh: '《铃响之前》接入站点账号与云存档', en: 'Lingxiang Before the Bell now uses site accounts and cloud saves' },
    body: {
      zh: '《铃响之前》已接入作品桥接：在 jl0 作品详情页 iframe 中可直接使用当前站点账号，并读取/保存云存档（战绩、英雄熟练度、成就、每日挑战、最近队友、出装预设）。未登录时继续使用本地存档，登录后自动合并。手动预览目录不开放作品接口；请更新作品上传并通过接口用途审核后在作品详情页预览使用。',
      en: 'Lingxiang Before the Bell now uses the works bridge: inside the jl0 work detail iframe it uses the signed-in site account and reads/saves cloud progress (match history, hero mastery, achievements, daily challenges, recent teammates and builds). Local progress remains available when signed out and merges after sign-in. Manual preview directories do not expose the works API; update and approve the uploaded work before using it in the work detail preview.',
    },
    author: 'system',
    createdAt: '2026-12-24T13:55:00.000Z',
  },
  {
    id: 'update-2026-12-24-work-save-owner-authored',
    kind: 'update',
    title: { zh: '云存档与排行榜改为仅限站长作品开放，作品内所有登录用户可用', en: 'Cloud saves and leaderboards are now open to owner-authored works, usable by all signed-in users' },
    body: {
      zh: '权限调整：云存档和排行榜不再按调用账号限制，而是只对站长作为作者（作者权限组为 owner）的作品开放。在站长作品内，所有登录用户都可以保存/读取自己的云存档并提交排行榜分数；排行榜 GET 公开可读，云存档读写和提交分数需要登录。非站长作者的作品调用相关接口返回 403。作品仍需已通过审核且使用作品接口；account.id 与 openLogin 对所有作品接口开放。文档已同步更新：/docs/works-bridge-api.md。',
      en: 'Permission update: cloud saves and leaderboards are no longer restricted by the caller account. They are now open only for works authored by the owner (work author role = owner). Inside owner-authored works, every signed-in user can read/write their own cloud save and submit leaderboard scores; leaderboard GET is public, while saves and score submission require sign-in. Non-owner-authored works get 403 from these endpoints. Works still need to pass review and use the works API. account.id and openLogin remain available to all works using the API. Docs updated: /docs/works-bridge-api.md.',
    },
    author: 'system',
    createdAt: '2026-12-24T13:40:00.000Z',
  },
  {
    id: 'update-2026-12-24-theme-authoring-docs',
    kind: 'update',
    title: { zh: '主题编写技术文档上线，技术文档支持 AI Agent 直读', en: 'Theme authoring guide and agent-readable technical docs are live' },
    body: {
      zh: '新增《主题编写技术文档》与 JSON Schema；所有技术文档现在都提供纯 Markdown / JSON 原文，AI Agent 可直接 HTTP GET 读取，无需 JavaScript：主题文档 https://jl0.cc.cd/docs/theme-authoring.md（Schema：/docs/theme-authoring.schema.json），作品接口文档 https://jl0.cc.cd/docs/works-bridge-api.md，全部文档清单 /docs/index.json，站点索引 /llms.txt。站点内也有阅读页：/docs/theme-authoring 与 /docs。',
      en: 'A new Theme Authoring guide and JSON Schema are available. All technical docs now have raw Markdown / JSON URLs that AI agents can HTTP GET directly without JavaScript: theme guide https://jl0.cc.cd/docs/theme-authoring.md (schema: /docs/theme-authoring.schema.json), works API guide https://jl0.cc.cd/docs/works-bridge-api.md, full document manifest /docs/index.json, and site index /llms.txt. Human-readable pages: /docs/theme-authoring and /docs.',
    },
    author: 'system',
    createdAt: '2026-12-24T13:30:00.000Z',
  },
  {
    id: 'update-2026-12-24-work-save-leaderboard',
    kind: 'update',
    title: { zh: '云存档、排行榜与 openLogin 作品接口上线', en: 'Cloud saves, leaderboards and openLogin are live' },
    body: {
      zh: '作品接口新增：account.id；可选 workId 的 getSave / setSave / onSaveChange（云存档）；可选 openLogin（未登录时跳转站点登录，登录后自动回到作品）；可选排行榜 getLeaderboard / submitScore。云存档与排行榜目前仅对站长作为作者的作品开放，站长作品内所有登录用户可用（详见最新权限调整公告）；account.id 与 openLogin 对所有作品接口开放。使用接口的作品仍需填写用途并通过审核。文档已更新：站点 #/docs/works-bridge 与 https://jl0.cc.cd/docs/works-bridge-api.md。',
      en: 'New works APIs: account.id; getSave / setSave / onSaveChange cloud saves with optional workId; optional openLogin (redirects to site login and returns to the work); optional leaderboard getLeaderboard / submitScore. Cloud saves and leaderboards are currently limited to works authored by the owner, usable by all signed-in users inside those works (see the latest permission update). account.id and openLogin are available to all works using the API. Works using the API still require a purpose statement and review. Docs updated at #/docs/works-bridge and https://jl0.cc.cd/docs/works-bridge-api.md.',
    },
    author: 'system',
    createdAt: '2026-12-24T13:10:00.000Z',
  },
  {
    id: 'update-2026-12-24-register-email-and-invite',
    kind: 'update',
    title: { zh: '注册同时支持邮箱与邀请码', en: 'Sign-up supports both email and invite codes' },
    body: {
      zh: '注册页现在提供两种方式：① 邮箱注册（邮箱、用户名、显示名称、密码，不需要邀请码）；② 邀请码注册（邀请码、用户名、显示名称、密码，不需要邮箱）。登录框输入邮箱或邀请码均可。已有邮箱账号和已创建的邀请码继续有效。',
      en: 'The sign-up page now offers two methods: (1) email sign-up (email, handle, display name and password, no invite code needed); (2) invite-code sign-up (invite code, handle, display name and password, no email needed). Log in with either your email or invite code. Existing email accounts and invite codes keep working.',
    },
    author: 'system',
    createdAt: '2026-12-24T12:55:00.000Z',
  },
  {
    id: 'update-2026-12-24-invite-codes',
    kind: 'update',
    title: { zh: '邀请码注册与登录上线', en: 'Invite-code signup and login are live' },
    body: {
      zh: '站长和管理员可在管理页「邀请码」生成唯一邀请码；每个邀请码只能注册一个新账号。用户注册时填写邀请码、用户名、显示名称和密码，无需邮箱；注册后使用「邀请码 + 密码」登录。已有的邮箱账号仍可使用邮箱 + 密码登录。',
      en: 'The owner and admins can generate unique invite codes in Admin → Invite codes; each code registers one new account. Sign-up now asks for an invite code, handle, display name and password — no email needed. After signing up, users log in with their invite code + password. Existing email accounts can still log in with email + password.',
    },
    author: 'system',
    createdAt: '2026-12-24T12:45:00.000Z',
  },
  {
    id: 'update-2026-12-24-work-bridge-review',
    kind: 'update',
    title: { zh: '作品接口与作品审核上线', en: 'Works API and API review are live' },
    body: {
      zh: '上传网站作品可通过 /works-bridge.js（ZerobyteWorks）同步当前站点账号与积分，并在审核通过后变更积分。代码中检测到作品接口使用时，作品不会直接发布：需填写接口使用情况及用处并提交站长/管理员审核；程序会自动扫描代码并列出使用接口的文件、行号和代码片段。作品接口技术文档：站点 #/docs/works-bridge，纯文本 https://jl0.cc.cd/docs/works-bridge-api.md。',
      en: 'Uploaded websites can include /works-bridge.js (ZerobyteWorks) to sync the signed-in site account and points, and change points once approved. Works whose code uses the API are not published directly: a usage and purpose statement is required, and the work is submitted to the owner/admin for review. The site scans the code automatically and lists files, line numbers and snippets that use the API. Documentation: #/docs/works-bridge on the site and https://jl0.cc.cd/docs/works-bridge-api.md as plain text.',
    },
    author: 'system',
    createdAt: '2026-12-24T12:30:00.000Z',
  },
  {
    id: 'update-2026-12-24-christmas-theme',
    kind: 'update',
    title: { zh: '免费圣诞主题「圣诞夜曲」上线', en: 'Free Christmas theme "Christmas Night" is live' },
    body: {
      zh: '新增免费主题「圣诞夜曲」：暖红与松绿配色、雪花 SVG 背景、圣诞主题徽标和圣诞图标集。应用后侧边栏导航图标（首页、作品、讨论、工单、商店、账号、设置、管理）会切换为圣诞风格。主题标志现在只显示在主题卡片和预览页，不再替换网站导航顶部的品牌 logo。免费主题无需登录即可使用。',
      en: 'A new free theme, Christmas Night, brings warm red and pine green colors, a snowflake SVG background, a festive theme emblem and a Christmas icon set. Applying it also switches the sidebar icons (home, works, discussions, tickets, shop, account, settings, admin) to Christmas style. Theme marks now appear on theme cards and the preview page instead of replacing the site logo in the sidebar. Free themes can be used without signing in.',
    },
    author: 'system',
    createdAt: '2026-12-24T12:10:00.000Z',
  },
  {
    id: 'update-2026-12-20-theme-preview-delist-creator',
    kind: 'update',
    title: { zh: '主题可预览、可下架，主题包支持更多创作', en: 'Theme previews, delisting and richer theme packs' },
    body: {
      zh: '主题投稿审核卡片和商店都新增「预览主题」：预览页会临时把主题套用到整站，可切换浅色/深色，不会修改你的设置。已上架主题可由主题所有者在投稿页下架，管理员/站长可下架任意用户投稿主题。主题包新增 SVG/URL 背景与标志、bodyFont、cardStyle（default / flat / outline / glass）等选项，模板已更新。',
      en: 'Theme review cards and the shop now have Preview theme: the preview applies the theme to the whole site and toggles light/dark without changing your settings. Listed themes can be delisted by their owners from the submissions page, while the owner and admins can delist any submitted theme. Theme packs now support SVG/URL backgrounds and logos, bodyFont, cardStyle (default / flat / outline / glass) and more; the template has been updated.',
    },
    author: 'system',
    createdAt: '2026-12-20T12:40:00.000Z',
  },
  {
    id: 'update-2026-12-20-shop-promotions',
    kind: 'update',
    title: { zh: '商店优惠上线', en: 'Shop promotions are live' },
    body: {
      zh: '站长和管理员可在管理页「商店优惠」推出全部主题或指定主题的折扣，填写优惠比例和理由；商店会显示优惠价、原价和优惠理由，购买按优惠价结算，投稿分成也按实际支付价格计算。',
      en: 'The owner and admins can launch discounts on all themes or selected themes from Shop promotions on the admin page, with a percentage and a reason. The shop shows the sale price, original price and reason; purchases are settled at the discounted price and creator earnings use the amount actually paid.',
    },
    author: 'system',
    createdAt: '2026-12-20T12:10:00.000Z',
  },
  {
    id: 'update-2026-12-20-work-edit',
    kind: 'update',
    title: { zh: '开发者可更新和删除自己的作品', en: 'Developers can edit and delete their works' },
    body: {
      zh: '作品页新增「我的作品」入口：开发者可以在这里更新自己作品的标题、简介、标签和图标，上传新网站替换预览，也可以删除自己的作品；作品详情页同样提供更新入口。',
      en: 'A new My works entry on the Works page lets developers update the title, summary, tags and icon of their own works, upload a new website to replace the preview, and delete their own works. The work detail page also links to the editor.',
    },
    author: 'system',
    createdAt: '2026-12-20T11:50:00.000Z',
  },
  {
    id: 'update-2026-12-20-work-upload',
    kind: 'update',
    title: { zh: '发布作品支持直接上传网站', en: 'Upload websites when publishing works' },
    body: {
      zh: '发布作品时可以直接上传网站压缩包（.zip）或单文件 .html，无需再把文件提交到仓库；上传后会自动托管站内预览，删除作品时同时清理已上传的文件。',
      en: 'When publishing a work you can now upload a website archive (.zip) or a single .html file directly. The site is hosted automatically for the in-site preview and its files are removed when the work is deleted.',
    },
    author: 'system',
    createdAt: '2026-12-20T11:20:00.000Z',
  },
  {
    id: 'update-2026-12-20-theme-market',
    kind: 'update',
    title: { zh: '主题投稿商店、管理页索引与设置整理', en: 'Theme submissions, admin index and settings tidy-up' },
    body: {
      zh: '管理页新增快速索引，作品删除统一集中到管理页；设置页「外观」整合深浅模式、强调色与主题；用户可按 JSON 格式投稿主题，管理员/站长审核通过后上架商店，其他用户购买时投稿者获得售价 70% 的积分分成。',
      en: 'The admin page now has a quick index and work deletion lives only there. Appearance settings group light/dark mode, accent color and themes together. Users can submit themes in a JSON format; once an admin or the owner approves them they appear in the shop, and the submitter earns 70% of the price in points when another user buys one.',
    },
    author: 'system',
    createdAt: '2026-12-20T07:30:00.000Z',
  },
  {
    id: 'update-2026-12-20-tickets',
    kind: 'update',
    title: { zh: '工单系统上线', en: 'Support tickets are live' },
    body: {
      zh: '侧边栏新增「工单」入口：登录用户可以提交工单、查看并回复自己的工单；站长和管理员可以查看全部工单、回复并更新处理状态。',
      en: 'A new Tickets entry in the sidebar lets signed-in users submit tickets and reply to their own tickets. Admins and the owner can view all tickets, reply, and update their status.',
    },
    author: 'system',
    createdAt: '2026-12-20T07:10:00.000Z',
  },
  {
    id: 'update-2026-12-20-themes-shop',
    kind: 'update',
    title: { zh: '主题皮肤与积分商店上线', en: 'Theme skins and points shop' },
    body: {
      zh: '新增默认、像素街机、纸感手账、玻璃极光四套主题，界面配色、背景、卡片和图标会随主题切换；侧边栏新增「商店」。',
      en: 'Added four themes — Default, Pixel Arcade, Paper Notes and Aurora Glass — changing colors, backgrounds, cards and icons. A new Shop is available in the sidebar.',
    },
    author: 'system',
    createdAt: '2026-12-20T06:30:00.000Z',
  },
  {
    id: 'update-2026-12-20-profiles-accent',
    kind: 'update',
    title: { zh: '主页互访与强调色设置', en: 'Profile links and accent colors' },
    body: {
      zh: '现在可以点击作品、讨论或回复中的作者进入对方的主页；设置中新增「强调色」，可选择预设颜色或自定义颜色，浅色和深色主题会自动适配。',
      en: 'Click an author in works, discussions or replies to open their profile. Settings now include an accent color option with presets and a custom color picker, adapted for light and dark themes.',
    },
    author: 'system',
    createdAt: '2026-12-20T04:15:00.000Z',
  },
  {
    id: 'update-2026-12-20-work-preview',
    kind: 'update',
    title: { zh: '作品站内预览上线', en: 'In-site work previews' },
    body: {
      zh: '作品不再跳转外链：点击作品卡片进入详情页，直接预览小游戏和工具。发布作品时填写站内预览目录，把作品文件放在仓库 public/previews/<目录名>/ 即可。',
      en: 'Works no longer jump to external links. Open a work to preview games and tools directly in the detail page. When publishing, enter the in-site preview folder; place the work files under public/previews/<name>/ in the repo.',
    },
    author: 'system',
    createdAt: '2026-12-20T03:40:00.000Z',
  },
  {
    id: 'update-2026-12-20-home-checkin',
    kind: 'update',
    title: { zh: '首页改版：每日签到与公告筛选', en: 'Home update: check-in and announcement filters' },
    body: {
      zh: '标语上移至页面上半部分；公告栏移到下半部分左侧并支持按类型筛选；右侧新增每日签到，每次签到 +5 积分（积分暂未开放用途）。另外封禁账号时需要填写原因。',
      en: 'The tagline now occupies the top half of the home page. Announcements moved to the lower-left and can be filtered by type. A daily check-in on the lower-right grants +5 points per day (points have no other use yet). Banning an account now requires a reason.',
    },
    author: 'system',
    createdAt: '2026-12-20T03:30:00.000Z',
  },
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
