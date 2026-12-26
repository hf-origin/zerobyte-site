# 主题编写技术文档

本文档面向为惊澜站点编写主题包的开发者与 AI Agent。主题包是一个 JSON 对象；通过「投稿主题」（`#/themes`）提交后进入待审核，由站长/管理员审核通过后进入商店。

> AI Agent 直读：本文档的纯文本地址为 `https://jl0.cc.cd/docs/theme-authoring.md`，对应的 JSON Schema 为 `https://jl0.cc.cd/docs/theme-authoring.schema.json`，全部技术文档清单为 `https://jl0.cc.cd/docs/index.json`，站点级索引为 `https://jl0.cc.cd/llms.txt`。这些文件不依赖 JavaScript，可直接 HTTP GET。

## 1. 提交流程

1. 登录站点后打开 `#/themes`，在「主题包（JSON）」中粘贴主题包，点击提交。
2. 提交接口：`POST /api/theme-submissions`，请求体 `{ "format": "<主题包 JSON 字符串>" }`。
3. 提交后状态为 `pending`（待审核）；管理员/站长在管理页「主题投稿审核」中通过（`approved`）或驳回（`rejected`）。
4. 通过后主题进入公开目录 `/api/themes` 与商店；其他用户购买时，投稿者获得实际支付价格（优惠后）的 70% 作为积分分成（向下取整）。
5. 已上架主题可由主题所有者、管理员或站长下架（状态 `delisted`），从公开目录移除；管理员/站长可重新审核上架。
6. 可在商店卡片、投稿审核卡片或「我的投稿」点击「预览主题」，进入 `#/themes/preview/<主题 id>`；预览不会修改本地设置。

## 2. 主题包顶层字段

| 字段 | 类型 | 必填 | 约束 |
| --- | --- | --- | --- |
| `name` | string | 是 | 中文名称，1–40 字符 |
| `nameEn` | string | 否 | 英文名称，最多 60 字符（缺省使用 `name`） |
| `description` | string | 是 | 中文描述，1–200 字符 |
| `descriptionEn` | string | 否 | 英文描述，最多 300 字符（缺省使用 `description`） |
| `price` | integer | 是 | 积分价格，1–500 的整数（投稿主题不允许 0） |
| `light` | object | 是 | 浅色配色，见第 3 节 |
| `dark` | object | 是 | 深色配色，见第 3 节 |
| `background` | string \| object | 否 | 背景纹理、URL 背景图或内联 SVG；缺省 `plain`，见第 4 节 |
| `logo` | string \| object | 否 | 主题标志（URL 或内联 SVG）；显示在主题卡片/预览页，不替换网站 logo，见第 5 节 |
| `headingFont` | string | 否 | `sans` / `serif` / `mono`，缺省 `sans` |
| `bodyFont` | string | 否 | `sans` / `serif` / `mono`，缺省 `sans` |
| `cardStyle` | string | 否 | `default` / `flat` / `outline` / `glass`，缺省 `default` |
| `iconSet` | string | 否 | `line` / `pixel` / `christmas` / `newyear`，缺省 `line` |
| `icons` | object | 否 | 图标名 → 内联 SVG；可覆盖任意内置图标（最多 16 个），单个 SVG 最长 12000 字符，需为安全 `<svg>...</svg>`，见第 5 节 |
| `radius` | number | 否 | 卡片圆角 0–32，缺省 14（会四舍五入为整数） |

顶层多余字段会被忽略；类型不正确或约束不满足会导致整个主题包校验失败。

## 3. 配色 `light` / `dark`

每个配色对象都必须包含 5 个必填颜色，均为 `#rrggbb` 格式（6 位十六进制）：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `bg` | 是 | 页面背景 |
| `surface` | 是 | 卡片/面板背景 |
| `text` | 是 | 主要文字 |
| `accent` | 是 | 强调色/按钮色 |
| `border` | 是 | 边框与分隔线 |

可选颜色（缺省时由必填颜色推导；一旦提供必须是 `#rrggbb`）：

| 字段 | 缺省行为 |
| --- | --- |
| `sidebarBg` | 取 `surface` |
| `textSub` | 从 `text` 与 `surface` 自动混合 |
| `textMuted` | 从 `text` 与 `surface` 自动混合 |
| `onAccent` | 根据 `accent` 自动选择对比色 |
| `toggleOff` | 取 `border` |

`light` 与 `dark` 都必须通过校验；不要只提供其中一套。

## 4. 背景 `background`

支持的写法（任选一种）：

1. 旧式字符串简写：`"plain"`、`"dots"`、`"grid"`、`"aurora"`。
2. 显式预设：`{ "type": "preset", "value": "dots" }`。
3. 远程图片 URL：
   ```json
   { "type": "url", "value": "https://example.com/background.png", "size": "cover", "repeat": false }
   ```
4. 内联 SVG：
   ```json
   {
     "type": "svg",
     "value": "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><circle cx='8' cy='8' r='3' fill='#c8262e' fill-opacity='.2'/></svg>",
     "size": "auto",
     "repeat": true
   }
   ```

图片/ SVG 选项说明：

| 字段 | 取值 | 默认 |
| --- | --- | --- |
| `type` | `url`（远程图片）或 `svg`（内联 SVG） | 必填 |
| `value` | URL 或 SVG 字符串 | 必填 |
| `size` | `cover` / `contain` / `auto` | `cover` |
| `repeat` | boolean | `false` |

校验规则：

- `url` 仅允许 `http://` 或 `https://`，长度不超过 1000 字符；禁止 `javascript:`、`data:` 等协议。
- `svg` 长度不超过 120000 字符；必须以 `<svg` 开头（或 XML 声明后接 `<svg`）；拒绝包含 `<script`、`javascript:`、`on…=` 事件属性的内容。
- 背景作为图片/SVG 渲染，不会作为 HTML 执行；但请勿提交来源不可信的远程 URL。

## 5. 主题标志 `logo`

主题标志是**主题自己的徽标**，显示在主题卡片、缩略图与预览页，**不会替换网站左上角的品牌 logo**。

写法：

```json
{
  "logo": {
    "type": "svg",
    "value": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='28' fill='#c8262e'/></svg>"
  }
}
```

- 对象形式：`{ "type": "url" | "svg", "value": "…" }`，URL/SVG 校验规则与背景相同。
- 也接受字符串简写（视为 `type: "url"` 的图片地址）。
- 可省略；省略时主题卡片只显示配色缩略图。
- 建议使用正方形、透明背景的 SVG，`viewBox` 设为 `0 0 64 64`。

## 6. 字体、卡片与图标

- `headingFont`：标题字体，`sans`（无衬线）、`serif`（衬线）、`mono`（等宽）。
- `bodyFont`：正文字体，`sans`、`serif`、`mono`。
- `cardStyle`：
  - `default`：站点默认卡片（阴影/中性表面）
  - `flat`：无阴影扁平卡片
  - `outline`：无阴影、加粗边框卡片
  - `glass`：半透明毛玻璃卡片（`backdrop-filter: blur`）
- `iconSet`：
  - `line`：线性图标
  - `pixel`：像素图标
  - `christmas`：圣诞图标集（侧边栏导航图标会换成圣诞风格，例如礼物盒、雪花、小屋等）
  - `newyear`：新年图标集（线性图标带金色星火装饰，适合新年/喜迎2027主题）
- `icons`：可选对象，覆盖图标集中的同名图标；键为图标名，值为内联 SVG。可用图标名：`home`、`folder`、`comments`、`card`、`gear`、`arrow`、`back`、`code`、`star`、`palette`、`globe`、`bell`、`lock`、`shield`、`store`、`ticket`。单个 SVG 最长 12000 字符，必须为完整 `<svg ...>...</svg>`，建议 `viewBox="0 0 24 24"`；拒绝脚本、事件属性、`javascript:`、`<style>`、`<foreignObject>`、`<iframe>` 和外部 href。未列出的图标继续使用 `iconSet`。
- `radius`：卡片圆角，0–32；建议使用整数。

## 7. 完整示例

### 7.1 最小可用主题

```json
{
  "name": "晨雾蓝",
  "nameEn": "Morning Mist",
  "description": "淡蓝白底、柔和边框的清爽主题。",
  "descriptionEn": "A calm pale-blue theme with soft borders.",
  "price": 30,
  "background": "dots",
  "headingFont": "sans",
  "iconSet": "line",
  "radius": 14,
  "light": {
    "bg": "#f4f7fd",
    "surface": "#ffffff",
    "text": "#1b2433",
    "accent": "#3b6ef5",
    "border": "#dce4f2"
  },
  "dark": {
    "bg": "#0d1320",
    "surface": "#151e30",
    "text": "#eaf0ff",
    "accent": "#8ea8ff",
    "border": "#26334d"
  }
}
```

### 7.2 使用 SVG 背景、标志与新字段

```json
{
  "name": "圣诞夜曲",
  "nameEn": "Christmas Night",
  "description": "暖红与松绿配色、雪花背景和圣诞徽标。",
  "descriptionEn": "Warm red and pine green with snowflakes and a festive emblem.",
  "price": 30,
  "background": {
    "type": "svg",
    "value": "<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><circle cx='8' cy='8' r='2' fill='#c8262e' fill-opacity='.2'/><circle cx='36' cy='30' r='2' fill='#2f7d4f' fill-opacity='.2'/></svg>",
    "size": "auto",
    "repeat": true
  },
  "logo": {
    "type": "svg",
    "value": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='28' fill='#1f5f45'/><path d='M32 20l8 14h-4l7 13H21l7-13h-4z' fill='#2f8b5e'/><rect x='29' y='47' width='6' height='6' fill='#b8322f'/></svg>"
  },
  "headingFont": "serif",
  "bodyFont": "sans",
  "cardStyle": "default",
  "iconSet": "christmas",
  "radius": 18,
  "light": {
    "bg": "#fff8f1",
    "surface": "#fffdf9",
    "text": "#2b1a18",
    "accent": "#c8262e",
    "border": "#f0d7c8",
    "sidebarBg": "#fff1e3",
    "textSub": "#6b4a43",
    "textMuted": "#9b7a70",
    "onAccent": "#ffffff",
    "toggleOff": "#efdcd0"
  },
  "dark": {
    "bg": "#191214",
    "surface": "#241a1d",
    "text": "#fff4ec",
    "accent": "#ff7770",
    "border": "#3d2b2e",
    "sidebarBg": "#1e1518",
    "textSub": "#e2c7b8",
    "textMuted": "#b09284",
    "onAccent": "#24100f",
    "toggleOff": "#3a2a2e"
  }
}
```

### 7.3 使用远程图片背景与标志

```json
{
  "name": "秋日暖阳",
  "description": "使用远程背景图与主题标志。",
  "price": 25,
  "background": {
    "type": "url",
    "value": "https://example.com/autumn-bg.webp",
    "size": "cover",
    "repeat": false
  },
  "logo": {
    "type": "url",
    "value": "https://example.com/autumn-logo.png"
  },
  "light": { "bg": "#fff8ee", "surface": "#fffdf8", "text": "#2c1c10", "accent": "#d8732c", "border": "#f0d8c0" },
  "dark": { "bg": "#1b130d", "surface": "#261b13", "text": "#fff3e6", "accent": "#ffae6b", "border": "#3d2a1d" }
}
```

## 8. 提交限制与错误

- 主题包以 JSON 字符串形式提交，`format` 最长 300000 字符。
- 常见校验错误会返回 HTTP 400 和提示「主题格式不正确，请检查名称、描述、价格和颜色字段」或「JSON 格式不正确」「主题包内容过长」。
- 价格必须为 1–500 的整数；颜色必须是 6 位十六进制；背景/标志资源类型与长度必须符合第 4、5 节。
- 名称/描述/标签等文本不能为空白；提交前请确保合法 JSON（不能有注释、尾随逗号）。

## 9. 主题相关 API

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/themes` | 公开 | 获取内置主题 + 已通过审核的用户主题目录（含优惠后价格、`spec`） |
| POST | `/api/theme-submissions` | 登录用户 | 提交主题包：`{ format }` → `{ submission }`，初始状态 `pending` |
| GET | `/api/theme-submissions?scope=mine` | 登录用户 | 查看自己的投稿（含状态、审核备注） |
| GET | `/api/theme-submissions?scope=all` | 管理员/站长 | 查看全部投稿 |
| POST | `/api/theme-submissions/:id/review` | 管理员/站长 | `{ status: "approved" \| "rejected", note? }` |
| POST | `/api/theme-submissions/:id/delist` | 管理员/站长/主题所有者 | 下架已上架主题；仅 `approved` 可下架 |

主题目录中的 `custom: true` 项包含 `spec`（已规范化的主题规格）；投稿响应中的 `status` 可能为 `pending`、`approved`、`rejected`、`delisted`。

## 10. AI Agent 读取说明

- 本文档：`https://jl0.cc.cd/docs/theme-authoring.md`（`text/markdown`，无 JS、无登录）
- JSON Schema：`https://jl0.cc.cd/docs/theme-authoring.schema.json`
- 文档索引（JSON）：`https://jl0.cc.cd/docs/index.json`
- 站点文档索引：`https://jl0.cc.cd/llms.txt`
- 作品接口文档：`https://jl0.cc.cd/docs/works-bridge-api.md`

建议 Agent 先读取 `index.json` 或 `llms.txt` 获取权威入口，再读取对应的 `.md` / `.json`；解析提交前用 JSON Schema 做静态校验，但最终仍需以服务端校验结果为准。
