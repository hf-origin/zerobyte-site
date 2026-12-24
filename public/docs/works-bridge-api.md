# 作品接口技术文档

本文档面向上传网站作品（`.zip` 或单文件 `.html`）的开发者。作品运行在独立预览域名的 iframe 中，通过站点页面提供的作品桥接读取当前账号、积分，并在允许的情况下变更积分。

> AI Agent 直读：本文档的纯文本地址为 `https://jl0.cc.cd/docs/works-bridge-api.md`；全部技术文档清单为 `https://jl0.cc.cd/docs/index.json`（JSON）与 `https://jl0.cc.cd/llms.txt`；主题编写文档为 `https://jl0.cc.cd/docs/theme-authoring.md`。文档不依赖 JavaScript，可直接 HTTP GET。

> 作品接口只在作品**已通过审核**且位于站点的作品详情页 iframe 预览或「新窗口游玩」页面（`#/works/<id>/play`）中时可用；这两种方式都由站点页面作为父页面提供桥接。直接打开预览资源地址（如 `sites.jl0.cc.cd/...` 或本地预览文件）时没有父页面桥接。

## 1. 快速开始

在作品 HTML 中引入站点提供的 SDK（正式环境为 `https://jl0.cc.cd/works-bridge.js`；本地开发使用站点当前域名 + `/works-bridge.js`）：

```html
<script src="https://jl0.cc.cd/works-bridge.js"></script>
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
</script>
```

## 2. SDK 方法

| 方法 / 属性 | 返回值 | 说明 |
| --- | --- | --- |
| `ZerobyteWorks.ready` | `Promise<State>` | 父页面准备好后返回当前账号与积分状态。 |
| `getState()` | `Promise<State>` | 重新读取完整状态。 |
| `getAccount()` | `Promise<Account \| null>` | 读取登录账号；未登录返回 `null`。 |
| `getPoints()` | `Promise<number \| null>` | 读取当前可用积分；未登录返回 `null`。 |
| `changePoints(delta, reason)` | `Promise<State>` | 变更当前登录用户的积分，成功后返回最新状态。 |
| `onChange(callback)` | `() => void` | 订阅账号/积分状态更新，返回取消订阅函数；已有状态时会立即回调一次。 |
| `getSave(workId?)` | `Promise<Save>` | 读取当前登录账号在指定作品（缺省当前作品）的云存档：`{ data, updatedAt }`；没有存档时两者为 `null`。 |
| `setSave(data, workId?)` | `Promise<Save>` | 写入或覆盖云存档并返回最新存档；上限 64 KB JSON；成功后推送 `onSaveChange` 事件。 |
| `onSaveChange(callback, workId?)` | `() => void` | 订阅云存档变更，回调 `{ data, updatedAt }`；可选 `workId` 只监听指定作品。 |
| `openLogin()` | `Promise<{ loggedIn, redirecting }>` | 未登录时跳到站点登录页，登录/注册成功后自动回到当前作品详情页。 |
| `getLeaderboard(workId?, limit?)` | `Promise<Leaderboard>` | 读取排行榜 `{ entries, me }`；默认前 50、最多 100。 |
| `submitScore(score, workId?)` | `Promise<Leaderboard>` | 提交分数，每个账号只保留最高分（更高分才更新）。 |

### State

```json
{
  "loggedIn": true,
  "account": {
    "id": "8c5a1b2c-3d4e-5f60-7a8b-9c0d1e2f3a4b",
    "handle": "zhangyu123",
    "name": "张宇",
    "role": "developer",
    "isOwner": false
  },
  "points": 35
}
```

- `role`：`owner` / `admin` / `developer` / `member` / `banned`。
- 未登录：`{ "loggedIn": false, "account": null, "points": null }`。
- 出于隐私，接口不返回邮箱等敏感信息。

## 3. 积分变更规则与限制

- 只有当前登录且未被封禁的用户才能变更积分；只操作当前用户自己的积分。
- `delta` 必须是非零整数，单次绝对值不超过 **500**。
- `reason` 必填，最多 100 字符（SDK 会自动 trim）。
- 同一用户在同一作品下，每个 UTC 自然日内积分变更的绝对值之和不超过 **1000**。
- 扣除时不能把可用积分扣成负数，否则返回「积分不足」。
- 每次成功变更写入 `work_point_logs` 审计日志，并计入站点可用积分（与签到积分、主题分成、主题消费统一结算）。
- 积分变更不会自动重试；请由作品自行决定重试策略并提示用户。

## 4. 云存档与排行榜（目前仅限站长作为作者的作品）

云存档和排行榜接口目前只对**站长作为作者（作者账号权限组为 `owner`）的作品**开放；非站长作者的作品即使已通过审核并使用了作品接口，调用存档/排行榜接口也会收到 403「该作品暂未开放云存档/排行榜权限（目前仅限站长作为作者的作品）」。在站长作为作者的作品内，**所有登录用户都可以保存/读取自己的云存档、提交排行榜分数并读取排行榜**。作品本身仍需已通过审核且使用作品接口；`account.id` 与 `openLogin()` 对所有作品接口开放。

- **account.id**：`state.account.id` / `getAccount().id` 为站点账号（user id）；未登录为 `null`。
- **可选 workId**：`getSave(workId?)`、`setSave(data, workId?)`、`onSaveChange(callback, workId?)`、`getLeaderboard(workId?, limit?)`、`submitScore(score, workId?)` 均支持可选 `workId`，省略时使用当前作品；目标作品也必须已通过审核、使用接口且为站长作为作者的作品。
- **云存档**：每个作品、每个登录账号一份 JSON 文档；没有存档返回 `{ data: null, updatedAt: null }`。上限 **64 KB**；`setSave` 全量覆盖，写入成功推送 `onSaveChange` 事件。只读写当前登录账号自己的存档（未登录返回 401）。
- **排行榜**：`getLeaderboard` 公开可读（未登录时 `me` 为 `null`），`submitScore` 需要登录；每个账号只保留最高分；按分数降序（同分先达到者在前），默认前 50、最多 100；`me` 为当前账号排名，未上榜为 `null`。分数需为有限数字。被封禁账号不能写入存档或提交分数。
- **openLogin**：未登录时保存当前作品地址并跳转站点登录页，登录或注册成功后自动返回当前作品详情页；已登录时返回 `{ loggedIn: true, redirecting: false }`。

```js
const state = await ZerobyteWorks.ready;
if (!state.loggedIn) {
  await ZerobyteWorks.openLogin();
} else {
  const save = await ZerobyteWorks.getSave();
  if (save.data) restoreGame(save.data);

  ZerobyteWorks.onSaveChange((next) => renderSave(next.data));
  await ZerobyteWorks.setSave({ level: 3, coins: 80 });

  const board = await ZerobyteWorks.getLeaderboard();
  console.log(board.entries, board.me);
  await ZerobyteWorks.submitScore(1200);
}
```

存档内容仅作为数据存取，不会被执行或渲染；请勿保存密码、令牌等敏感信息。作品被删除时站点会清理其云存档与排行榜记录。

## 5. 提交审核与自动检查

上传或替换网站时，站点会自动扫描压缩包内 HTML / JS / JSON / SVG / CSS / 文本文件（单文件不超过 1 MB），查找：

- `ZerobyteWorks`
- `zerobyte:works:*` 协议消息
- `works-bridge.js` 脚本引用

若发现接口使用痕迹：

1. 作品不会直接发布，而是进入「待审核」状态。
2. 上传表单中「作品接口使用情况及用处」必须填写，否则上传被拒绝并删除已上传文件。
3. 站点会保存并展示扫描结果（文件、行号、代码片段）和用途说明；站长/管理员在管理页「作品接口审核」中查看并「通过发布」或「驳回」。
4. 审核通过后作品才出现在作品列表和公开详情页，作品接口才对该作品开放。
5. 被驳回的作品可在「我的作品」看到审核备注；修改用途说明或替换网站后会重新进入审核流程。

未使用这些接口的作品保持原有流程，直接发布、无需接口审核。

> 自动扫描不能替代人工审核。手动预览目录（`previews/<目录名>/`）不经过上传扫描，也不开放作品接口。

## 6. 原始 postMessage 协议（可选）

协议消息类型：

- 作品 → 父页面：`zerobyte:works:hello`、`zerobyte:works:request`（`source: 'zerobyte-works-sdk'`）
- 父页面 → 作品：`zerobyte:works:ready`、`zerobyte:works:event`、`zerobyte:works:response`（`source: 'zerobyte:works:host'`）

| method | params | result |
| --- | --- | --- |
| `state.get` | 无 | `State` |
| `account.get` | 无 | `Account \| null` |
| `points.get` | 无 | `number \| null` |
| `points.change` | `{ delta, reason }` | `State` |

父页面在 iframe 加载完成后发送 `zerobyte:works:ready`；作品也可发送 `zerobyte:works:hello` 触发就绪。请求必须带唯一 `id`，响应通过相同 `id` 匹配。推荐直接使用 SDK。

## 7. 站点 API（供站点前端 / 审核页使用）

| 接口 | 权限 | 说明 |
| --- | --- | --- |
| `GET /api/works/:id/bridge/state` | 公开 | 返回作品桥接状态；未登录或封禁返回 `loggedIn:false`。仅已通过审核且使用接口的作品可用。 |
| `POST /api/works/:id/bridge/points` | 登录用户 | `{ delta, reason }` → `{ delta, state }`。 |
| `GET /api/works/:id/bridge/save` | 登录用户；仅限站长作为作者的作品 | 读取当前登录用户在该作品的云存档 → `{ save: { data, updatedAt } }`；未登录 401，非站长作者作品 403。 |
| `POST /api/works/:id/bridge/save` | 登录用户；仅限站长作为作者的作品 | `{ data }` → `{ save }`；只写当前登录用户自己的存档；全量覆盖，JSON 上限 64 KB。 |
| `GET /api/works/:id/bridge/leaderboard` | 公开；仅限站长作为作者的作品 | `?limit=50` → `{ leaderboard: { entries, me } }`；未登录时 `me` 为 `null`。 |
| `POST /api/works/:id/bridge/leaderboard` | 登录用户；仅限站长作为作者的作品 | `{ score }` → `{ leaderboard }`；每个账号保留最高分。 |
| `GET /api/works/mine` | 开发者及以上 | 当前账号的全部作品（含待审核/已驳回）。 |
| `GET /api/works/reviews` | 管理员/站长 | 待审核与已驳回的作品列表，包含用途、扫描结果和审核备注。 |
| `POST /api/works/:id/review` | 管理员/站长 | `{ status: 'approved' \| 'rejected', note? }` → 审核结果。 |

## 8. 常见问题

- **接口返回超时或失败？** 确认作品是在站点作品详情页的 iframe 中打开且已通过审核；在新窗口直接打开预览地址、本地双击 HTML 都没有父页面。
- **未登录能做什么？** 可以调用 `getState/getAccount/getPoints` 得到 `loggedIn:false` / `null`；不能调用 `changePoints`。
- **为什么作品没有直接发布？** 代码中检测到了作品接口调用，需要补充用途说明并等待站长/管理员审核。
- **为什么云存档 / 排行榜返回 403？** 目前这两组接口只对**站长作为作者的作品**开放；非站长作者的作品调用会收到 403「该作品暂未开放云存档/排行榜权限（目前仅限站长作为作者的作品）」。在站长作为作者的作品内，所有登录用户都可以使用云存档、提交排行榜分数，排行榜可公开读取；这是阶段性权限限制。
- **如何修改用途或重新提交？** 在「我的作品」中更新作品信息、修改用途说明或重新上传网站；被驳回的作品修改用途后会回到待审核。
