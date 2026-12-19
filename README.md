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

## 上线：GitHub Pages（前端）+ Cloudflare 代理 + Workers（后端）

线上链路：`浏览器 → Cloudflare 代理 → GitHub Pages`；API 走 `https://api.jl0.cc.cd`（Cloudflare Worker，与主域同一个 zone，同样经过 Cloudflare）。

- 前端：GitHub Pages 从 `main` 分支通过 `.github/workflows/deploy-pages.yml` 自动构建并部署 `dist/`
- 自定义域：`public/CNAME` 写入 `jl0.cc.cd`（构建时复制到 `dist/CNAME`）
- DNS：DNSHE 只负责把 `jl0.cc.cd` 的 **DNS 服务器（NS）** 改成 Cloudflare 分配的两个 NS；根域名记录在 Cloudflare 管理
- 后端：Cloudflare Worker 自定义域 `https://api.jl0.cc.cd`（`wrangler.toml` 的 `routes` 自动创建记录与证书）

### 1. 在 DNSHE 把域名转接到 Cloudflare（必须）

1. Cloudflare 控制台切到能看到 `jl0.cc.cd` 的那个账号，进入该域名 **Overview**，复制 Cloudflare 给你的两个 nameserver（形如 `xxx.ns.cloudflare.com`）
2. 打开 https://my.dnshe.com → `jl0.cc.cd` → **DNS 服务器**，改成这两个 NS
3. 等 Cloudflare Overview 显示域名 **Active**（几分钟到 24 小时）

验证：`dig +short NS jl0.cc.cd`，应输出 `*.ns.cloudflare.com`。

### 2. 开启 GitHub Pages 并绑定域名

1. GitHub 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**
2. **Custom domain** 填 `jl0.cc.cd` → **Save**
3. 在 Actions 页运行（或推送触发）`Deploy to GitHub Pages`，等 build 和 deploy 都成功

### 3. Cloudflare DNS 记录（Add record）

域名 Active 后，在 Cloudflare → `jl0.cc.cd` → **DNS → Records** 添加：

| Type | Name | Target | Proxy status | TTL |
| --- | --- | --- | --- | --- |
| CNAME | `@` | `hf-origin.github.io` | **先 DNS only（灰云）** | Auto |

顺序很重要（旧文档 `cc站-建站技术文档.md` 6.1）：

1. 先保持灰云，等 GitHub Pages 证书 `1 of 3 → 3 of 3` 完成并勾选 **Enforce HTTPS**
2. 再把这条记录改成 **Proxied（橙云）**
3. Cloudflare **SSL/TLS → Overview** 选 **Full**（证书就绪后 Full (strict) 也可以）
4. **Caching → Configuration → Purge Everything**

证书没签完就开橙云会 502 / 卡在 1 of 3；之后也不要反复改 NS 或重存 GitHub 自定义域。

### 4. 部署 Worker（必须与 zone 在同一个 Cloudflare 账号）

```bash
npx wrangler whoami
npm run worker:deploy
```

如果 `whoami` 显示的账号不是拥有 `jl0.cc.cd` 的账号，需要切到那个账号再部署：

```bash
CLOUDFLARE_ACCOUNT_ID=<拥有zone的账号ID> npm run worker:deploy
```

部署成功后 `https://api.jl0.cc.cd` 的 DNS 记录与证书由 Cloudflare 自动创建。验证：

```bash
curl -s https://api.jl0.cc.cd/api/health   # {"ok":true}
curl -s https://api.jl0.cc.cd/api/site     # {"content":{...}}
```

接口：

| 方法 | 路径 | 返回 |
| --- | --- | --- |
| GET | `/api/site` | `{ content: SiteContent }` |
| GET | `/api/health` | `{ ok: true }` |
| GET | `/api/me` | `{ account: Account \| null }`（当前未接入认证，返回 `{ account: null }`） |

前端 workflow 的 `VITE_SITE_API_BASE` 已指向 `https://api.jl0.cc.cd`；即使 Worker 暂时没通，前端也会回退到内置静态数据（`FallbackSiteApi`），页面不会空白。

### 5. 验证

- 打开 `https://jl0.cc.cd/` 和 `https://jl0.cc.cd/#/u/zerobyte`
- `curl -sI https://jl0.cc.cd/ | grep -i "server: cloudflare"` 应看到 `server: cloudflare`
- 浏览器 Network 里 `https://api.jl0.cc.cd/api/site` 返回 200

### 本地 Worker 开发

```bash
npm run worker:dev      # 本地启动 Worker（wrangler dev）
npm run worker:check    # 干跑打包检查
```

让前端切到 Worker 的三种方式：workflow 里的 `VITE_SITE_API_BASE`（推荐）、部署 HTML 里加
`<meta name="site-api-base" content="https://api.jl0.cc.cd" />`、或设置
`window.__SITE_API_BASE__ = 'https://api.jl0.cc.cd'`。

`wrangler.toml` 里的 `ALLOWED_ORIGIN` 控制 CORS 来源，部署时改成自己的正式域名（或保持 `*`）。

## 未来扩展点

- **新页面**：在 `src/app/router.ts` 加路由分支 → `src/views/` 加视图 → `src/views/index.ts` 注册；侧栏项在 `src/components/layout.ts` 的 `NAV_ITEMS`。
- **新内容类型**：在 `src/shared/types.ts` 扩展类型与 `SiteContent`，Worker 与前端共用同一份类型。
- **填充真实作品 / 讨论**：在 `src/data/content.ts` 按 `Work` / `Discussion` 结构追加即可（`title`、`summary`、`tags`、`time` 均需提供 `zh` 与 `en` 两份文案）。
- **换数据源**：保持 `SiteApi` 接口不变，新增实现（D1 / KV / R2 / 第三方 CMS）并在 `createSiteApi()` 选择即可。
- **接后端读写 / 登录系统**：在 Worker 里加 `POST/PUT` 路由并复用 `json()` 与 CORS 头；`SessionApi` 与 `/api/me` 已经就位，认证完成后把逻辑账户填进去即可；前端接口扩展写在 `src/services/api.ts`。
- **持久化偏好**：`Settings` 是纯数据，可在有账号体系后同步到 Worker。
- **设计系统**：主题变量集中在 `src/styles/tokens.css`；图标集中在 `src/components/icons.ts`。
