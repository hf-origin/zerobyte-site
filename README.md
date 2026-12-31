# ZeroByte_0X00 个人站

用 TypeScript + Vite 从零重写的个人站。生产构建把 JS / CSS 全部内联成一个 `index.html`，可以直接用 `file://` 打开；同时预留了 Cloudflare Worker 后端。

## 快速开始

```bash
npm install
npm run dev        # 本地开发（http://localhost:5173）
npm run build      # 类型检查 + 产出 dist/index.html（单文件）
npm run preview    # 预览构建产物
npm run typecheck  # 仅类型检查
```

`npm run build` 后生成的单文件是 `dist/index.html`，把它复制到需要部署的位置
（例如静态托管或本地演示目录）即可直接用浏览器打开。

## 目录结构

```
index.html                  Vite 入口（含 #app、#toast-root、内嵌 PNG favicon 和入口脚本）
design/logo-original.svg    惊澜 / JING LAN 标志原始 SVG（品牌素材源文件）
public/previews/            站内作品预览文件（每个作品一个子目录，含 index.html）
public/works-bridge.js      作品端 SDK（ZerobyteWorks），通过 postMessage 与站点桥接
public/docs/                技术文档（AI Agent 可直读的 Markdown / JSON，构建后位于 /docs/）
public/llms.txt             站点级 AI Agent 文档索引（https://jl0.cc.cd/llms.txt）
src/
  main.ts                   引入样式并启动应用
  shared/types.ts           前后端共享的数据类型（Account / SiteContent / Work / Discussion …）
  shared/themes.ts          主题目录、主题包格式校验、投稿分成比例
  data/
    content.ts              全站内容源（站点名、账号、作品、讨论）
    updates.ts              更新类公告（由助手随版本维护）
    settings.ts             设置项默认值、校验、切换逻辑、存储键
  i18n/index.ts             中文 / English 文案词典与插值
  lib/html.ts               HTML 转义与本地化文本工具
  assets/
    logo-full.svg           惊澜完整标志（侧边栏左上角）
    logo-mark.svg           独立图形（移动端左上角；favicon 由它生成）
  services/
    storage.ts              localStorage 安全封装（file:// 下自动退回内存）
    api.ts                  SiteApi / SessionApi 接口 + 静态与 HTTP 适配器
  app/
    router.ts               哈希路由解析、导航高亮、页脚标签
    store.ts                设置读写、主题与语言应用到 <html>
    app.ts                  启动、渲染循环、设置开关事件、Toast
  components/
    brand.ts                品牌标志 SVG 的内联导出
    icons.ts                内联 SVG 图标库（symbol + 渲染函数）
    layout.ts               侧边栏 + 主内容骨架
  views/
    context.ts              视图上下文与返回值类型
    home.ts / works.ts / discussions.ts / tickets.ts / themes.ts / profile.ts / settings.ts
    index.ts                路由 → 视图唯一映射 + 404 视图
  styles/
    tokens.css              颜色、阴影、圆角等设计变量（含深色主题）
    base.css / layout.css / views.css
    forms.css / tickets.css / market.css / themes.css  表单与管理页样式、工单样式、管理索引与主题投稿样式、主题皮肤与商店样式
worker/
  src/index.ts              Worker 路由与接口
  src/auth.ts               密码哈希（PBKDF2）与会话 Cookie
  src/repository.ts         D1 查询与 SiteContent 组装
  src/http.ts               JSON / CORS / 错误响应
  migrations/0001_init.sql  用户、会话、作品、讨论、回复表
  wrangler.toml             Worker / D1 / KV / 自定义域配置
```

## 功能说明（纯静态模式）

- **哈希路由**：`#/home`、`#/works`、`#/works/:id`、`#/discussions`、`#/discussions/:id`、`#/u/:handle`（账号公开主页）、`#/profile`（我的主页入口）、`#/settings`，支持浏览器前进 / 后退。
- **账号维度**：内容数据里每个账号由 `handle` 标识（示例账号 `zerobyte`，公开主页为 `#/u/zerobyte`）；作品与讨论通过 `author` 归属账号，主页统计按作者计算。静态模式没有登录系统，`#/profile` 显示「尚未登录」提示页，不展示任何账号资料；接入 `SessionApi` 后登录态会自动显示当前账号主页。
- **作品 / 讨论**：没有真实内容时不展示任何示例条目，页面显示空状态；以后在 `src/data/content.ts` 的 `works` / `discussions` 数组里加入真实内容后，卡片与详情视图自动生效。
- **主页统计**：作品数、讨论数、获赞数按该账号的 `author` 数据实时计算，不使用示例数字。
- **设置**：四个开关都会立即生效并持久化到 localStorage。
  - 外观：浅色 / 深色主题（开 = 浅色，关 = 深色）
  - 语言：中文 / English（开 = 中文，关 = English），全站文案与内容双语
  - 通知：控制操作后的站内 Toast 是否出现
  - 隐私：公开 / 私密（开 = 公开）；静态阶段作为本地的主页可见性，设为私密后账号主页改为显示私密提示（接入账号系统后改为账号自身字段）
  - 说明：设计稿里「隐私 公开」配了一个关闭状态的开关，这里按语义修正为「公开 = 开」。
- **强调色**：「设置 → 强调色」可选择预设色或自定义颜色（`#rrggbb`），立即生效并持久化在本地设置；浅色 / 深色主题会自动生成对应的强调色、按钮文字色以及柔和背景色。
- **查看别人的主页**：公开主页地址为 `#/u/:handle`。作品卡片 / 作品详情 / 讨论详情 / 回复中的作者都可以点击进入对方主页；本地隐私开关只隐藏自己的主页，不影响查看他人主页。
- **外链**：`src/data/content.ts` 中 `accounts[].links` 目前只有文字（GitHub / Email / RSS），没有真实地址时不会生成可点击链接。填上 `href` 即自动变为外链。

## 上线：GitHub Pages（前端）+ Cloudflare 代理 + Workers（后端）

线上链路：`浏览器 → Cloudflare 代理 → GitHub Pages`；API 走 `https://api.jl0.cc.cd`（Cloudflare Worker，与主域同一个 zone，同样经过 Cloudflare）。

- 前端：GitHub Pages 从 `main` 分支通过 `.github/workflows/deploy-pages.yml` 自动构建并部署 `dist/`
- 自定义域：`public/CNAME` 写入 `jl0.cc.cd`（构建时复制到 `dist/CNAME`）
- DNS：DNSHE 只负责把 `jl0.cc.cd` 的 **DNS 服务器（NS）** 改成 Cloudflare 分配的两个 NS；根域名记录在 Cloudflare 管理
- 后端：Cloudflare Worker 自定义域 `https://api.jl0.cc.cd`（`wrangler.toml` 的 `routes` 自动创建记录与证书）

顺序与旧站 `sym12356.cc.cd` 已实测的流程一致，请按 A → F 执行。

### 1. 先开启 GitHub Pages

1. GitHub 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions** 并保存
2. 在 Actions 页运行（或推送触发）`Deploy to GitHub Pages`，等 build 和 deploy 都成功
3. 成功标准：`https://hf-origin.github.io/zerobyte-site/` 返回 200

> 不先开启 Pages，workflow 会在 Configure Pages 一步失败。此步先不要填 Custom domain。

### 2. 在 DNSHE 把域名的 NS 转给 Cloudflare

1. 打开 https://my.dnshe.com → 找到 `jl0.cc.cd`（不是 `sym12356.cc.cd`）→ **DNS 服务器 / Name Servers**
2. 删掉默认 NS，改成 Cloudflare 给的两条：
   - `daniella.ns.cloudflare.com`
   - `jeremy.ns.cloudflare.com`
3. 保存，等 Cloudflare Overview 显示 **Active**（可点 Check nameservers）

验证：`dig +short NS jl0.cc.cd` 应返回这两条。DNSHE 里不需要写 CNAME，CNAME 在 Cloudflare 里加。改 NS 只影响 `jl0.cc.cd`，不影响 `sym12356.cc.cd`。

### 3. Cloudflare DNS 记录（Add record，先灰云）

域名 Active 后，在 Cloudflare → `jl0.cc.cd` → **DNS → Records** 添加：

| Type | Name | Target | Proxy status | TTL |
| --- | --- | --- | --- | --- |
| CNAME | `@` | `hf-origin.github.io` | **先 DNS only（灰云）** | Auto |

先保持 **DNS only（灰云）**，不要马上开橙云。

### 4. GitHub 绑定自定义域并等证书

仓库 **Settings → Pages → Custom domain** 填 `jl0.cc.cd` → **Save**。等 DNS 检查通过、GitHub Pages 证书 `1 of 3 → 3 of 3` 完成，然后勾选 **Enforce HTTPS**。期间不要动 DNS，也不要开橙云。

### 5. 切橙云

1. 把 CNAME 记录的 Proxy status 改成 **Proxied（橙云）**
2. Cloudflare **SSL/TLS → Overview** 选 **Full (strict)**（不要用 Flexible；签发期间别开 Always Use HTTPS）
3. **Caching → Configuration → Purge Everything**

旧站已验证橙云 + GitHub Pages 可以长期使用（GitHub 证书也能在橙云下续签）；之后不要反复改 NS 或重存 GitHub 自定义域。

### 6. 部署 Worker 与 D1（zone 变 Active 后，与 zone 同账号）

D1 数据库 `zerobyte-site-db` 与绑定已经写入 `worker/wrangler.toml`。首次部署或迁移脚本更新后先执行：

```bash
npm run worker:db:migrate    # 应用 worker/migrations 到线上 D1
```

然后部署 Worker：

```bash
npx wrangler whoami
npm run worker:deploy
```

`jl0.cc.cd` 与 Worker 现在同在账号 `75a0fcce3efc274deefd8ff3ae577518`；zone 变 Active 后直接部署即可，`routes` 里已有的 `api.jl0.cc.cd` 自定义域会自动创建 DNS 记录和证书，不需要手动加 `api` 的 CNAME。验证：

```bash
curl -s https://api.jl0.cc.cd/api/health   # {"ok":true}
curl -s https://api.jl0.cc.cd/api/site     # {"content":{...}}
```

上传网站使用 KV 命名空间 `PREVIEWS`（绑定已写入 `worker/wrangler.toml`；重建时执行 `npx wrangler kv namespace create PREVIEWS` 并替换 id）。`routes` 中的 `sites.jl0.cc.cd` 是与 API / 主站隔离的预览域名，部署 Worker 时会自动创建 DNS 和证书；上传后的作品预览地址形如 `https://sites.jl0.cc.cd/<uploadId>/`。每个上传网站打包为一个 KV 值，删除作品时会同步删除对应 KV 数据。

接口：

| 方法 | 路径 | 返回 |
| --- | --- | --- |
| GET | `/api/site` | `{ content: SiteContent }` |
| GET | `/api/health` | `{ ok: true }` |
| GET | `/api/me` | `{ account: Account \| null }`（未登录返回 `{ account: null }`） |
| POST | `/api/auth/register` | 注册并登录（二选一）：邮箱注册 `{ email, password, handle, name }`，或邀请码注册 `{ inviteCode, password, handle, name }`（邀请码注册也可附带 email 作为绑定）→ 设置会话 Cookie，返回 `{ account }`；邀请码必须存在且未使用，每个有效邀请码只能注册一个新账号 |
| POST | `/api/auth/login` | 登录：`{ identifier, password, quick? }` → 设置会话 Cookie，返回 `{ account }`；`identifier` 可以是邮箱或邀请码（也兼容旧的 `{ email, password }` 请求）。`quick: true` 为快速登录：下发会话级 Cookie（无 `Max-Age`）且服务端会话最长 12 小时，关闭浏览器后登录态失效；普通登录 Cookie 保留 30 天。登录失败有限流：同一账号 10 分钟内失败 5 次锁定 10 分钟，同一 IP 10 分钟内失败 10 次锁定 15 分钟，锁定期间返回 429 和 `Retry-After` |
| POST | `/api/auth/password` | 登录后修改密码：`{ currentPassword, newPassword }` → `{ ok: true }`；验证当前密码，新密码至少 8 位；修改后清除该账号全部会话并给当前设备换发新会话 Cookie |
| GET | `/api/invite-codes` | 仅管理员/站长获取已创建的邀请码（含创建者、备注、使用者）→ `{ inviteCodes }` |
| POST | `/api/invite-codes` | 仅管理员/站长生成唯一邀请码：`{ note? }` → `{ inviteCode }`；格式 `JL-XXXX-XXXX`，每个码只能注册一个新账号 |
| POST | `/api/auth/logout` | 退出登录并清除 Cookie |
| POST | `/api/works` | 登录后发布作品：`{ icon, title, titleEn?, summary, summaryEn?, tags, preview }` → `{ work }`；`preview` 必须为 `previews/<目录名>/` 格式 |
| POST | `/api/works/upload` | 登录后直接上传并发布网站（开发者及以上）：multipart 字段 `file`（.zip 或单个 .html）、`icon`、`title`、`titleEn?`、`summary`、`summaryEn?`、`tags`（逗号分隔）→ `{ work }`；`preview` 为 `upload:<id>`。压缩包最大 15 MB，解压后不超过 20 MB、最多 200 个文件，需包含 `index.html`（根目录或单层文件夹） |
| POST | `/api/works/:id/update` | 更新作品信息（开发者可更新自己的作品，管理员/站长可更新任意作品）：`{ icon, title, titleEn?, summary, summaryEn?, tags, preview? }` → `{ work }`；上传型作品忽略 `preview` |
| POST | `/api/works/:id/upload` | 上传新网站替换作品预览并更新信息（权限同上）：multipart 字段同 `/api/works/upload` → `{ work }`；替换后旧的 KV 预览会被清理 |
| GET | `/api/works/mine` | 登录后（开发者及以上）获取自己全部作品（含待审核/已驳回）→ `{ works }` |
| GET | `/api/works/reviews` | 仅管理员/站长获取待审核与已驳回的作品接口审核列表（含用途、扫描结果、审核备注）→ `{ works }` |
| POST | `/api/works/:id/review` | 仅管理员/站长审核使用作品接口的作品：`{ status: 'approved' \| 'rejected', note? }` → `{ work }` |
| GET | `/api/works/:id/bridge/state` | 作品桥接状态（公开；仅已通过审核且使用接口的作品）：未登录返回 `{ loggedIn:false, account:null, points:null }`，登录返回账号公开信息与可用积分 |
| POST | `/api/works/:id/bridge/points` | 登录用户通过作品接口变更自己的积分：`{ delta, reason }` → `{ delta, state }`；`delta` 非零整数且绝对值 ≤500，reason 必填，每用户每作品每日（UTC）变更绝对值合计 ≤1000 |
| GET | `/api/works/:id/bridge/save` | 登录用户读取自己在指定作品的云存档：`{ save: { data, updatedAt } }`；未登录 401；目前仅限作者为站长（owner）且已通过审核并使用接口的作品，其他作品 403 |
| POST | `/api/works/:id/bridge/save` | 登录用户写入/覆盖自己的云存档：`{ data }` → `{ save }`；JSON 上限 64 KB；仅限作者为站长且已通过审核并使用接口的作品 |
| GET | `/api/works/:id/bridge/leaderboard` | 公开读取排行榜：`?limit=50`（1–100）→ `{ leaderboard: { entries, me } }`；未登录时 `me` 为 null；仅限作者为站长且已通过审核并使用接口的作品 |
| POST | `/api/works/:id/bridge/leaderboard` | 登录用户提交分数：`{ score }` → `{ leaderboard }`；每个账号只保留最高分；仅限作者为站长且已通过审核并使用接口的作品 |
| POST | `/api/discussions` | 登录后发起讨论：`{ title, titleEn?, summary, summaryEn?, tags }` → `{ discussion }` |
| POST | `/api/discussions/:id/replies` | 登录后回复：`{ body }` → `{ reply }` |
| POST | `/api/users/:handle/role` | 仅站长可修改他人权限组：`{ accessRole: 'member' \| 'developer' \| 'admin' \| 'banned', reason?, banExpiresAt? }` → `{ account }`；设为 `banned` 时 `reason` 必填，可填 `banExpiresAt`（ISO，需晚于当前时间）到期自动恢复封禁前权限组；不填则永久封禁直到手动解除；并自动生成权限组调整公告 |
| POST | `/api/announcements` | 管理员/站长发布自定义公告：`{ title, titleEn?, body, bodyEn?, pinned?, linkUrl?, linkLabel?, linkLabelEn? }` → `{ announcement }`；正文为纯文本（上限 5000 字符），可用 `[显示文字](#/站内路径)` 在正文任意位置插入站内链接；按钮链接 `linkUrl` 支持 `http(s)://` 或 `#/`，最多置顶 3 条自定义公告 |
| POST | `/api/announcements/:id` | 管理员/站长编辑自定义公告（字段同发布）→ `{ announcement }`；仅 `custom` 公告可编辑，保留原发布时间与作者 |
| DELETE | `/api/announcements/:id` | 管理员/站长删除自定义公告并清理该公告的已读记录 → `{ ok: true }`；仅 `custom` 公告可删除 |
| POST | `/api/announcements/:id/pin` | 管理员/站长置顶/取消置顶自定义公告：`{ pinned: boolean }` → `{ announcement }`；仅 `custom` 公告可置顶 |
| GET | `/api/announcements/reads` | 登录用户获取已读公告 id 列表：`{ readIds }` |
| POST | `/api/announcements/:id/read` | 登录用户标记公告已读（幂等） → `{ ok: true, announcementId }` |
| GET | `/api/newyear` | 获取 2027 跨年活动许愿墙（公开）：`{ state: { wishes, total, myWish, now } }`；许愿墙最多返回最近 60 条，`myWish` 仅登录后返回自己的愿望 |
| POST | `/api/newyear/wishes` | 登录后保存/更新自己的跨年愿望：`{ body }`（1–120 字符，每人一条）→ `{ state }`；活动时间 2026-12-31 00:00 至 2027-01-10 23:59（北京时间） |
| GET | `/api/checkin` | 登录后获取签到状态：`{ checkin: { today, checkedInToday, points, streak, checkInPoints, longestStreak, nextMilestoneDay, nextMilestoneReward, month, days } }`；days 为当前月每日状态（checked/makeup/missed/today/future） |
| POST | `/api/checkin` | 登录后每日签到（基础 +5 积分；每连续 7 天额外 +15，每满 30 天额外结算 +45；重复签到返回 409）：`{ checkin, earned, basePoints, bonusPoints }` |
| GET | `/api/points/ledger` | 登录后获取当前账号积分流水（签到、主题分成、主题兑换、积分商店消费、作品接口变更、管理员调整、活动奖励，按时间倒序最多 300 条）→ `{ available, entries }` |
| GET | `/api/points/adjustments` | 仅管理员/站长获取最近 100 条管理员积分调整记录 → `{ adjustments }` |
| POST | `/api/points/adjust` | 仅管理员/站长调整指定账号积分：`{ handle, delta, reason }` → `{ adjustment, available }`；`delta` 为非零整数（绝对值不超过 1000000），扣减后不能为负，原因必填 |
| GET | `/api/hunts` | 获取当前进行中的活动（登录用户附带自己的已找到目标、已购买提示的目标、是否完成与完成时间；访客也可查看活动说明）→ `{ hunts }` |
| POST | `/api/hunts` | 仅管理员/站长创建活动：`{ title, description?, rewardType: 'points' \| 'theme', rewardPoints?, rewardThemeId?, endsAt?, targets: [{ contentType: 'text' \| 'svg', content, placement }] }` → `{ hunt }`；目标 1–20 个，文字 ≤200 字，SVG 需为安全内联 `<svg>` 且 ≤20000 字符；`placement` 为 `random` 或 `#/` 开头的站内链接（如 `#/works`、`#/announcements/<id>`） |
| GET | `/api/hunts/admin` | 仅管理员/站长获取全部活动（含停用/已结束活动、目标、完成人数）→ `{ hunts }` |
| POST | `/api/hunts/:id/toggle` | 仅管理员/站长启用/停用活动：`{ active: boolean }` → `{ ok: true, active }` |
| DELETE | `/api/hunts/:id` | 仅管理员/站长删除活动（删除目标与收集记录；已发放的积分与主题保留） → `{ ok: true }` |
| POST | `/api/hunts/:id/targets/:targetId/find` | 登录用户收集某个目标；若集齐全部目标则自动完成并发放奖励 → `{ hunt, newlyCompleted }`；同一用户同一活动只发一次奖励 |
| POST | `/api/hunts/:id/targets/:targetId/hint` | 登录用户花 10 积分购买该目标的提示；已找到的目标不可提示，重复提示不重复扣分 → `{ hunt, pointShop, points }` |
| GET | `/api/points-shop` | 登录后获取积分商店状态：`{ pointShop: { makeupCards, badges, hintedTargetIds, urgentTicketIds, missedDates } }` |
| POST | `/api/points-shop/buy` | 登录后购买补签卡或主页徽章：`{ itemKey: 'makeup_card' \| 'badge', badgeId? }` → `{ pointShop, points }`；积分不足 400，徽章重复购买 409 |
| POST | `/api/points-shop/use` | 登录后使用补签卡：`{ itemKey: 'makeup_card', date: 'YYYY-MM-DD' }`（最近 7 天内未签到日期）→ `{ pointShop, checkin, points }` |
| GET | `/api/shop` | 登录后获取商店状态：`{ shop: { points, isOwner, unlocked } }`；points 为可用积分 |
| POST | `/api/shop/redeem` | 登录后兑换主题：`{ themeId }` → `{ shop, themeId }`；积分不足 400，已拥有 409，站长无需兑换 |
| GET | `/api/themes` | 公开主题目录：内置主题 + 审核通过的用户投稿主题 → `{ themes }` |
| GET | `/api/theme-submissions` | 登录后获取投稿：`?scope=mine` 仅自己的投稿；管理员/站长默认返回全部 → `{ submissions }` |
| POST | `/api/theme-submissions` | 登录后提交主题：`{ format }`（主题包 JSON 文本）；提交后为待审核 → `{ submission }` |
| POST | `/api/theme-submissions/:id/review` | 仅管理员/站长审核：`{ status: approved \| rejected, note? }` → `{ submission }` |
| POST | `/api/theme-submissions/:id/delist` | 下架已上架主题：管理员/站长可下架任意用户投稿主题，主题所有者可下架自己的主题；仅 `approved` 状态可下架 → `{ submission }` |
| GET | `/api/promotions` | 公开获取进行中的商店优惠列表（管理员/站长返回全部，含已结束）→ `{ promotions }` |
| POST | `/api/promotions` | 仅管理员/站长推出优惠：`{ scope: 'all' \| 'selected', themeIds?, discountPercent, reason, endsAt? }` → `{ promotion }`；折扣为 1–100 的整数；`endsAt` 为可选 ISO 结束时间（需晚于当前时间），到点自动结束（不再生效），不填则需手动取消 |
| DELETE | `/api/promotions/:id` | 仅管理员/站长取消优惠 → `{ ok: true }` |
| GET | `/api/tickets` | 登录后获取工单列表：站长/管理员返回全部工单，其他用户仅返回自己的工单；加急工单优先 → `{ tickets }` |
| POST | `/api/tickets` | 登录后提交工单：`{ title, category, body }`（category: issue/feature/account/other）→ `{ ticket }` |
| GET | `/api/tickets/:id` | 登录后查看工单详情；仅提交者本人或管理员/站长可查看 → `{ ticket }` |
| POST | `/api/tickets/:id/replies` | 登录后回复工单；提交者本人或管理员/站长：`{ body }` → `{ reply }` |
| POST | `/api/tickets/:id/status` | 仅管理员/站长更新工单状态：`{ status: open \| processing \| resolved \| closed }` → `{ ticket }` |
| POST | `/api/tickets/:id/urgent` | 登录用户为自己的待处理工单购买加急（20 积分）；只能加急自己的 open/processing 工单 → `{ ticket, pointShop, points }` |
| DELETE | `/api/works/:id` | 管理员/站长可删除任意作品；开发者可删除自己的作品 → `{ ok: true }`（上传型作品同时清理 KV） |
| DELETE | `/api/discussions/:id` | 管理员/站长删除讨论（连同其回复） → `{ ok: true }` |

前端 workflow 的 `VITE_SITE_API_BASE` 已指向 `https://api.jl0.cc.cd`；即使 Worker 暂时没通，前端也会回退到内置静态数据（`FallbackSiteApi`），页面不会空白。

### 7. 验证

- 打开 `https://jl0.cc.cd/` 和 `https://jl0.cc.cd/#/u/zerobyte`
- `curl -sI https://jl0.cc.cd/ | grep -i "server: cloudflare"` 应看到 `server: cloudflare`
- 浏览器 Network 里 `https://api.jl0.cc.cd/api/site` 返回 200

### 本地 Worker 开发

```bash
npm run worker:db:migrate:local   # 先应用本地 D1 迁移
npm run worker:dev      # 本地启动 Worker（wrangler dev）
npm run worker:check    # 干跑打包检查
```

本地联调：`VITE_SITE_API_BASE=http://127.0.0.1:8787 npm run dev`，前端地址是
`http://localhost:5173`（已在 Worker 的 `ALLOWED_ORIGINS` 中允许）。

让前端切到 Worker 的三种方式：workflow 里的 `VITE_SITE_API_BASE`（推荐）、部署 HTML 里加
`<meta name="site-api-base" content="https://api.jl0.cc.cd" />`、或设置
`window.__SITE_API_BASE__ = 'https://api.jl0.cc.cd'`。

`wrangler.toml` 里的 `ALLOWED_ORIGINS` 是逗号分隔的精确来源白名单（带 credentials 的 CORS 不能使用 `*`），
默认包含 `https://jl0.cc.cd`、`https://www.jl0.cc.cd`、`http://localhost:5173`。换正式域名时记得同步修改。

## 账号与发布功能（D1）

- **注册 / 登录**：`#/register`、`#/login`，注册支持两种方式：**邮箱注册**（邮箱、用户名、显示名称、密码，不需要邀请码）和**邀请码注册**（邀请码、用户名、显示名称、密码，不需要邮箱）。邀请码由站长/管理员在管理页「邀请码」生成（`JL-XXXX-XXXX`，可选备注），每个邀请码只能注册一个新账号，注册后使用「邀请码 + 密码」登录。登录框接受邮箱或邀请码（忽略大小写、空格和连字符）；已有邮箱账号仍可用「邮箱 + 密码」登录。密码使用 PBKDF2-SHA256（10 万次迭代 + 随机盐）存储；会话是 30 天有效的 HttpOnly Cookie（`SameSite=Lax`，HTTPS 下加 `Secure`），Cookie 只保存在 `api.jl0.cc.cd` 上。登录失败有服务端限流：同一账号 10 分钟内失败 5 次锁定 10 分钟，同一 IP 10 分钟内失败 10 次锁定 15 分钟（返回 429 与 `Retry-After`）。登录后可在「设置」页修改密码；修改成功后该账号其他设备的会话全部失效，当前设备换发新会话保持登录。迁移 `0012_invite_codes.sql` 创建 `invite_codes` 表，`0017_security_and_points.sql` 创建登录限流表 `login_rate_limits` 与积分调整表 `point_adjustments`。
- **权限组**：`owner` 站长（全部权限，且**只有站长**可以设置他人权限组）、`admin` 管理员（内容等全部权限，但没有权限组管理权）、`developer` 开发者（可发布作品）、`member` 成员（默认角色，可发起讨论与回复）、`banned` 封禁（无法登录，已有会话在封禁时清除；设为封禁时必须填写原因，登录失败会提示原因）。封禁支持可选结束时间：管理页可设置 `banExpiresAt`，到期后由服务端在请求时自动恢复为封禁前的权限组并清除封禁原因/时间；留空为永久封禁，需手动解除。站点所有者 `zerobyte` 由迁移 `0002_roles.sql` 设为站长；站长可在管理页面的「权限组」区块里给其他账号调整角色。站长身份和自己在网页上的权限组不可修改。迁移 `0015_promotion_ban_expiry.sql` 增加封禁到期字段。
- **公告**：侧边栏新增「公告」板块（`#/announcements`），集中展示全部公告，支持按类型筛选（全部 / 更新 / 权限组调整 / 公告）、置顶优先与已读/未读标记；首页公告区只显示当前用户的未读公告，并提供「查看全部公告」入口，首页公告区本身仍支持按类型筛选。公告按发布时间升序编号（最早为 1，新公告编号递增），卡片和详情页显示「公告 #N」。分三类：`update` 更新（由助手在 `src/data/updates.ts` 维护）、`role` 权限组调整（站长在管理页修改他人权限组时自动生成）、`custom` 自定义（管理员/站长在管理页「发布公告」表单发布，存入 D1 的 `announcements` 表）。自定义公告支持置顶（最多 3 条）、编辑和删除（删除会同时清理该公告的已读记录）；`update` 与 `role` 公告只能通过代码/权限变更生成，不能在管理页编辑或删除。公告支持独立详情页（`#/announcements/<id>`，返回公告列表）、长公告摘要（约 160 字）与「查看全文」、可选按钮链接（`linkUrl` / `linkLabel`，仅 `http(s)://` 或 `#/`，外部链接新窗口打开并带 `noopener noreferrer`）。正文始终按纯文本渲染、保留换行，不支持 Markdown/HTML；正文可用 `[显示文字](#/站内路径)` 在任意位置插入站内链接（例如 `[查看全部公告](#/announcements)`），仅解析 `#/` 开头的站内地址，其他写法会保持为普通文本；自定义公告正文上限 5000 字符。已读状态：登录账号由服务端表 `announcement_reads` 保存（跨设备），访客保存在浏览器 `localStorage`；打开公告详情即标记已读。迁移 `0003_announcements.sql` 创建表，`0014_announcement_pin_links.sql` 增加置顶与链接字段，`0016_announcement_reads.sql` 创建已读记录表。
- **每日签到**：首页下半部分右侧。登录后每天可签到一次（按北京时间自然日计算）：基础 +5 积分；每连续 7 天额外 +15 积分；每满 30 天按 +15 +30 额外结算（即 +45，总 +50）。面板显示当前积分、连续天数、最高连续记录、下一次里程碑进度和本月签到日历；日历在签到栏内下拉展开，不再单独设页面。补签卡统一在签到栏下拉中使用：可选最近 7 天漏签日期，补签计入连续签到但不发放签到积分、不直接触发里程碑。签到奖励和补签购买都会进入积分流水。迁移 `0004_checkin_and_ban_reason.sql` 创建 `check_ins` 表并给 users 增加 `ban_reason` 字段；`0020_checkin_v2.sql` 增加基础/奖励积分与补签标记并回填旧记录。
- **设置与外观**：设置页「外观」分区整合深浅模式、强调色和主题选择；其他开关（语言、通知、隐私）在「通用」分区。
- **主题皮肤**：外观中提供六套内置主题：默认简约、圣诞夜曲、喜迎2027、像素街机、纸感手账、玻璃极光。每套主题定义浅色/深色配色、背景纹理、卡片/按钮形状、标题字体和图标风格（像素街机使用像素图标集；圣诞夜曲使用圣诞图标集，侧边栏导航图标会换成圣诞风格的房子/礼物/圣诞卡/雪花/圣诞树等；喜迎2027 使用新年图标集，线性图标带金色星火装饰，红金配色、烟花星火背景和 2027 徽标；其余主题对线性图标做不同处理）。圣诞夜曲为免费主题，所有访客（含未登录）无需兑换即可使用；喜迎2027 是活动限定主题（`rewardOnly: true`），不能免费使用也不能用积分兑换，只能通过「活动」奖励解锁（解锁记录写入 `user_themes`，`price_paid` 为 0），商店显示「活动奖励」。免费主题规则为价格（含原价，排除优惠券临时免费）为 0 且未标记 `rewardOnly`。主题存本地设置，强调色覆盖主题默认强调色。其余主题在商店用积分兑换，未解锁主题不能应用（切换主题时按账号兑换状态校验）。迁移 `0006_user_themes.sql` 创建 `user_themes` 表记录每个账号已兑换的主题与花费。商店卡片和主题投稿审核卡片都有「预览主题」入口（`#/themes/preview/:id`）：预览页临时将主题套用到整站并可切换浅色/深色，不写入本地设置，离开后恢复原主题；待审核/已驳回主题仅管理员/站长或主题所有者可查看预览。
- **主题投稿与分成**：商店「投稿主题」（`#/themes`）允许登录用户按 JSON 主题包格式提交主题（name、description、price、light/dark 配色等，详见页面内说明）；管理员/站长在管理页「主题投稿审核」中通过或驳回，通过后主题自动进入商店目录。主题包除配色外还支持：`background`（内置纹理 plain / dots / grid / aurora，或 `{ "type":"url"|"svg", "value","size","repeat" }` 背景图/SVG，仅 http/https URL，SVG 上限 120000 字符）、`logo`（`{ "type":"url"|"svg", "value" }` 主题标志，显示在主题卡片和预览页，不替换网站导航品牌 logo）、`headingFont` / `bodyFont`（sans / serif / mono）、`cardStyle`（default / flat / outline / glass）、`iconSet`（line / pixel / christmas / newyear）、`icons`（图标名 → 内联 SVG，可覆盖任意内置图标，单个 SVG ≤12000 字符且需通过安全校验）、`radius`。其他用户购买用户投稿主题时，售价的 70% 作为积分分成计入投稿者可用积分（向下取整），站长免兑换；投稿者自己的已通过主题无需购买即可使用。已上架的用户投稿主题可由主题所有者在投稿页下架，管理员/站长可下架任意用户投稿主题；下架后从商店目录移除，审核通过可重新上架。迁移 `0008_theme_market.sql` 创建 `custom_themes` 与 `theme_earnings` 表。主题编写技术文档见 `#/docs/theme-authoring` 与 `public/docs/theme-authoring.md`（含 JSON Schema）。
- **技术文档（AI Agent 可直读）**：所有技术文档同时提供纯 Markdown / JSON 原文，无需 JavaScript 或登录：主题编写 `https://jl0.cc.cd/docs/theme-authoring.md`（Schema `https://jl0.cc.cd/docs/theme-authoring.schema.json`）、作品接口 `https://jl0.cc.cd/docs/works-bridge-api.md`、文档清单 `https://jl0.cc.cd/docs/index.json`、站点索引 `https://jl0.cc.cd/llms.txt`、Markdown 索引 `https://jl0.cc.cd/docs/index.md`。站点内阅读页：`#/docs`、`#/docs/theme-authoring`、`#/docs/works-bridge`。构建时 Vite 会把 `public/docs/` 与 `public/llms.txt` 原样复制到 `dist/`。
- **积分商店**：侧边栏「商店」（`#/shop`）。除站长外，登录账号可用签到积分兑换主题（内置：像素街机 20、纸感手账 30、玻璃极光 50 积分；用户投稿主题价格 1–500 积分，由投稿者设定）；站长显示全部主题已解锁且兑换不扣积分；未登录可查看商店但需登录后兑换。可用积分 = 签到累计积分 + 主题分成收入 - 已消费积分 + 作品接口积分变更 + 管理员积分调整 + 活动奖励积分，签到面板和商店显示同一余额。兑换后可在商店或设置中切换使用。
- **积分消费（积分商店）**：商店页新增积分商店，可用积分购买：补签卡（20 积分，在首页签到栏下拉中使用，可补签最近 7 天内任意漏签日期，计入连续签到但不重复发签到积分）、活动提示卡（10 积分/次，在活动页对未找到的目标使用，显示目标所在页面）、工单加急（20 积分，给自己的待处理工单加急，管理员工单列表优先显示）以及个人主页徽章（星火 20 / 探索者 30 / 创作者 40 / 守护者 60 积分，购买后永久显示在主页）。可用积分公式已扣除积分商店消费；积分流水新增「积分商店」类型。迁移 `0019_point_shop.sql` 新增 `point_shop_purchases`、`point_item_uses`、`hunt_hints`、`user_badges` 表，并给 `tickets` 增加 `urgent` 字段。
- **积分流水与管理**：首页签到面板和「#/points」积分流水页可查看当前账号的积分明细（签到、主题分成、主题兑换、作品接口变更、管理员调整）；管理页新增「积分管理」标签，管理员/站长可按用户名增加或扣减积分并填写原因，扣减不能超过当前可用积分，所有调整都会留痕（最近 100 条在管理页展示）。
- **商店优惠**：管理页「商店优惠」区块允许站长/管理员推出折扣：范围可选全部主题或指定主题，填写 1–100 的整数折扣比例和理由，并可选择填写结束时间（`endsAt`，本地时间选择、保存为 UTC）；到点后优惠自动结束、不再生效（请求时按当前时间判断，无需定时任务），管理页显示结束时间/已结束并仍可手动取消。多个优惠同时生效时，每个主题取折扣力度最大的一个；商店显示优惠价、原价、理由与优惠截止时间；进行中的优惠公告也会合并显示在活动页（`#/activities`），购买按优惠价扣积分，投稿者分成按实际支付价格计算（向下取整）。迁移 `0009_shop_promotions.sql` 创建 `shop_promotions` 表，`0015_promotion_ban_expiry.sql` 增加 `ends_at` 字段。
- **2027 跨年活动**：活动页 `#/newyear`（活动页顶部也有入口）。包含距离 2027-01-01 00:00（北京时间）的实时倒计时、烟花动画、跨年许愿墙，以及「喜迎2027」活动/主题预览入口。登录后每人可保存一条 120 字以内的愿望并随时修改，许愿墙公开展示最近 60 条；活动持续到 2027-01-10 23:59。迁移 `0021_newyear_wishes.sql` 新增 `newyear_wishes` 表。
- **首页通知**：首页原「公告」面板改为「通知」，只显示未读项：未读公告、签到提醒、新主题上线、工单推进、积分变更，以及自己发起的讨论收到的新回复。点击通知会跳转到对应页面并标记已读；阅读公告详情、商店/主题预览、工单/工单详情、积分流水、自己发起的讨论页面也会同步清除对应未读。主题/工单/积分/讨论的已读状态按账号保存在浏览器 localStorage；公告已读继续以服务端记录为准。
- **工单**：侧边栏「工单」（`#/tickets`）。登录用户可提交工单（标题、分类、详细描述），在列表中查看自己的工单，在详情页回复；站长和管理员在工单列表中看到全部用户的工单，可在详情页回复并更新状态（待处理 / 处理中 / 已解决 / 已关闭）。未登录显示登录提示；其他用户的工单对普通账号不可见。迁移 `0007_tickets.sql` 创建 `tickets` 和 `ticket_replies` 表。
- **管理页面**：`#/admin`，只有站长和管理员在侧边栏能看到「管理」入口。页面分成六个分类标签（只显示当前分类，不再把全部内容堆在一页）：内容管理（作品、讨论）、审核中心（作品接口审核、主题投稿审核，标签显示待审核数量）、积分管理（积分调整表单与最近调整记录）、活动（活动创建、目标编辑、启用/停用、删除与完成人数，以及商店优惠公告）、运营管理（邀请码、公告发布与公告管理）、权限组（仅站长可见，可设为成员/开发者/管理员/封禁）。分类标签栏固定在顶部并显示数量/待办提醒；切换标签后保持当前分类，页面操作完成后不会跳回其他分类。作品、讨论、作品接口审核、主题投稿审核、邀请码、公告管理、权限组等列表均带搜索框与分页（每页 6–10 条，按列表类型不同）。自定义公告可编辑（标题、正文、链接、置顶）或删除，删除前需两段确认，删除会清理对应已读记录。作品和讨论删除仍为两段式确认；管理员/站长可审核使用作品接口的作品（查看用途、自动扫描结果并选择通过/驳回）、预览/审核/下架用户投稿主题、管理商店优惠、创建邀请码、发布/编辑/删除自定义公告、调整积分、创建和管理活动与商店优惠公告。作品删除入口在「我的作品」页与管理员/站长的管理页。
- **活动**：侧边栏「活动」（`#/activities`；旧地址 `#/hunts` 会自动跳转）。管理员/站长在管理页「活动」标签发起活动并发布商店优惠公告：可添加 1–20 个目标，每个目标是文字（≤200 字）或安全内联 SVG（≤20000 字符），并可选择显示在随机页面或指定页面。随机页面从全站可访问页面（主页面、公告/讨论等详情页、文档页、用户主页、主题预览页等；不含具体作品详情/游玩页、登录/注册、管理后台和仅本人可编辑页面）中按「用户 + 活动 + 目标 + 随机版本」确定性选择，同一用户刷新后仍在同一页；指定页面直接填写 `#/` 开头的站内链接（如 `#/works`、`#/announcements/<id>`），但不可指定具体作品页面（如 `#/works/<id>`），目标出现在该页面。无论随机还是指定页面，目标都会以标记形式插入页面内容中的随机位置（按用户、活动、目标确定性计算，刷新不抖动），点击即可收集；全部目标收集完成后自动发奖，同一活动每个用户只发一次：积分奖励记入 `hunt_completions.reward_points`（计入可用积分，并在积分流水中显示为「活动奖励」），主题奖励写入 `user_themes`（`price_paid` 为 0）并在商店/设置中解锁。活动页同时展示当前进行中的商店优惠公告（折扣、范围、理由与截止时间），管理页「活动」标签内可创建/取消优惠。访客可查看进行中的活动说明但需登录后参与；管理员可随时停用或删除活动（删除活动与收集记录，不收回已发放的积分与主题）。站长在管理页「活动」标签中可以看到每个目标当前所在页面的位置链接：随机目标按站长账号计算所在页面（列表注明“站长视角”，其他用户的随机页面可能不同），指定目标直接显示其 `#/` 链接；点击链接即可打开该页面查看目标在页面中的随机位置。迁移 `0018_hunts.sql` 创建 `hunt_activities`、`hunt_targets`、`hunt_finds`、`hunt_completions` 表。
- **我的主页**：登录后 `#/profile` 显示当前账号主页；公开主页是 `#/u/:handle`。
- **发布作品与站内预览**：作品页右上角「发布作品」→ `#/works/new`（需要开发者及以上权限组）；必填中文标题/简介，英文可选；标签用逗号分隔（最多 6 个）。可直接**上传网站压缩包（.zip）或单个 .html**：压缩包最大 15 MB，解压后不超过 20 MB、最多 200 个文件，需包含 `index.html`（根目录或单层文件夹内会去掉外层目录）；上传后自动发布并托管到独立预览域名 `https://sites.jl0.cc.cd/<uploadId>/`。也可继续使用仓库 `public/previews/<目录名>/` + 填写 `previews/<目录名>/` 的手动方式。点击作品卡片始终进入站内详情页，详情页用 `iframe` 直接预览小游戏 / 工具，并提供全屏和新窗口预览按钮。已去掉作品外链功能（旧测试作品的外链已清空）。作品删除：开发者/管理员/站长可通过「我的作品」页（`#/works/mine`）更新或删除自己的作品（管理员/站长也可在管理页删除任意作品）；更新页（`#/works/:id/edit`）可修改标题、简介、标签、图标，上传新网站替换预览；上传作品的 KV 预览文件会随替换或删除一起清理。迭代迁移 `0005_work_preview.sql` 给 works 增加 `preview` 列。
- **作品接口与审核**：上传网站可在 HTML 中引入 `https://jl0.cc.cd/works-bridge.js`（`ZerobyteWorks`）同步当前登录账号与积分，并在作品通过审核后调用 `changePoints(delta, reason)` 变更积分；桥接通过 postMessage 在作品 iframe 与站点页面之间转发，站点端在 `src/app/works-bridge.ts`。作品详情页提供全屏预览与「新窗口游玩」（打开站点内 `#/works/<id>/play` 全屏页），两者都由站点页面作为父页面提供桥接；直接打开预览资源域名（`sites.jl0.cc.cd/...`）没有桥接。上传/替换网站时程序自动扫描 HTML/JS/JSON/SVG/CSS 文本文件，列出使用接口的文件、行号和代码片段；检测到 `ZerobyteWorks`、`zerobyte:works:*` 或 `works-bridge.js` 时作品不会直接发布，必须填写接口使用情况及用处，进入「待审核」并由管理员/站长在管理页「作品接口审核」通过或驳回；审核通过后作品才公开、接口才开放。被驳回作品可在「我的作品」看到审核备注，修改用途说明或替换网站后重新进入审核。积分变更写入 `work_point_logs` 审计日志并计入可用积分；限制：单次 `delta` 非零整数且绝对值 ≤500、reason 必填 ≤100 字符、每用户每作品每日（UTC）绝对值合计 ≤1000、不得扣成负数。技术文档见 `#/docs/works-bridge` 与 `public/docs/works-bridge-api.md`。迁移 `0011_work_bridge_review.sql` 给 works 增加审核/接口字段并创建 `work_point_logs` 表。
- **作品云存档、排行榜与 openLogin**：`ZerobyteWorks` 同步数据新增 `account.id`（站点 user id）；作品可调用 `getSave(workId?)` / `setSave(data, workId?)` / `onSaveChange(callback, workId?)` 读写当前登录账号云存档（每个作品每账号一份 JSON，上限 64 KB，`workId` 可选，缺省当前作品），`getLeaderboard(workId?, limit?)` / `submitScore(score, workId?)` 读写排行榜（排行榜 GET 公开，提交需登录；每账号保留最高分，默认前 50、最多 100），`openLogin()` 在未登录时跳转站点登录并在登录/注册成功后返回当前作品。**云存档和排行榜目前仅对站长作为作者（作者权限组为 owner）的作品开放**：其他作者的作品调用对应接口返回 403；站长作品内所有登录用户都可以保存/读取自己的存档、提交排行榜分数并读取排行榜。`account.id` 与 `openLogin()` 对所有作品接口开放。使用这些接口的作品同样需要用途说明并通过审核。技术文档见 `#/docs/works-bridge` 与 `public/docs/works-bridge-api.md`。迁移 `0013_work_save_leaderboard.sql` 创建 `work_saves` 与 `work_leaderboard` 表。
- **发起讨论**：讨论页右上角「发起讨论」→ `#/discussions/new`；发布后进入讨论详情页。
- **回复讨论**：讨论详情页底部有回复区；登录后可提交回复，未登录显示登录入口。
- **权限**：发布作品需要开发者及以上；开发者可以更新、删除自己的作品；管理员/站长可更新、删除任意作品、审核作品接口、删除讨论、访问管理页面、审核/下架主题投稿、管理商店优惠、创建邀请码并发布自定义公告，并可管理全部工单；主题所有者可下架自己的已上架主题；权限组管理仅站长可操作；发起讨论/回复、提交/查看/回复工单、投稿主题需要登录（非封禁账号）。注册需要站长/管理员创建的邀请码；作品接口的积分变更仅作用于当前登录用户自己的积分，需要作品已通过审核；账号信息仅提供公开字段。作者身份由会话决定（请求体里的作者字段会被忽略）。目前未实现邮箱验证、找回密码。
- **无图片上传**：头像暂时取显示名称首字符；未引入 R2。
- **本地/静态预览**：未配置 `VITE_SITE_API_BASE` 时前端为纯静态模式，登录与发布会提示「未连接后端」。

## 未来扩展点

- **新页面**：在 `src/app/router.ts` 加路由分支 → `src/views/` 加视图 → `src/views/index.ts` 注册；侧栏项在 `src/components/layout.ts` 的 `NAV_ITEMS`。
- **新内容类型**：在 `src/shared/types.ts` 扩展类型与 `SiteContent`，Worker 与前端共用同一份类型。
- **填充真实作品 / 讨论**：在 `src/data/content.ts` 按 `Work` / `Discussion` 结构追加即可（`title`、`summary`、`tags`、`time` 均需提供 `zh` 与 `en` 两份文案）。
- **换数据源**：保持 `SiteApi` 接口不变，新增实现（D1 / KV / R2 / 第三方 CMS）并在 `createSiteApi()` 选择即可。
- **账号与发布扩展**：编辑/删除内容、管理员后台、邮箱验证、找回密码、图片上传（R2）都可以在现有 `worker/src/` 模块与 `src/services/api.ts` 上继续加。
- **持久化偏好**：`Settings` 是纯数据，可在有账号体系后同步到 Worker。
- **设计系统**：主题变量集中在 `src/styles/tokens.css`；图标集中在 `src/components/icons.ts`。
