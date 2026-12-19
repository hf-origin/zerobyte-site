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
index.html                  Vite 入口（只含 #app、#toast-root 和入口脚本）
src/
  main.ts                   引入样式并启动应用
  shared/types.ts           前后端共享的数据类型（Account / SiteContent / Work / Discussion …）
  data/
    content.ts              全站内容源（站点名、账号、作品、讨论）
    settings.ts             设置项默认值、校验、切换逻辑、存储键
  i18n/index.ts             中文 / English 文案词典与插值
  lib/html.ts               HTML 转义与本地化文本工具
  services/
    storage.ts              localStorage 安全封装（file:// 下自动退回内存）
    api.ts                  SiteApi / SessionApi 接口 + 静态与 HTTP 适配器
  app/
    router.ts               哈希路由解析、导航高亮、页脚标签
    store.ts                设置读写、主题与语言应用到 <html>
    app.ts                  启动、渲染循环、设置开关事件、Toast
  components/
    icons.ts                内联 SVG 图标库（symbol + 渲染函数）
    layout.ts               侧边栏 + 主内容骨架
  views/
    context.ts              视图上下文与返回值类型
    home.ts / works.ts / discussions.ts / profile.ts / settings.ts
    index.ts                路由 → 视图唯一映射 + 404 视图
  styles/
    tokens.css              颜色、阴影、圆角等设计变量（含深色主题）
    base.css / layout.css / views.css
worker/
  src/index.ts              Cloudflare Worker API
  wrangler.toml             Worker 配置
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
- **外链**：`src/data/content.ts` 中 `accounts[].links` 目前只有文字（GitHub / Email / RSS），没有真实地址时不会生成可点击链接。填上 `href` 即自动变为外链。

## 接入 Cloudflare Worker

Worker 已经是可运行实现，不是空壳：

| 方法 | 路径 | 返回 |
| --- | --- | --- |
| GET | `/api/site` | `{ content: SiteContent }` |
| GET | `/api/health` | `{ ok: true }` |
| GET | `/api/me` | `{ account: Account \| null }`（当前未接入认证，返回 `{ account: null }`） |

本地开发 / 部署：

```bash
npm run worker:dev      # 本地启动 Worker（wrangler dev）
npm run worker:check    # 干跑打包检查
npm run worker:deploy   # 部署（需要先 wrangler login）
```

让前端切到 Worker：构建时设置环境变量，或在部署的 HTML 里加
`<meta name="site-api-base" content="https://你的-worker.workers.dev" />`，也可以在脚本前设置
`window.__SITE_API_BASE__ = 'https://你的-worker.workers.dev'`。未配置时使用内置静态数据，
因此离线 / `file://` 打开不依赖任何网络请求。

`wrangler.toml` 里的 `ALLOWED_ORIGIN` 控制 CORS 来源，部署时改成自己的正式域名（或保持 `*`）。

## 未来扩展点

- **新页面**：在 `src/app/router.ts` 加路由分支 → `src/views/` 加视图 → `src/views/index.ts` 注册；侧栏项在 `src/components/layout.ts` 的 `NAV_ITEMS`。
- **新内容类型**：在 `src/shared/types.ts` 扩展类型与 `SiteContent`，Worker 与前端共用同一份类型。
- **填充真实作品 / 讨论**：在 `src/data/content.ts` 按 `Work` / `Discussion` 结构追加即可（`title`、`summary`、`tags`、`time` 均需提供 `zh` 与 `en` 两份文案）。
- **换数据源**：保持 `SiteApi` 接口不变，新增实现（D1 / KV / R2 / 第三方 CMS）并在 `createSiteApi()` 选择即可。
- **接后端读写 / 登录系统**：在 Worker 里加 `POST/PUT` 路由并复用 `json()` 与 CORS 头；`SessionApi` 与 `/api/me` 已经就位，认证完成后把逻辑账户填进去即可；前端接口扩展写在 `src/services/api.ts`。
- **持久化偏好**：`Settings` 是纯数据，可在有账号体系后同步到 Worker。
- **设计系统**：主题变量集中在 `src/styles/tokens.css`；图标集中在 `src/components/icons.ts`。
