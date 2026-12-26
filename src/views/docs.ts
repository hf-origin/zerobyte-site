import { escapeHtml } from '../lib/html';
import type { ViewContext, ViewResult } from './context';

const SDK_EXAMPLE = `<script src="https://jl0.cc.cd/works-bridge.js"></script>
<script>
  async function startGame() {
    const state = await ZerobyteWorks.ready;
    if (!state.loggedIn) {
      document.querySelector('#tip').textContent = '登录站点账号后可保存积分进度';
      return;
    }
    document.querySelector('#tip').textContent =
      '欢迎 ' + state.account.name + '，当前积分 ' + state.points;
  }

  // 消耗 10 积分（负数扣除，正数增加；每笔都必须填写原因）
  async function buyItem() {
    try {
      const state = await ZerobyteWorks.changePoints(-10, '游戏内兑换道具');
      console.log('最新积分：', state.points);
    } catch (error) {
      console.warn('积分变更失败：', error.message);
    }
  }

  // 账号或积分变化时自动同步
  const unsubscribe = ZerobyteWorks.onChange((state) => {
    console.log('状态更新', state);
  });

  startGame();
</script>`;

const RAW_PROTOCOL_EXAMPLE = `// 作品页（iframe 内）向父页面发送请求
window.parent.postMessage({
  type: 'zerobyte:works:request',
  source: 'zerobyte-works-sdk',
  id: 'request-1',
  method: 'points.get',
  params: {}
}, '*');

// 父页面会返回（这里仅展示协议；推荐直接使用 SDK）
// { type: 'zerobyte:works:response', source: 'zerobyte:works:host',
//   id: 'request-1', ok: true, result: 35 }

// 父页面推送状态更新
// { type: 'zerobyte:works:event', source: 'zerobyte:works:host',
//   event: 'state', data: { loggedIn: true, account: {...}, points: 35 } }`;

const SAVE_LEADERBOARD_EXAMPLE = `const state = await ZerobyteWorks.ready;
if (!state.loggedIn) {
  await ZerobyteWorks.openLogin(); // 跳到站点登录，登录后回到当前作品
} else {
  const save = await ZerobyteWorks.getSave(); // 不传 workId 即当前作品
  if (save.data) restoreGame(save.data);

  ZerobyteWorks.onSaveChange((next) => renderSave(next.data));
  await ZerobyteWorks.setSave({ level: 3, coins: 80 });

  const board = await ZerobyteWorks.getLeaderboard();
  console.log(board.entries, board.me);
  await ZerobyteWorks.submitScore(1200);
}`;

const THEME_EXAMPLE = `{
  "name": "晨雾蓝",
  "nameEn": "Morning Mist",
  "description": "淡蓝白底、柔和边框的清爽主题。",
  "price": 30,
  "background": "dots",
  "headingFont": "sans",
  "bodyFont": "sans",
  "cardStyle": "default",
  "iconSet": "line",
  "icons": {
    "home": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 11 12 4l8 7v9h-5v-6H9v6H4Z' fill='none' stroke='currentColor' stroke-width='2'/></svg>"
  },
  "radius": 14,
  "light": {
    "bg": "#f4f7fd", "surface": "#ffffff", "text": "#1b2433",
    "accent": "#3b6ef5", "border": "#dce4f2"
  },
  "dark": {
    "bg": "#0d1320", "surface": "#151e30", "text": "#eaf0ff",
    "accent": "#8ea8ff", "border": "#26334d"
  }
}`;

export function renderWorksBridgeDoc(ctx: ViewContext): ViewResult {
  const { t } = ctx;
  return {
    title: t('docs.worksBridgeTitle'),
    html: `<a class="back-link" href="#/works">${escapeHtml(t('docs.backToWorks'))}</a>
      <div class="page-head">
        <h1 class="page-title">${escapeHtml(t('docs.worksBridgeTitle'))}</h1>
        <div class="page-actions">
          <a class="text-link" href="#/docs">${escapeHtml(t('docs.backToDocs'))}</a>
          <a class="text-link" href="#/works/new">${escapeHtml(t('works.publish'))}</a>
          <a class="text-link" href="#/works/mine">${escapeHtml(t('works.myWorks'))}</a>
        </div>
      </div>
      <p class="field-hint doc-agent-links">AI Agent 直读：<a class="text-link" href="/docs/works-bridge-api.md">Markdown 原文</a><a class="text-link" href="/docs/index.json">${escapeHtml(t('docs.agentIndex'))}</a><a class="text-link" href="/llms.txt">llms.txt</a></p>
      <p class="section-hint">本文档面向上传网站作品（.zip / 单文件 .html）的开发者。作品运行在独立预览域名的 iframe 中，通过父页面的作品桥接读取当前站点账号、积分，并在允许的情况下变更积分。作品接口只在作品已通过审核、且在站点作品详情页或「新窗口游玩」页面（<code>#/works/&lt;id&gt;/play</code>）预览时可用；直接打开预览资源地址时没有父页面桥接。</p>

      <section class="doc-section card">
        <h2 class="section-title">1. 快速开始</h2>
        <p>在作品的 HTML 中引入站点提供的 SDK（使用站点当前域名；正式环境为 <code>https://jl0.cc.cd/works-bridge.js</code>）：</p>
        <pre><code>${escapeHtml(SDK_EXAMPLE)}</code></pre>
        <p class="field-hint">SDK 会在 iframe 内暴露全局对象 <code>ZerobyteWorks</code>，自动与父页面完成握手和消息转发。页面必须在 iframe 中运行，否则接口调用会失败或等待超时。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">2. SDK 方法</h2>
        <div class="doc-table-wrap"><table class="doc-table">
          <thead><tr><th>方法 / 属性</th><th>返回值</th><th>说明</th></tr></thead>
          <tbody>
            <tr><td><code>ZerobyteWorks.ready</code></td><td><code>Promise&lt;State&gt;</code></td><td>父页面准备好后返回当前账号与积分状态；首次加载时等待它最方便。</td></tr>
            <tr><td><code>getState()</code></td><td><code>Promise&lt;State&gt;</code></td><td>重新读取完整状态：<code>{ loggedIn, account, points }</code>。</td></tr>
            <tr><td><code>getAccount()</code></td><td><code>Promise&lt;Account | null&gt;</code></td><td>读取登录账号；未登录返回 <code>null</code>。</td></tr>
            <tr><td><code>getPoints()</code></td><td><code>Promise&lt;number | null&gt;</code></td><td>读取当前可用积分；未登录返回 <code>null</code>。</td></tr>
            <tr><td><code>changePoints(delta, reason)</code></td><td><code>Promise&lt;State&gt;</code></td><td>变更当前登录用户的积分。<code>delta</code> 为正数增加、负数扣除；<code>reason</code> 必填。成功后返回最新状态，并自动推送给 <code>onChange</code>。</td></tr>
            <tr><td><code>onChange(callback)</code></td><td><code>() =&gt; void</code></td><td>订阅账号/积分状态更新，返回取消订阅函数。已有状态时会立即回调一次。</td></tr>
            <tr><td><code>getSave(workId?)</code></td><td><code>Promise&lt;Save&gt;</code></td><td>读取当前登录账号在指定作品（缺省为当前作品）下的云存档：<code>{ data, updatedAt }</code>；没有存档时两者为 <code>null</code>。</td></tr>
            <tr><td><code>setSave(data, workId?)</code></td><td><code>Promise&lt;Save&gt;</code></td><td>写入或覆盖云存档并返回最新存档；可选 <code>workId</code> 指定其他已开放作品。上限 64 KB JSON；成功后推送 <code>onSaveChange</code> 事件。</td></tr>
            <tr><td><code>onSaveChange(callback, workId?)</code></td><td><code>() =&gt; void</code></td><td>订阅云存档变更，回调参数为 <code>{ data, updatedAt }</code>；可选 <code>workId</code> 只监听指定作品；返回取消订阅函数。</td></tr>
            <tr><td><code>openLogin()</code></td><td><code>Promise&lt;{ loggedIn, redirecting }&gt;</code></td><td>可选功能：未登录时让站点页面跳到登录页，登录成功后自动回到当前作品详情页；已登录时直接返回。</td></tr>
            <tr><td><code>getLeaderboard(workId?, limit?)</code></td><td><code>Promise&lt;Leaderboard&gt;</code></td><td>读取排行榜：<code>{ entries, me }</code>；按分数从高到低（同分先达到者在前），<code>limit</code> 默认 50、最大 100。</td></tr>
            <tr><td><code>submitScore(score, workId?)</code></td><td><code>Promise&lt;Leaderboard&gt;</code></td><td>提交分数；每个账号只保留最高分（更高分才会更新），返回最新排行榜。</td></tr>
          </tbody>
        </table></div>
        <h3 class="settings-subhead-title">State 结构</h3>
        <pre><code>{
  "loggedIn": true,
  "account": {
    "id": "8c5a1b2c-3d4e-5f60-7a8b-9c0d1e2f3a4b",
    "handle": "zhangyu123",
    "name": "张宇",
    "role": "developer",   // owner | admin | developer | member | banned
    "isOwner": false
  },
  "points": 35
}</code></pre>
        <p class="field-hint">未登录时：<code>{ loggedIn: false, account: null, points: null }</code>。出于隐私，接口不会返回邮箱等敏感信息。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">3. 积分变更规则与限制</h2>
        <ul class="doc-list">
          <li>只有当前登录且未被封禁的站点用户才能变更积分，接口只操作当前用户自己的积分。</li>
          <li>作品必须已通过站长/管理员审核并在作品详情页的预览 iframe 中运行；未登录时 <code>changePoints</code> 会报错。</li>
          <li><code>delta</code> 必须是非零整数，单次绝对值不超过 <strong>500</strong>；<code>reason</code> 必填（最多 100 字符），用于审计记录。</li>
          <li>每个用户在同一作品下，每个 UTC 自然日内所有积分变更的绝对值之和不超过 <strong>1000</strong>。</li>
          <li>扣除积分时不能把可用积分扣成负数，否则返回「积分不足」。</li>
          <li>每次成功变更都会写入积分变更日志，并计入站点可用积分（与签到积分、主题分成、主题消费统一结算）。</li>
          <li>积分变更不会自动重试；如需重试请由作品自行决定并在界面上提示用户，避免重复扣分或加分的语义风险。</li>
        </ul>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">4. 云存档与排行榜（目前仅限站长作为作者的作品）</h2>
        <p>云存档和排行榜接口目前只对<strong>站长作为作者（作者账号权限组为 owner）的作品</strong>开放；非站长作者的作品调用会收到 403「该作品暂未开放云存档/排行榜权限（目前仅限站长作为作者的作品）」。在站长作品内，<strong>所有登录用户</strong>都可以保存/读取自己的云存档、提交排行榜分数并读取排行榜（排行榜 GET 公开可读，未登录时 <code>me</code> 为 <code>null</code>；云存档需登录）。作品本身仍需已通过审核且使用了作品接口；后续可以用同样方式放开更多作品。账号的 <code>account.id</code> 与 <code>openLogin()</code> 对所有作品接口开放。</p>
        <ul class="doc-list">
          <li><strong>账号 id：</strong><code>state.account.id</code> / <code>getAccount().id</code> 为站点账号（user id）；未登录时账号为 <code>null</code>。</li>
          <li><strong>可选 workId：</strong><code>getSave(workId?)</code>、<code>setSave(data, workId?)</code>、<code>onSaveChange(callback, workId?)</code>、<code>getLeaderboard(workId?, limit?)</code>、<code>submitScore(score, workId?)</code> 都接受可选的 <code>workId</code>；省略时使用当前作品。传入其他作品 id 时，该作品也必须是已通过审核、使用接口且为站长作为作者的作品。</li>
          <li><strong>云存档：</strong>每个作品、每个登录账号保存一份 JSON 文档；没有存档时 <code>getSave()</code> 返回 <code>{ data: null, updatedAt: null }</code>。存档数据上限 <strong>64 KB</strong>，调用 <code>setSave</code> 全量覆盖并返回最新存档；写入成功后会向当前作品的 <code>onSaveChange</code> 订阅者推送 <code>{ data, updatedAt }</code>。只保存/读取当前登录用户自己的存档；未登录返回 401。</li>
          <li><strong>排行榜：</strong><code>submitScore(score)</code> 需登录，只保留当前账号的最高分（更高分才更新）；<code>getLeaderboard()</code> 公开可读，按分数从高到低返回（同分先达到者在前），默认前 50 条、最多 100 条；<code>me</code> 为当前账号的排名信息，未上榜或未登录为 <code>null</code>。分数需为有限数字；被封禁账号不能写入存档或提交分数。</li>
          <li><strong>openLogin：</strong>未登录时调用会保存当前作品地址并跳转站点登录页，登录（或注册）成功后自动回到当前作品详情页；已登录时直接返回 <code>{ loggedIn: true, redirecting: false }</code>。</li>
        </ul>
        <pre><code>${escapeHtml(SAVE_LEADERBOARD_EXAMPLE)}</code></pre>
        <p class="field-hint">存档内容仅作为数据存取，不会被执行或渲染；请勿保存密码、令牌等敏感信息。作品被删除时站点会清理其云存档与排行榜记录。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">5. 提交审核与代码自动检查</h2>
        <ol class="doc-list">
          <li>上传或替换网站时，程序会自动扫描压缩包内的 HTML / JS / JSON / CSS / SVG 等文本文件（单文件不超过 1 MB），查找以下接口使用痕迹：<code>ZerobyteWorks</code>、<code>zerobyte:works:*</code> 协议消息、<code>works-bridge.js</code> 脚本引用。</li>
          <li>如果发现接口使用痕迹，作品不会直接发布，而是进入「待审核」状态；上传表单中的「作品接口使用情况及用处」必须填写，否则上传会被拒绝并删除已上传文件。</li>
          <li>站点会保存并展示扫描结果（文件、行号、代码片段）和用途说明；站长/管理员在管理页「作品接口审核」中查看并选择「通过发布」或「驳回」。</li>
          <li>审核通过后作品才出现在作品列表和公开详情页，作品接口才会对该作品开放；被驳回的作品可在「我的作品」中看到审核备注，修改用途说明或替换网站后会重新进入审核流程。</li>
          <li>未使用这些接口的作品保持原有流程，直接发布、无需接口审核。</li>
        </ol>
        <p class="field-hint">接口审核只针对使用作品接口的作品；自动扫描不能替代人工审核，故意混淆接口调用或不填写用途说明可能导致审核驳回。手动预览目录（<code>previews/&lt;目录名&gt;/</code>）中的作品不经过上传扫描，也不开放作品接口。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">6. 原始 postMessage 协议（可选）</h2>
        <p>不想使用 SDK 时，可以直接实现下面的消息协议。父页面只在作品 iframe 预览中响应，并校验消息来源。推荐仍使用 SDK，避免握手顺序与错误处理问题。</p>
        <pre><code>${escapeHtml(RAW_PROTOCOL_EXAMPLE)}</code></pre>
        <div class="doc-table-wrap"><table class="doc-table">
          <thead><tr><th>method</th><th>params</th><th>result</th></tr></thead>
          <tbody>
            <tr><td><code>state.get</code></td><td>无</td><td><code>State</code></td></tr>
            <tr><td><code>account.get</code></td><td>无</td><td><code>Account | null</code></td></tr>
            <tr><td><code>points.get</code></td><td>无</td><td><code>number | null</code></td></tr>
            <tr><td><code>points.change</code></td><td><code>{ delta, reason }</code></td><td><code>State</code></td></tr>
          </tbody>
        </table></div>
        <p class="field-hint">父页面在 iframe 加载完成后发送 <code>zerobyte:works:ready</code>；作品也可以发送 <code>zerobyte:works:hello</code> 触发父页面就绪。请求必须带唯一 <code>id</code>，响应通过相同 <code>id</code> 匹配。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">7. 站点 API（供站点前端 / 审核页使用）</h2>
        <div class="doc-table-wrap"><table class="doc-table">
          <thead><tr><th>接口</th><th>权限</th><th>说明</th></tr></thead>
          <tbody>
            <tr><td><code>GET /api/works/:id/bridge/state</code></td><td>公开</td><td>返回作品桥接状态；未登录或封禁返回 <code>loggedIn:false</code>。仅已通过审核且使用接口的作品可用。</td></tr>
            <tr><td><code>POST /api/works/:id/bridge/points</code></td><td>登录用户</td><td><code>{ delta, reason }</code> → <code>{ delta, state }</code>；校验规则见第 3 节。</td></tr>
            <tr><td><code>GET /api/works/:id/bridge/save</code></td><td>登录用户；仅限站长作为作者的作品</td><td>读取当前登录用户在该作品的云存档，返回 <code>{ save: { data, updatedAt } }</code>；未登录 401，非站长作者作品 403。</td></tr>
            <tr><td><code>POST /api/works/:id/bridge/save</code></td><td>登录用户；仅限站长作为作者的作品</td><td><code>{ data }</code> → <code>{ save }</code>；只写当前登录用户自己的存档；全量覆盖，JSON 上限 64 KB。</td></tr>
            <tr><td><code>GET /api/works/:id/bridge/leaderboard</code></td><td>公开；仅限站长作为作者的作品</td><td><code>?limit=50</code> → <code>{ leaderboard: { entries, me } }</code>；未登录时 <code>me</code> 为 <code>null</code>；limit 1–100。</td></tr>
            <tr><td><code>POST /api/works/:id/bridge/leaderboard</code></td><td>登录用户；仅限站长作为作者的作品</td><td><code>{ score }</code> → <code>{ leaderboard }</code>；每个账号保留最高分。</td></tr>
            <tr><td><code>GET /api/works/mine</code></td><td>开发者及以上</td><td>当前账号的全部作品（含待审核/已驳回）。</td></tr>
            <tr><td><code>GET /api/works/reviews</code></td><td>管理员/站长</td><td>待审核与已驳回的作品列表，包含用途、扫描结果和审核备注。</td></tr>
            <tr><td><code>POST /api/works/:id/review</code></td><td>管理员/站长</td><td><code>{ status: 'approved' | 'rejected', note? }</code> → 审核结果。</td></tr>
          </tbody>
        </table></div>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">8. 常见问题</h2>
        <ul class="doc-list">
          <li><strong>作品接口返回超时或失败？</strong> 确认作品是在站点作品详情页的 iframe 中打开，且作品已通过审核；在新窗口直接打开预览地址、本地双击 HTML 都不具备父页面。</li>
          <li><strong>未登录用户能做什么？</strong> 可以调用 <code>getState/getAccount/getPoints</code>，得到 <code>loggedIn:false</code> / <code>null</code>；不能调用 <code>changePoints</code>。</li>
          <li><strong>为什么我的作品没有直接发布？</strong> 代码中检测到了作品接口调用，需要补充用途说明并等待站长/管理员审核。</li>
          <li><strong>为什么云存档 / 排行榜返回 403？</strong> 目前这两组接口只对站长作为作者的作品开放；非站长作者的作品调用会收到 403「该作品暂未开放云存档/排行榜权限（目前仅限站长作为作者的作品）」。站长作品内所有登录用户都可以使用云存档并提交排行榜分数。</li>
          <li><strong>如何修改用途或重新提交？</strong> 在「我的作品」中更新作品信息、修改用途说明或重新上传网站；被驳回的作品修改用途后会回到待审核。</li>
        </ul>
      </section>`,
  };
}

export function renderDocsIndex(ctx: ViewContext): ViewResult {
  const { t } = ctx;
  return {
    title: t('docs.indexTitle'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('docs.indexTitle'))}</h1>
        <div class="page-actions">
          <a class="text-link" href="/docs/index.md">Markdown 索引</a>
          <a class="text-link" href="/docs/index.json">index.json</a>
          <a class="text-link" href="/llms.txt">llms.txt</a>
        </div>
      </div>
      <p class="section-hint">所有技术文档均提供纯 Markdown / JSON 原文地址，AI Agent 可直接 HTTP GET 读取，无需 JavaScript 或登录。站点内页面是同一内容的阅读版；Agent 建议先读 <code>/llms.txt</code> 或 <code>/docs/index.json</code>。</p>
      <div class="doc-index-grid">
        <article class="doc-index-card card">
          <h2 class="section-title">${escapeHtml(t('docs.themeAuthoringTitle'))}</h2>
          <p class="field-hint">主题包 JSON 字段、配色、背景 URL/SVG、主题标志、字体、卡片风格、图标集、自定义图标、校验、提交审核与主题 API。</p>
          <div class="doc-index-links">
            <a class="text-link" href="/docs/theme-authoring.md">Markdown 原文</a>
            <a class="text-link" href="/docs/theme-authoring.schema.json">JSON Schema</a>
            <a class="text-link" href="#/docs/theme-authoring">在线页面</a>
          </div>
        </article>
        <article class="doc-index-card card">
          <h2 class="section-title">${escapeHtml(t('docs.worksBridgeTitle'))}</h2>
          <p class="field-hint">ZerobyteWorks SDK：账号、积分、云存档、排行榜、openLogin、postMessage 协议、代码扫描与作品接口审核。</p>
          <div class="doc-index-links">
            <a class="text-link" href="/docs/works-bridge-api.md">Markdown 原文</a>
            <a class="text-link" href="#/docs/works-bridge">在线页面</a>
          </div>
        </article>
      </div>`,
  };
}

export function renderThemeAuthoringDoc(ctx: ViewContext): ViewResult {
  const { t } = ctx;
  return {
    title: t('docs.themeAuthoringTitle'),
    html: `<a class="back-link" href="#/docs">${escapeHtml(t('docs.backToDocs'))}</a>
      <div class="page-head">
        <h1 class="page-title">${escapeHtml(t('docs.themeAuthoringTitle'))}</h1>
        <div class="page-actions">
          <a class="text-link" href="/docs/theme-authoring.md">Markdown 原文</a>
          <a class="text-link" href="/docs/theme-authoring.schema.json">JSON Schema</a>
          <a class="text-link" href="/docs/index.json">${escapeHtml(t('docs.agentIndex'))}</a>
        </div>
      </div>
      <p class="section-hint">本文档面向为惊澜站点编写主题包的开发者与 AI Agent。主题包是一个 JSON 对象，通过投稿页提交后进入待审核，由站长/管理员审核后进入商店。完整字段、限制与示例以 <code>/docs/theme-authoring.md</code> 和 <code>/docs/theme-authoring.schema.json</code> 为准（纯文本，可直接读取）。</p>

      <section class="doc-section card">
        <h2 class="section-title">1. 提交流程与审核</h2>
        <ol class="doc-list">
          <li>登录后在 <a class="text-link" href="#/themes">投稿主题</a> 粘贴主题包 JSON，提交到 <code>POST /api/theme-submissions</code>（请求体 <code>{ "format": "&lt;JSON 字符串&gt;" }</code>）。</li>
          <li>提交后状态为 <code>pending</code>；站长/管理员在管理页「主题投稿审核」中通过（<code>approved</code>）或驳回（<code>rejected</code>）。</li>
          <li>通过后进入 <code>/api/themes</code> 与商店；其他用户购买时，投稿者获得实际支付价格的 70% 作为积分分成（向下取整）。</li>
          <li>已上架主题可由主题所有者、管理员或站长下架（<code>POST /api/theme-submissions/:id/delist</code> → <code>delisted</code>）；管理员/站长可重新审核上架。</li>
          <li>商店、审核卡片和「我的投稿」都可点击「预览主题」，地址为 <code>#/themes/preview/&lt;主题 id&gt;</code>，预览不会修改本地设置。</li>
        </ol>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">2. 顶层字段</h2>
        <div class="doc-table-wrap"><table class="doc-table">
          <thead><tr><th>字段</th><th>类型</th><th>必填</th><th>约束</th></tr></thead>
          <tbody>
            <tr><td><code>name</code></td><td>string</td><td>是</td><td>中文名称，1–40 字符</td></tr>
            <tr><td><code>nameEn</code></td><td>string</td><td>否</td><td>英文名称，最多 60 字符</td></tr>
            <tr><td><code>description</code></td><td>string</td><td>是</td><td>中文描述，1–200 字符</td></tr>
            <tr><td><code>descriptionEn</code></td><td>string</td><td>否</td><td>英文描述，最多 300 字符</td></tr>
            <tr><td><code>price</code></td><td>integer</td><td>是</td><td>积分价格，1–500 的整数（投稿主题不允许 0）</td></tr>
            <tr><td><code>light</code> / <code>dark</code></td><td>object</td><td>是</td><td>浅色/深色配色，见第 3 节</td></tr>
            <tr><td><code>background</code></td><td>string | object</td><td>否</td><td>预设、URL 图片或内联 SVG；缺省 <code>plain</code></td></tr>
            <tr><td><code>logo</code></td><td>string | object</td><td>否</td><td>主题标志（URL/SVG）；显示在主题卡片/预览，不替换网站 logo</td></tr>
            <tr><td><code>headingFont</code> / <code>bodyFont</code></td><td>string</td><td>否</td><td><code>sans</code> / <code>serif</code> / <code>mono</code>，缺省 <code>sans</code></td></tr>
            <tr><td><code>cardStyle</code></td><td>string</td><td>否</td><td><code>default</code> / <code>flat</code> / <code>outline</code> / <code>glass</code>，缺省 <code>default</code></td></tr>
            <tr><td><code>iconSet</code></td><td>string</td><td>否</td><td><code>line</code> / <code>pixel</code> / <code>christmas</code> / <code>newyear</code>，缺省 <code>line</code></td></tr>
            <tr><td><code>icons</code></td><td>object</td><td>否</td><td>图标名 → 内联 SVG；可覆盖任意内置图标（最多 16 个），单个 SVG 最长 12000 字符，必须以 <code>&lt;svg</code> 开头、<code>&lt;/svg&gt;</code> 结尾，拒绝脚本、事件属性、外链和危险内容</td></tr>
            <tr><td><code>radius</code></td><td>number</td><td>否</td><td>0–32，缺省 14（四舍五入取整）</td></tr>
          </tbody>
        </table></div>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">3. 配色</h2>
        <p><code>light</code> 与 <code>dark</code> 都必须包含 5 个必填颜色，格式为 <code>#rrggbb</code>：<code>bg</code>、<code>surface</code>、<code>text</code>、<code>accent</code>、<code>border</code>。</p>
        <p>可选颜色：<code>sidebarBg</code>（默认 <code>surface</code>）、<code>textSub</code> / <code>textMuted</code>（自动混合）、<code>onAccent</code>（自动对比色）、<code>toggleOff</code>（默认 <code>border</code>）；一旦提供也必须是 6 位十六进制。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">4. 背景与主题标志</h2>
        <ul class="doc-list">
          <li><strong>background</strong>：<code>"plain" | "dots" | "grid" | "aurora"</code>，或 <code>{ "type": "preset", "value": "dots" }</code>，或 <code>{ "type": "url", "value": "https://…", "size": "cover|contain|auto", "repeat": false }</code>，或 <code>{ "type": "svg", "value": "&lt;svg…&gt;", "size": "auto", "repeat": true }</code>。</li>
          <li><strong>logo</strong>：<code>{ "type": "url" | "svg", "value": "…" }</code>（也接受字符串 URL）。只显示在主题卡片、缩略图和预览页，<strong>不替换网站左上角 logo</strong>。</li>
          <li>URL 仅允许 <code>http://</code> / <code>https://</code>，最长 1000 字符；SVG 最长 120000 字符，必须以 <code>&lt;svg</code> 开头（或 XML 声明后接 <code>&lt;svg</code>），拒绝 <code>&lt;script</code>、<code>javascript:</code>、<code>on…=</code> 事件属性。</li>
          <li><code>size</code> 默认 <code>cover</code>，<code>repeat</code> 默认 <code>false</code>。</li>
        </ul>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">5. 自定义图标（icons）</h2>
        <p><code>icons</code> 是一个对象，键为图标名，值为内联 SVG；未列出的图标继续使用 <code>iconSet</code> 当前图标集。</p>
        <p>可用图标名：<code>home</code>（首页）、<code>bell</code>（公告/通知）、<code>folder</code>（作品/文件夹）、<code>comments</code>（讨论）、<code>ticket</code>（工单）、<code>store</code>（商店）、<code>card</code>（个人主页/名片）、<code>gear</code>（设置）、<code>shield</code>（管理）、<code>code</code>、<code>star</code>、<code>arrow</code>、<code>back</code>、<code>lock</code>、<code>palette</code>、<code>globe</code>。</p>
        <ul class="doc-list">
          <li>每个 SVG 最长 12000 字符，必须是一个完整的 <code>&lt;svg ...&gt;...&lt;/svg&gt;</code>；建议使用 <code>viewBox="0 0 24 24"</code>，图标大小由站点统一缩放。</li>
          <li>拒绝 <code>&lt;script&gt;</code>、<code>on…=</code> 事件属性、<code>javascript:</code>、<code>&lt;style&gt;</code>、<code>&lt;foreignObject&gt;</code>、<code>&lt;iframe&gt;</code> 和外部 href。</li>
          <li>覆盖按图标名全站生效（包括侧边栏、空状态、个人主页统计、作品可选图标等）；例如覆盖 <code>folder</code> 会同时影响侧边栏“作品”和作品图标选项中的“文件夹”。</li>
        </ul>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">6. 示例（最小可用）</h2>
        <pre><code>${escapeHtml(THEME_EXAMPLE)}</code></pre>
        <p class="field-hint">完整示例（SVG 背景与标志、URL 资源、全部可选字段）见 Markdown 文档第 7 节；建议用 JSON Schema 做静态校验。</p>
      </section>

      <section class="doc-section card">
        <h2 class="section-title">7. 提交限制与主题 API</h2>
        <ul class="doc-list">
          <li><code>format</code> 为 JSON 字符串，最长 300000 字符；必须是合法 JSON（不能有注释/尾随逗号）。</li>
          <li>校验失败返回 HTTP 400，提示通常为「主题格式不正确，请检查名称、描述、价格和颜色字段」；其他错误包括「JSON 格式不正确」「主题包内容过长」。</li>
          <li><code>GET /api/themes</code>：公开主题目录（内置主题 + 已通过审核的用户主题，含优惠后价格与 <code>spec</code>）。</li>
          <li><code>POST /api/theme-submissions</code>：登录用户提交 <code>{ format }</code>；<code>GET /api/theme-submissions?scope=mine|all</code> 查看投稿。</li>
          <li><code>POST /api/theme-submissions/:id/review</code>：管理员/站长审核 <code>{ status: "approved" | "rejected", note? }</code>。</li>
          <li><code>POST /api/theme-submissions/:id/delist</code>：管理员/站长/主题所有者下架已上架主题。</li>
        </ul>
      </section>
      <p class="field-hint doc-agent-links">AI Agent 直读：<a class="text-link" href="/docs/theme-authoring.md">/docs/theme-authoring.md</a><a class="text-link" href="/docs/theme-authoring.schema.json">/docs/theme-authoring.schema.json</a><a class="text-link" href="/docs/index.json">/docs/index.json</a><a class="text-link" href="/llms.txt">/llms.txt</a></p>`,
  };
}
