import { unzipSync } from 'fflate';
import type {
  Account,
  Announcement,
  AnnouncementLink,
  CheckinState,
  Discussion,
  DiscussionReply,
  Hunt,
  HuntRewardType,
  HuntTarget,
  HuntTargetType,
  IconName,
  InviteCode,
  PointAdjustment,
  PointLedgerEntry,
  PointShopState,
  NewyearState,
  NewyearWish,
  PromotionScope,
  ShopPromotion,
  ShopState,
  SiteResponse,
  ThemeCatalogItem,
  ThemeSubmission,
  TicketCategory,
  TicketDetail,
  TicketReply,
  TicketStatus,
  Work,
  WorkBridgeState,
  WorkBridgeUsage,
  WorkLeaderboard,
  WorkLeaderboardEntry,
} from '../../src/shared/types';
import {
  BADGE_ITEM_KEY,
  HUNT_HINT_ITEM_KEY,
  MAKEUP_CARD_ITEM_KEY,
  TICKET_URGENT_ITEM_KEY,
  pointShopBadgeDef,
  pointShopItemDef,
  pointShopPurchaseLabel,
} from '../../src/shared/point-shop';
import {
  CHECKIN_BASE_POINTS,
  checkinMilestoneReward,
  nextCheckinMilestone,
} from '../../src/shared/checkin';
import {
  NEWYEAR_EVENT_END_MS,
  NEWYEAR_EVENT_START_MS,
  NEWYEAR_WISH_MAX_LENGTH,
} from '../../src/shared/newyear';
import {
  isValidHuntPlacement,
  isSpecificWorkPage,
  normalizeHuntPlacement,
  sanitizeHuntSvg,
} from '../../src/shared/hunts';
import {
  clearLoginFailures,
  getLoginLock,
  loginRateKeys,
  LOGIN_ACCOUNT_POLICY,
  LOGIN_IP_POLICY,
  recordLoginFailure,
} from './rate-limit';
import {
  canAccessAdmin,
  canManageRoles,
  canPublishWork,
  isBanned,
  normalizeRole,
  ROLE_LABELS,
} from '../../src/shared/roles';
import {
  builtinThemeCatalog,
  parseThemeSubmission,
  themeAuthorShare,
} from '../../src/shared/themes';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  getSessionToken,
  getSessionUser,
  hashPassword,
  QUICK_SESSION_TTL_MS,
  sessionCookie,
  verifyPassword,
} from './auth';
import type { Env } from './env';
import { errorResponse, jsonResponse, preflight, readJson } from './http';
import {
  buildSiteContent,
  mapAnnouncementRow,
  mapCustomThemeCatalogItem,
  mapThemeSubmissionRow,
  mapTicketReplyRow,
  mapTicketSummaryRow,
  mapWorkRow,
  toAccount,
} from './repository';
import type {
  AnnouncementRow,
  CustomThemeRow,
  TicketReplyRow,
  TicketRow,
  UserRow,
  WorkRow,
} from './repository';

export type { Env } from './env';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE_PATTERN = /^[a-z0-9_-]{3,20}$/;
const PREVIEW_PATTERN = /^previews\/[A-Za-z0-9][A-Za-z0-9_-]*\/$/;
const TICKET_STATUSES: readonly TicketStatus[] = ['open', 'processing', 'resolved', 'closed'];
const TICKET_CATEGORIES: readonly TicketCategory[] = ['issue', 'feature', 'account', 'other'];
const ALLOWED_ICONS: readonly IconName[] = [
  'code',
  'star',
  'folder',
  'home',
  'card',
  'comments',
  'gear',
  'arrow',
  'back',
  'palette',
  'globe',
  'bell',
  'lock',
  'shield',
];

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_WEBSITE_BYTES = 20 * 1024 * 1024;
const MAX_WEBSITE_FILES = 200;

const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  wasm: 'application/wasm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  bin: 'application/octet-stream',
  obj: 'text/plain; charset=utf-8',
  stl: 'model/stl',
  pdf: 'application/pdf',
};

function mimeTypeFor(path: string): string {
  const extension = path.includes('.') ? path.split('.').pop()?.toLowerCase() ?? '' : '';
  return MIME_TYPES[extension] ?? 'application/octet-stream';
}

/** 规范化压缩包内的文件路径；不合法时返回 null。 */
function normalizeWebsitePath(name: string): string | null {
  const normalized = name.replace(/\\/g, '/').replace(/^\.\/+/, '');
  if (!normalized || normalized.endsWith('/') || normalized.length > 300) return null;
  const segments = normalized.split('/');
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment === '.' ||
        segment === '..' ||
        /[\u0000-\u001f\u007f?#]/.test(segment),
    )
  ) {
    return null;
  }
  return segments.join('/');
}

async function handlePreviewAsset(
  request: Request,
  env: Env,
  url: URL,
  sandboxed: boolean,
): Promise<Response> {
  const method = request.method;
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const rest = sandboxed
    ? url.pathname.slice('/preview/'.length)
    : url.pathname.replace(/^\/+/, '');
  const slash = rest.indexOf('/');
  const id = slash === -1 ? rest : rest.slice(0, slash);
  const rawPath = slash === -1 ? '' : rest.slice(slash + 1);
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Not Found', { status: 404 });
  if (rawPath === '' && !url.pathname.endsWith('/')) {
    return new Response(null, {
      status: 302,
      headers: { Location: `${url.pathname}/${url.search}` },
    });
  }
  let filePath: string;
  try {
    filePath = decodeURIComponent(rawPath);
  } catch {
    return new Response('Bad Request', { status: 400 });
  }
  filePath = filePath.replace(/^\/+/, '');
  if (
    filePath.includes('\\') ||
    filePath.includes('\u0000') ||
    filePath.split('/').some((segment) => segment === '..' || segment === '.')
  ) {
    return new Response('Bad Request', { status: 400 });
  }
  if (filePath === '' || filePath.endsWith('/')) filePath += 'index.html';

  const raw = await env.PREVIEWS.get(`preview:${id}`, 'arrayBuffer');
  if (!raw) {
    return new Response('预览不存在或已删除', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  let manifest: Record<string, { offset: number; length: number; type: string }>;
  let headerLength: number;
  try {
    headerLength = new DataView(raw).getUint32(0);
    const header = new TextDecoder().decode(new Uint8Array(raw, 4, headerLength));
    manifest = JSON.parse(header) as Record<
      string,
      { offset: number; length: number; type: string }
    >;
  } catch {
    return new Response('预览数据损坏', { status: 500 });
  }
  const entry = manifest[filePath];
  if (!entry) {
    if (manifest[`${filePath}/index.html`]) {
      return new Response(null, {
        status: 302,
        headers: { Location: `${url.pathname.replace(/\/?$/, '/')}${url.search}` },
      });
    }
    return new Response('Not Found', { status: 404 });
  }
  const start = 4 + headerLength + entry.offset;
  if (start + entry.length > raw.byteLength) {
    return new Response('预览数据损坏', { status: 500 });
  }
  const headers = new Headers({
    'Content-Type': entry.type || 'application/octet-stream',
    'Content-Length': String(entry.length),
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  if (sandboxed) {
    headers.set(
      'Content-Security-Policy',
      'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads allow-presentation allow-pointer-lock',
    );
  }
  if (method === 'HEAD') return new Response(null, { status: 200, headers });
  return new Response(raw.slice(start, start + entry.length), { status: 200, headers });
}

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function parseTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const tags = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 6).map((tag) => tag.slice(0, 24));
}

function firstChar(value: string): string {
  return Array.from(value)[0]?.toUpperCase() ?? '?';
}

const INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_CODE_PATTERN = /^JL-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function normalizeInviteCode(value: unknown): string {
  if (typeof value !== 'string') return '';
  const compact = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (compact.length === 10 && compact.startsWith('JL')) {
    return `JL-${compact.slice(2, 6)}-${compact.slice(6)}`;
  }
  return value.trim().toUpperCase();
}

function generateInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let chars = '';
  for (const byte of bytes) chars += INVITE_CODE_ALPHABET[byte % INVITE_CODE_ALPHABET.length];
  return `JL-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

async function handleRegister(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');

  const inviteCode = normalizeInviteCode(body.inviteCode ?? body.code);
  const emailInput = text(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const handle = text(body.handle, 20).toLowerCase();
  const name = text(body.name, 40);

  if (password.length < 8) return errorResponse(request, env, 400, '密码至少 8 位');
  if (password.length > 128) return errorResponse(request, env, 400, '密码过长');
  if (!HANDLE_PATTERN.test(handle)) {
    return errorResponse(request, env, 400, '用户名需为 3–20 位小写字母、数字、- 或 _');
  }
  if (!name) return errorResponse(request, env, 400, '请填写显示名称');

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const avatar = firstChar(name);
  const passwordHash = await hashPassword(password);
  let email: string;
  let inviteId: string | null = null;

  if (inviteCode) {
    if (!INVITE_CODE_PATTERN.test(inviteCode)) {
      return errorResponse(request, env, 400, '邀请码格式不正确');
    }
    if (emailInput && !EMAIL_PATTERN.test(emailInput)) {
      return errorResponse(request, env, 400, '邮箱格式不正确');
    }
    const invite = await env.DB.prepare(
      'SELECT id, code, used_at FROM invite_codes WHERE code = ?',
    )
      .bind(inviteCode)
      .first<{ id: string; code: string; used_at: string | null }>();
    if (!invite) return errorResponse(request, env, 400, '邀请码无效');
    if (invite.used_at) return errorResponse(request, env, 409, '邀请码已被使用');

    const existing = emailInput
      ? await env.DB.prepare('SELECT id FROM users WHERE handle = ? OR email = ?')
          .bind(handle, emailInput)
          .first<{ id: string }>()
      : await env.DB.prepare('SELECT id FROM users WHERE handle = ?')
          .bind(handle)
          .first<{ id: string }>();
    if (existing) return errorResponse(request, env, 409, '邮箱或用户名已被使用');

    const claimed = await env.DB.prepare(
      'UPDATE invite_codes SET used_at = ?, used_by = ? WHERE id = ? AND used_at IS NULL',
    )
      .bind(now, id, invite.id)
      .run();
    if (Number((claimed as { meta?: { changes?: number } }).meta?.changes ?? 0) !== 1) {
      return errorResponse(request, env, 409, '邀请码已被使用');
    }
    inviteId = invite.id;
    email = emailInput || `invite-${id}@invite.invalid`;
  } else {
    if (!emailInput) return errorResponse(request, env, 400, '请填写邮箱或邀请码');
    if (!EMAIL_PATTERN.test(emailInput)) {
      return errorResponse(request, env, 400, '邮箱格式不正确');
    }
    const existing = await env.DB.prepare(
      'SELECT id FROM users WHERE email = ? OR handle = ?',
    )
      .bind(emailInput, handle)
      .first<{ id: string }>();
    if (existing) return errorResponse(request, env, 409, '邮箱或用户名已被使用');
    email = emailInput;
  }

  try {
    await env.DB.prepare(
      `INSERT INTO users
        (id, handle, email, password_hash, name, avatar, role_zh, role_en, bio_zh, bio_en, links_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, handle, email, passwordHash, name, avatar, '', '', '', '', '[]', now)
      .run();
  } catch (error) {
    console.error('register insert failed', error);
    if (inviteId) {
      try {
        await env.DB.prepare(
          'UPDATE invite_codes SET used_at = NULL, used_by = NULL WHERE id = ? AND used_by = ?',
        )
          .bind(inviteId, id)
          .run();
      } catch (releaseError) {
        console.error('release invite code failed', releaseError);
      }
    }
    return errorResponse(request, env, 409, '邮箱或用户名已被使用');
  }

  const row: UserRow = {
    id,
    handle,
    email,
    password_hash: passwordHash,
    name,
    avatar,
    access_role: 'member',
    ban_reason: '',
    role_zh: '',
    role_en: '',
    bio_zh: '',
    bio_en: '',
    links_json: '[]',
    created_at: now,
  };
  const account: Account = toAccount(row);
  const token = await createSession(env, id);
  return jsonResponse(request, env, { account }, 201, {
    'Set-Cookie': sessionCookie(request, token),
  });
}

function rateLimitResponse(
  request: Request,
  env: Env,
  retryAfterMs: number,
): Response {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return jsonResponse(
    request,
    env,
    { error: `尝试次数过多，请在约 ${minutes} 分钟后重试` },
    429,
    { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) },
  );
}

async function failedLoginResponse(
  request: Request,
  env: Env,
  keys: ReturnType<typeof loginRateKeys>,
): Promise<Response> {
  const [ipLock, accountLock] = await Promise.all([
    recordLoginFailure(env, keys.ipKey, LOGIN_IP_POLICY),
    recordLoginFailure(env, keys.accountKey, LOGIN_ACCOUNT_POLICY),
  ]);
  const lock = [ipLock, accountLock]
    .filter((item): item is { retryAfterMs: number; lockedUntil: string } => item !== null)
    .sort((a, b) => b.retryAfterMs - a.retryAfterMs)[0];
  if (lock) return rateLimitResponse(request, env, lock.retryAfterMs);
  return errorResponse(request, env, 401, '账号或密码错误');
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const identifier =
    text(body.identifier, 254) || text(body.email, 254) || text(body.inviteCode, 64);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!identifier || !password) return errorResponse(request, env, 400, '请填写账号和密码');
  const keys = loginRateKeys(request, identifier);
  const lock = await getLoginLock(env, keys);
  if (lock) return rateLimitResponse(request, env, lock.retryAfterMs);

  let row: UserRow | null = null;
  const inviteCode = normalizeInviteCode(identifier);
  if (INVITE_CODE_PATTERN.test(inviteCode)) {
    row = await env.DB.prepare(
      `SELECT u.* FROM users u JOIN invite_codes c ON c.used_by = u.id WHERE c.code = ?`,
    )
      .bind(inviteCode)
      .first<UserRow>();
  }
  if (!row) {
    row = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
      .bind(identifier.toLowerCase())
      .first<UserRow>();
  }
  if (!row) return failedLoginResponse(request, env, keys);
  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) return failedLoginResponse(request, env, keys);
  try {
    await clearLoginFailures(env, keys);
  } catch (error) {
    console.warn('clear login rate limits failed', error);
  }
  if (isBanned(normalizeRole(row.access_role))) {
    const reason = row.ban_reason?.trim();
    const until = row.ban_expires_at ? `，封禁至 ${formatUtcMinute(row.ban_expires_at)}` : '';
    return errorResponse(
      request,
      env,
      403,
      `${reason ? `账号已被封禁：${reason}` : '账号已被封禁'}${until}`,
    );
  }

  const quick = body.quick === true || body.quick === 'true' || body.quick === 1;
  const token = await createSession(
    env,
    row.id,
    quick ? QUICK_SESSION_TTL_MS : undefined,
  );
  return jsonResponse(
    request,
    env,
    { account: toAccount(row) },
    200,
    { 'Set-Cookie': sessionCookie(request, token, !quick) },
  );
}

async function handleChangePassword(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!currentPassword || !newPassword) {
    return errorResponse(request, env, 400, '请填写当前密码和新密码');
  }
  if (newPassword.length < 8) return errorResponse(request, env, 400, '新密码至少 8 位');
  if (newPassword.length > 128) return errorResponse(request, env, 400, '新密码过长');
  if (currentPassword === newPassword) {
    return errorResponse(request, env, 400, '新密码不能与当前密码相同');
  }
  const valid = await verifyPassword(currentPassword, user.password_hash);
  if (!valid) return errorResponse(request, env, 400, '当前密码不正确');
  const passwordHash = await hashPassword(newPassword);
  await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .bind(passwordHash, user.id)
    .run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  const token = await createSession(env, user.id);
  return jsonResponse(
    request,
    env,
    { ok: true },
    200,
    { 'Set-Cookie': sessionCookie(request, token) },
  );
}

interface InviteCodeRow {
  id: string;
  code: string;
  created_by: string;
  note: string;
  created_at: string;
  used_at: string | null;
  used_by: string | null;
  used_by_handle?: string | null;
}

function mapInviteCodeRow(row: InviteCodeRow): InviteCode {
  const invite: InviteCode = {
    id: row.id,
    code: row.code,
    createdBy: row.created_by,
    note: row.note || '',
    createdAt: row.created_at,
  };
  if (row.used_at) invite.usedAt = row.used_at;
  if (row.used_by_handle) invite.usedBy = row.used_by_handle;
  return invite;
}

async function handleListInviteCodes(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理邀请码');
  }
  const result = await env.DB.prepare(
    `SELECT c.*, u.handle AS used_by_handle
     FROM invite_codes c LEFT JOIN users u ON u.id = c.used_by
     ORDER BY c.created_at DESC LIMIT 200`,
  ).all<InviteCodeRow>();
  return jsonResponse(request, env, {
    inviteCodes: (result.results ?? []).map(mapInviteCodeRow),
  });
}

async function handleCreateInviteCode(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限创建邀请码');
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await readJson(request)) ?? {};
  } catch {
    body = {};
  }
  const note = text(body.note, 100);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = crypto.randomUUID();
    const code = generateInviteCode();
    const now = new Date().toISOString();
    try {
      await env.DB.prepare(
        `INSERT INTO invite_codes (id, code, created_by, note, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
        .bind(id, code, user.handle, note, now)
        .run();
      return jsonResponse(
        request,
        env,
        {
          inviteCode: { id, code, createdBy: user.handle, note, createdAt: now },
        },
        201,
      );
    } catch (error) {
      if (attempt === 7) {
        console.error('create invite code failed', error);
        return errorResponse(request, env, 500, '生成邀请码失败，请重试');
      }
    }
  }
  return errorResponse(request, env, 500, '生成邀请码失败，请重试');
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  const token = getSessionToken(request);
  if (token) await deleteSession(env, token);
  return jsonResponse(
    request,
    env,
    { ok: true },
    200,
    { 'Set-Cookie': clearSessionCookie(request) },
  );
}

async function handleMe(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  return jsonResponse(request, env, { account: user ? toAccount(user) : null });
}

async function handleCreateWork(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canPublishWork(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有发布作品的权限（需要开发者及以上权限组）');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');

  const icon =
    typeof body.icon === 'string' && ALLOWED_ICONS.includes(body.icon as IconName)
      ? (body.icon as IconName)
      : 'code';
  const title = text(body.title, 80);
  const titleEn = text(body.titleEn, 80);
  const summary = text(body.summary, 500);
  const summaryEn = text(body.summaryEn, 500);
  const tags = parseTags(body.tags);
  const preview = text(body.preview, 120);

  if (!title) return errorResponse(request, env, 400, '请填写中文标题');
  if (!summary) return errorResponse(request, env, 400, '请填写中文简介');
  if (!preview) return errorResponse(request, env, 400, '请填写站内预览目录');
  if (!PREVIEW_PATTERN.test(preview)) {
    return errorResponse(request, env, 400, '预览目录格式不正确，应为 previews/目录名/');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO works
      (id, author_id, icon, title_zh, title_en, summary_zh, summary_en, tags_json, preview, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      user.id,
      icon,
      title,
      titleEn,
      summary,
      summaryEn,
      JSON.stringify(tags),
      preview,
      now,
    )
    .run();

  const row: WorkRow = {
    id,
    author_id: user.id,
    author_handle: user.handle,
    icon,
    title_zh: title,
    title_en: titleEn,
    summary_zh: summary,
    summary_en: summaryEn,
    tags_json: JSON.stringify(tags),
    preview,
    created_at: now,
  };
  const work: Work = mapWorkRow(row);
  return jsonResponse(request, env, { work }, 201);
}

type WebsitePreviewResult =
  | { ok: true; uploadId: string; usage: WorkBridgeUsage[] }
  | { ok: false; status: number; message: string };

const BRIDGE_SCAN_EXTENSIONS = /\.(?:html?|js|mjs|cjs|jsx|tsx?|json|svg|css|txt)$/i;
const BRIDGE_SCAN_FILE_LIMIT = 1024 * 1024;
const BRIDGE_SCAN_MAX_MATCHES = 80;
const BRIDGE_SCAN_PATTERNS: readonly { kind: string; regex: RegExp }[] = [
  { kind: 'sdk', regex: /\bZerobyteWorks\b/ },
  { kind: 'protocol', regex: /zerobyte:works:[a-z]+/ },
  { kind: 'script', regex: /works-bridge\.js/ },
];

/** 扫描上传网站代码中的作品接口使用位置（文件、行号、代码片段）。 */
function scanBridgeUsage(fileMap: Map<string, Uint8Array>): WorkBridgeUsage[] {
  const hits: WorkBridgeUsage[] = [];
  for (const [file, data] of fileMap) {
    if (hits.length >= BRIDGE_SCAN_MAX_MATCHES) break;
    if (!BRIDGE_SCAN_EXTENSIONS.test(file) || data.length > BRIDGE_SCAN_FILE_LIMIT) continue;
    let source: string;
    try {
      source = new TextDecoder('utf-8', { fatal: false }).decode(data);
    } catch {
      continue;
    }
    const lines = source.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      for (const pattern of BRIDGE_SCAN_PATTERNS) {
        if (!pattern.regex.test(line)) continue;
        const compact = line.trim();
        hits.push({
          file,
          line: index + 1,
          kind: pattern.kind,
          excerpt: compact.length > 180 ? `${compact.slice(0, 180)}…` : compact,
        });
        if (hits.length >= BRIDGE_SCAN_MAX_MATCHES) break;
      }
      if (hits.length >= BRIDGE_SCAN_MAX_MATCHES) break;
    }
  }
  return hits;
}

async function storeWebsitePreview(env: Env, archive: File): Promise<WebsitePreviewResult> {
  if (archive.size === 0) return { ok: false, status: 400, message: '上传文件不能为空' };
  if (archive.size > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, message: '网站文件不能超过 15 MB' };
  }
  const bytes = new Uint8Array(await archive.arrayBuffer());
  const fileName = (archive.name || '').toLowerCase();
  const singleHtml = fileName.endsWith('.html') || fileName.endsWith('.htm');
  const fileMap = new Map<string, Uint8Array>();

  if (singleHtml) {
    if (bytes.length > MAX_WEBSITE_BYTES) {
      return { ok: false, status: 413, message: '网站文件不能超过 20 MB' };
    }
    fileMap.set('index.html', bytes);
  } else {
    let exceeded = false;
    let total = 0;
    let count = 0;
    let unzipped: Record<string, Uint8Array>;
    try {
      unzipped = unzipSync(bytes, {
        filter: (file) => {
          const name = file.name.replace(/\\/g, '/');
          if (
            name.endsWith('/') ||
            name.includes('__MACOSX/') ||
            name.endsWith('.DS_Store')
          ) {
            return false;
          }
          if (
            file.originalSize > MAX_WEBSITE_BYTES ||
            total + file.originalSize > MAX_WEBSITE_BYTES ||
            count + 1 > MAX_WEBSITE_FILES
          ) {
            exceeded = true;
            return false;
          }
          total += file.originalSize;
          count += 1;
          return true;
        },
      });
    } catch (error) {
      console.error('website unzip failed', error);
      return {
        ok: false,
        status: 400,
        message: '无法解压网站压缩包，请上传 .zip 或单个 .html 文件',
      };
    }
    if (exceeded) {
      return {
        ok: false,
        status: 413,
        message: '网站解压后不能超过 20 MB，文件数不能超过 200 个',
      };
    }
    for (const [rawName, data] of Object.entries(unzipped)) {
      const normalized = normalizeWebsitePath(rawName);
      if (!normalized) return { ok: false, status: 400, message: '压缩包内文件名不合法' };
      if (fileMap.has(normalized)) {
        return { ok: false, status: 400, message: '压缩包内存在重名文件' };
      }
      fileMap.set(normalized, data);
    }
    if (!fileMap.has('index.html')) {
      const firstSegments = new Set([...fileMap.keys()].map((name) => name.split('/')[0]));
      const candidates = [...fileMap.keys()].filter(
        (name) => name.split('/').length === 2 && name.endsWith('/index.html'),
      );
      if (firstSegments.size === 1 && candidates.length === 1) {
        const prefix = `${candidates[0].split('/')[0]}/`;
        if ([...fileMap.keys()].every((name) => name.startsWith(prefix))) {
          const stripped = new Map<string, Uint8Array>();
          for (const [name, data] of fileMap) stripped.set(name.slice(prefix.length), data);
          fileMap.clear();
          for (const [name, data] of stripped) fileMap.set(name, data);
        }
      }
    }
    if (!fileMap.has('index.html')) {
      return {
        ok: false,
        status: 400,
        message: '压缩包内需要包含 index.html（放在根目录或单层文件夹内）',
      };
    }
  }

  let totalBytes = 0;
  for (const data of fileMap.values()) totalBytes += data.length;
  if (totalBytes > MAX_WEBSITE_BYTES) {
    return { ok: false, status: 413, message: '网站解压后不能超过 20 MB' };
  }

  const usage = scanBridgeUsage(fileMap);
  const uploadId = crypto.randomUUID();
  const sortedPaths = [...fileMap.keys()].sort();
  const manifest: Record<string, { offset: number; length: number; type: string }> = {};
  let offset = 0;
  for (const path of sortedPaths) {
    const data = fileMap.get(path) as Uint8Array;
    manifest[path] = { offset, length: data.length, type: mimeTypeFor(path) };
    offset += data.length;
  }
  const header = new TextEncoder().encode(JSON.stringify(manifest));
  const packed = new Uint8Array(4 + header.length + totalBytes);
  new DataView(packed.buffer).setUint32(0, header.length);
  packed.set(header, 4);
  let cursor = 4 + header.length;
  for (const path of sortedPaths) {
    const data = fileMap.get(path) as Uint8Array;
    packed.set(data, cursor);
    cursor += data.length;
  }
  try {
    await env.PREVIEWS.put(`preview:${uploadId}`, packed);
  } catch (error) {
    console.error('website preview store failed', error);
    return { ok: false, status: 500, message: '保存网站失败，请稍后重试' };
  }
  return { ok: true, uploadId, usage };
}

async function handleCreateWorkUpload(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canPublishWork(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有发布作品的权限（需要开发者及以上权限组）');
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(request, env, 400, '上传格式不正确');
  }
  const field = (name: string, maxLength: number): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
  };
  const icon =
    ALLOWED_ICONS.includes(field('icon', 20) as IconName)
      ? (field('icon', 20) as IconName)
      : 'code';
  const title = field('title', 80);
  const titleEn = field('titleEn', 80);
  const summary = field('summary', 500);
  const summaryEn = field('summaryEn', 500);
  const tags = parseTags(field('tags', 400).split(/[,，]/));
  const bridgePurposeInput = field('bridgePurpose', 1000);
  if (!title) return errorResponse(request, env, 400, '请填写中文标题');
  if (!summary) return errorResponse(request, env, 400, '请填写中文简介');

  const upload = form.get('file');
  if (!upload || typeof upload === 'string') {
    return errorResponse(request, env, 400, '请选择要上传的网站文件（.zip 或 .html）');
  }
  const stored = await storeWebsitePreview(env, upload as File);
  if (!stored.ok) return errorResponse(request, env, stored.status, stored.message);
  const uploadId = stored.uploadId;
  const usesBridge = stored.usage.length > 0;
  if (usesBridge && !bridgePurposeInput) {
    await env.PREVIEWS.delete(`preview:${uploadId}`);
    return errorResponse(
      request,
      env,
      400,
      '代码中检测到作品接口调用：请填写接口使用情况及用处，作品将先提交站长/管理员审核',
    );
  }
  const reviewStatus = usesBridge ? 'pending' : 'approved';
  const bridgePurpose = usesBridge ? bridgePurposeInput : '';
  const bridgeUsageJson = usesBridge ? JSON.stringify(stored.usage) : '[]';

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const preview = `upload:${uploadId}`;
  try {
    await env.DB.prepare(
      `INSERT INTO works
        (id, author_id, icon, title_zh, title_en, summary_zh, summary_en, tags_json, preview,
         review_status, uses_bridge, bridge_purpose, bridge_usage_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        user.id,
        icon,
        title,
        titleEn,
        summary,
        summaryEn,
        JSON.stringify(tags),
        preview,
        reviewStatus,
        usesBridge ? 1 : 0,
        bridgePurpose,
        bridgeUsageJson,
        now,
      )
      .run();
  } catch (error) {
    await env.PREVIEWS.delete(`preview:${uploadId}`);
    throw error;
  }

  const row: WorkRow = {
    id,
    author_id: user.id,
    author_handle: user.handle,
    icon,
    title_zh: title,
    title_en: titleEn,
    summary_zh: summary,
    summary_en: summaryEn,
    tags_json: JSON.stringify(tags),
    preview,
    review_status: reviewStatus,
    uses_bridge: usesBridge ? 1 : 0,
    bridge_purpose: bridgePurpose,
    bridge_usage_json: bridgeUsageJson,
    created_at: now,
  };
  return jsonResponse(request, env, { work: mapWorkRow(row) }, 201);
}

async function loadWorkRow(env: Env, workId: string): Promise<WorkRow | null> {
  return env.DB.prepare(
    `SELECT w.*, u.handle AS author_handle
     FROM works w JOIN users u ON u.id = w.author_id
     WHERE w.id = ?`,
  )
    .bind(workId)
    .first<WorkRow>();
}

async function handleUpdateWork(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const existing = await env.DB.prepare(
    `SELECT id, author_id, preview, uses_bridge, bridge_purpose, review_status, review_note,
            reviewed_by, reviewed_at
     FROM works WHERE id = ?`,
  )
    .bind(workId)
    .first<{
      id: string;
      author_id: string;
      preview: string;
      uses_bridge: number;
      bridge_purpose: string;
      review_status: string;
      review_note: string;
      reviewed_by: string | null;
      reviewed_at: string | null;
    }>();
  if (!existing) return errorResponse(request, env, 404, '作品不存在');
  const role = normalizeRole(user.access_role);
  const canEdit = canAccessAdmin(role) || (canPublishWork(role) && existing.author_id === user.id);
  if (!canEdit) return errorResponse(request, env, 403, '没有权限更新这个作品');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');

  const icon =
    typeof body.icon === 'string' && ALLOWED_ICONS.includes(body.icon as IconName)
      ? (body.icon as IconName)
      : 'code';
  const title = text(body.title, 80);
  const titleEn = text(body.titleEn, 80);
  const summary = text(body.summary, 500);
  const summaryEn = text(body.summaryEn, 500);
  const tags = parseTags(body.tags);
  if (!title) return errorResponse(request, env, 400, '请填写中文标题');
  if (!summary) return errorResponse(request, env, 400, '请填写中文简介');

  const usesBridge = Number(existing.uses_bridge) === 1;
  let bridgePurpose = existing.bridge_purpose || '';
  let reviewStatus = existing.review_status || 'approved';
  let reviewNote = existing.review_note || '';
  let reviewedBy = existing.reviewed_by ?? null;
  let reviewedAt = existing.reviewed_at ?? null;
  if (usesBridge && typeof body.bridgePurpose === 'string') {
    const nextPurpose = text(body.bridgePurpose, 1000);
    if (!nextPurpose) return errorResponse(request, env, 400, '请填写接口使用情况及用处');
    if (nextPurpose !== bridgePurpose) {
      bridgePurpose = nextPurpose;
      if (reviewStatus === 'rejected') {
        reviewStatus = 'pending';
        reviewNote = '';
        reviewedBy = null;
        reviewedAt = null;
      }
    }
  }

  let preview = existing.preview;
  if (!preview.startsWith('upload:') && typeof body.preview === 'string') {
    const nextPreview = text(body.preview, 120);
    if (nextPreview) {
      if (!PREVIEW_PATTERN.test(nextPreview)) {
        return errorResponse(request, env, 400, '预览目录格式不正确，应为 previews/目录名/');
      }
      preview = nextPreview;
    }
  }
  await env.DB.prepare(
    `UPDATE works
     SET icon = ?, title_zh = ?, title_en = ?, summary_zh = ?, summary_en = ?, tags_json = ?, preview = ?,
         bridge_purpose = ?, review_status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ?
     WHERE id = ?`,
  )
    .bind(
      icon,
      title,
      titleEn,
      summary,
      summaryEn,
      JSON.stringify(tags),
      preview,
      bridgePurpose,
      reviewStatus,
      reviewNote,
      reviewedBy,
      reviewedAt,
      workId,
    )
    .run();
  const row = await loadWorkRow(env, workId);
  if (!row) return errorResponse(request, env, 404, '作品不存在');
  return jsonResponse(request, env, { work: mapWorkRow(row) });
}

async function handleUpdateWorkUpload(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const existing = await env.DB.prepare('SELECT id, author_id, preview FROM works WHERE id = ?')
    .bind(workId)
    .first<{ id: string; author_id: string; preview: string }>();
  if (!existing) return errorResponse(request, env, 404, '作品不存在');
  const role = normalizeRole(user.access_role);
  const canEdit = canAccessAdmin(role) || (canPublishWork(role) && existing.author_id === user.id);
  if (!canEdit) return errorResponse(request, env, 403, '没有权限更新这个作品');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(request, env, 400, '上传格式不正确');
  }
  const field = (name: string, maxLength: number): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
  };
  const icon =
    ALLOWED_ICONS.includes(field('icon', 20) as IconName)
      ? (field('icon', 20) as IconName)
      : 'code';
  const title = field('title', 80);
  const titleEn = field('titleEn', 80);
  const summary = field('summary', 500);
  const summaryEn = field('summaryEn', 500);
  const tags = parseTags(field('tags', 400).split(/[,，]/));
  const bridgePurposeInput = field('bridgePurpose', 1000);
  if (!title) return errorResponse(request, env, 400, '请填写中文标题');
  if (!summary) return errorResponse(request, env, 400, '请填写中文简介');
  const upload = form.get('file');
  if (!upload || typeof upload === 'string') {
    return errorResponse(request, env, 400, '请选择要上传的网站文件（.zip 或 .html）');
  }
  const stored = await storeWebsitePreview(env, upload as File);
  if (!stored.ok) return errorResponse(request, env, stored.status, stored.message);
  const preview = `upload:${stored.uploadId}`;
  const usesBridge = stored.usage.length > 0;
  if (usesBridge && !bridgePurposeInput) {
    await env.PREVIEWS.delete(`preview:${stored.uploadId}`);
    return errorResponse(
      request,
      env,
      400,
      '代码中检测到作品接口调用：请填写接口使用情况及用处，作品将先提交站长/管理员审核',
    );
  }
  const reviewStatus = usesBridge ? 'pending' : 'approved';
  const bridgePurpose = usesBridge ? bridgePurposeInput : '';
  const bridgeUsageJson = usesBridge ? JSON.stringify(stored.usage) : '[]';
  try {
    await env.DB.prepare(
      `UPDATE works
       SET icon = ?, title_zh = ?, title_en = ?, summary_zh = ?, summary_en = ?, tags_json = ?, preview = ?,
           review_status = ?, uses_bridge = ?, bridge_purpose = ?, bridge_usage_json = ?,
           review_note = '', reviewed_by = NULL, reviewed_at = NULL
       WHERE id = ?`,
    )
      .bind(
        icon,
        title,
        titleEn,
        summary,
        summaryEn,
        JSON.stringify(tags),
        preview,
        reviewStatus,
        usesBridge ? 1 : 0,
        bridgePurpose,
        bridgeUsageJson,
        workId,
      )
      .run();
  } catch (error) {
    await env.PREVIEWS.delete(`preview:${stored.uploadId}`);
    throw error;
  }
  if (existing.preview.startsWith('upload:') && existing.preview !== preview) {
    try {
      await env.PREVIEWS.delete(`preview:${existing.preview.slice('upload:'.length)}`);
    } catch (error) {
      console.warn('old preview cleanup failed', error);
    }
  }
  const row = await loadWorkRow(env, workId);
  if (!row) return errorResponse(request, env, 404, '作品不存在');
  return jsonResponse(request, env, { work: mapWorkRow(row) });
}

function buildWorkBridgeState(user: UserRow | null, points: number | null): WorkBridgeState {
  if (!user) return { loggedIn: false, account: null, points: null };
  const role = normalizeRole(user.access_role);
  return {
    loggedIn: true,
    account: {
      id: user.id,
      handle: user.handle,
      name: user.name,
      role,
      isOwner: role === 'owner',
    },
    points,
  };
}

async function handleListMyWorks(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canPublishWork(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有查看作品列表的权限（需要开发者及以上权限组）');
  }
  const result = await env.DB.prepare(
    `SELECT w.*, u.handle AS author_handle
     FROM works w JOIN users u ON u.id = w.author_id
     WHERE w.author_id = ?
     ORDER BY w.created_at DESC`,
  )
    .bind(user.id)
    .all<WorkRow>();
  return jsonResponse(request, env, { works: (result.results ?? []).map(mapWorkRow) });
}

async function handleListWorkReviews(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限审核作品接口');
  }
  const result = await env.DB.prepare(
    `SELECT w.*, u.handle AS author_handle
     FROM works w JOIN users u ON u.id = w.author_id
     WHERE w.review_status IN ('pending', 'rejected')
     ORDER BY CASE WHEN w.review_status = 'pending' THEN 0 ELSE 1 END, w.created_at DESC`,
  ).all<WorkRow>();
  return jsonResponse(request, env, { works: (result.results ?? []).map(mapWorkRow) });
}

async function handleReviewWork(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限审核作品接口');
  }
  const existing = await env.DB.prepare('SELECT id, uses_bridge FROM works WHERE id = ?')
    .bind(workId)
    .first<{ id: string; uses_bridge: number }>();
  if (!existing) return errorResponse(request, env, 404, '作品不存在');
  if (Number(existing.uses_bridge) !== 1) {
    return errorResponse(request, env, 400, '该作品未使用作品接口，无需审核');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (body.status !== 'approved' && body.status !== 'rejected') {
    return errorResponse(request, env, 400, '无效的审核结果');
  }
  const note = text(body.note, 300);
  await env.DB.prepare(
    `UPDATE works
     SET review_status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ?
     WHERE id = ?`,
  )
    .bind(body.status, note, user.handle, new Date().toISOString(), workId)
    .run();
  const row = await loadWorkRow(env, workId);
  if (!row) return errorResponse(request, env, 404, '作品不存在');
  return jsonResponse(request, env, { work: mapWorkRow(row) });
}

async function handleGetWorkBridgeState(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const work = await env.DB.prepare(
    'SELECT id, review_status, uses_bridge FROM works WHERE id = ?',
  )
    .bind(workId)
    .first<{ id: string; review_status: string; uses_bridge: number }>();
  if (!work || work.review_status !== 'approved' || Number(work.uses_bridge) !== 1) {
    return errorResponse(request, env, 404, '作品不存在或未开放作品接口');
  }
  const user = await getSessionUser(env, request);
  if (!user || normalizeRole(user.access_role) === 'banned') {
    return jsonResponse(request, env, buildWorkBridgeState(null, null));
  }
  const points = await getAvailablePoints(env, user.id);
  return jsonResponse(request, env, buildWorkBridgeState(user, points));
}

const MAX_WORK_POINTS_DELTA = 500;
const MAX_WORK_POINTS_DAILY_ABS = 1000;
const MAX_WORK_SAVE_BYTES = 64 * 1024;
const CLOUD_FEATURE_OWNER_WORK_MESSAGE = '该作品暂未开放云存档/排行榜权限（目前仅限站长作为作者的作品）';

async function handleChangeWorkPoints(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录站点账号');
  if (normalizeRole(user.access_role) === 'banned') {
    return errorResponse(request, env, 403, '账号已被封禁，无法变更积分');
  }
  const work = await env.DB.prepare(
    'SELECT id, review_status, uses_bridge FROM works WHERE id = ?',
  )
    .bind(workId)
    .first<{ id: string; review_status: string; uses_bridge: number }>();
  if (!work || work.review_status !== 'approved' || Number(work.uses_bridge) !== 1) {
    return errorResponse(request, env, 404, '作品不存在或未开放作品接口');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const delta = body.delta;
  if (
    typeof delta !== 'number' ||
    !Number.isInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > MAX_WORK_POINTS_DELTA
  ) {
    return errorResponse(
      request,
      env,
      400,
      `积分变更量需为非零整数，且绝对值不超过 ${MAX_WORK_POINTS_DELTA}`,
    );
  }
  const reason = text(body.reason, 100);
  if (!reason) return errorResponse(request, env, 400, '请填写积分变更原因');
  const today = new Date().toISOString().slice(0, 10);
  const usedRow = await env.DB.prepare(
    `SELECT COALESCE(SUM(ABS(delta)), 0) AS used
     FROM work_point_logs
     WHERE user_id = ? AND work_id = ? AND substr(created_at, 1, 10) = ?`,
  )
    .bind(user.id, workId, today)
    .first<{ used: number }>();
  const used = Number(usedRow?.used ?? 0);
  if (used + Math.abs(delta) > MAX_WORK_POINTS_DAILY_ABS) {
    return errorResponse(
      request,
      env,
      400,
      `今日该作品的积分变更已达上限（${MAX_WORK_POINTS_DAILY_ABS}）`,
    );
  }
  const available = await getAvailablePoints(env, user.id);
  if (delta < 0 && available + delta < 0) {
    return errorResponse(request, env, 400, '积分不足');
  }
  await env.DB.prepare(
    `INSERT INTO work_point_logs (id, user_id, work_id, delta, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(crypto.randomUUID(), user.id, workId, delta, reason, new Date().toISOString())
    .run();
  const points = await getAvailablePoints(env, user.id);
  return jsonResponse(request, env, { delta, state: buildWorkBridgeState(user, points) });
}

async function requireCloudFeatureWork(
  request: Request,
  env: Env,
  workId: string,
): Promise<{ workId: string } | Response> {
  const work = await env.DB.prepare(
    `SELECT w.id, w.review_status, w.uses_bridge, u.access_role
     FROM works w JOIN users u ON u.id = w.author_id
     WHERE w.id = ?`,
  )
    .bind(workId)
    .first<{
      id: string;
      review_status: string;
      uses_bridge: number;
      access_role: string;
    }>();
  if (!work || work.review_status !== 'approved' || Number(work.uses_bridge) !== 1) {
    return errorResponse(request, env, 404, '作品不存在或未开放作品接口');
  }
  if (normalizeRole(work.access_role) !== 'owner') {
    return errorResponse(request, env, 403, CLOUD_FEATURE_OWNER_WORK_MESSAGE);
  }
  return { workId };
}

async function requireCloudUser(
  request: Request,
  env: Env,
  action: string,
): Promise<UserRow | Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录站点账号');
  if (normalizeRole(user.access_role) === 'banned') {
    return errorResponse(request, env, 403, `账号已被封禁，无法${action}`);
  }
  return user;
}

async function handleGetWorkSave(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await requireCloudUser(request, env, '读取云存档');
  if (user instanceof Response) return user;
  const access = await requireCloudFeatureWork(request, env, workId);
  if (access instanceof Response) return access;
  const row = await env.DB.prepare(
    'SELECT data_json, updated_at FROM work_saves WHERE work_id = ? AND user_id = ?',
  )
    .bind(workId, user.id)
    .first<{ data_json: string; updated_at: string }>();
  if (!row) return jsonResponse(request, env, { save: { data: null, updatedAt: null } });
  let data: unknown = null;
  try {
    data = JSON.parse(row.data_json);
  } catch {
    data = null;
  }
  return jsonResponse(request, env, { save: { data, updatedAt: row.updated_at } });
}

async function handleSetWorkSave(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await requireCloudUser(request, env, '写入云存档');
  if (user instanceof Response) return user;
  const access = await requireCloudFeatureWork(request, env, workId);
  if (access instanceof Response) return access;
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (!Object.prototype.hasOwnProperty.call(body, 'data')) {
    return errorResponse(request, env, 400, '请填写存档数据 data');
  }
  let dataJson: string | undefined;
  try {
    dataJson = JSON.stringify(body.data);
  } catch {
    dataJson = undefined;
  }
  if (typeof dataJson !== 'string') {
    return errorResponse(request, env, 400, '存档数据无法序列化');
  }
  const size = new TextEncoder().encode(dataJson).length;
  if (size > MAX_WORK_SAVE_BYTES) {
    return errorResponse(
      request,
      env,
      413,
      `存档过大，上限 ${MAX_WORK_SAVE_BYTES / 1024} KB`,
    );
  }
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO work_saves (work_id, user_id, data_json, size, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(work_id, user_id) DO UPDATE SET
       data_json = excluded.data_json,
       size = excluded.size,
       updated_at = excluded.updated_at`,
  )
    .bind(workId, user.id, dataJson, size, now)
    .run();
  return jsonResponse(request, env, { save: { data: body.data, updatedAt: now } });
}

interface LeaderboardRow {
  user_id: string;
  score: number;
  updated_at: string;
  handle: string;
  name: string;
}

async function buildWorkLeaderboard(
  env: Env,
  workId: string,
  user: UserRow | null,
  limit: number,
): Promise<WorkLeaderboard> {
  const result = await env.DB.prepare(
    `SELECT l.user_id, l.score, l.updated_at, u.handle, u.name
     FROM work_leaderboard l JOIN users u ON u.id = l.user_id
     WHERE l.work_id = ?
     ORDER BY l.score DESC, l.updated_at ASC
     LIMIT ?`,
  )
    .bind(workId, limit)
    .all<LeaderboardRow>();
  const entries: WorkLeaderboardEntry[] = (result.results ?? []).map((row, index) => ({
    rank: index + 1,
    accountId: row.user_id,
    handle: row.handle,
    name: row.name,
    score: Number(row.score),
    updatedAt: row.updated_at,
  }));
  let me: WorkLeaderboardEntry | null = null;
  if (user) {
    const meRow = await env.DB.prepare(
      `SELECT l.user_id, l.score, l.updated_at, u.handle, u.name
       FROM work_leaderboard l JOIN users u ON u.id = l.user_id
       WHERE l.work_id = ? AND l.user_id = ?`,
    )
      .bind(workId, user.id)
      .first<LeaderboardRow>();
    if (meRow) {
      const rankRow = await env.DB.prepare(
        `SELECT COUNT(*) + 1 AS rank FROM work_leaderboard
         WHERE work_id = ? AND (score > ? OR (score = ? AND updated_at < ?))`,
      )
        .bind(workId, meRow.score, meRow.score, meRow.updated_at)
        .first<{ rank: number }>();
      me = {
        rank: Number(rankRow?.rank ?? 1),
        accountId: user.id,
        handle: user.handle,
        name: user.name,
        score: Number(meRow.score),
        updatedAt: meRow.updated_at,
      };
    }
  }
  return { entries, me };
}

async function handleGetWorkLeaderboard(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const access = await requireCloudFeatureWork(request, env, workId);
  if (access instanceof Response) return access;
  const sessionUser = await getSessionUser(env, request);
  const user =
    sessionUser && normalizeRole(sessionUser.access_role) !== 'banned' ? sessionUser : null;
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
  const leaderboard = await buildWorkLeaderboard(env, workId, user, limit);
  return jsonResponse(request, env, { leaderboard });
}

async function handleSubmitWorkScore(
  request: Request,
  env: Env,
  workId: string,
): Promise<Response> {
  const user = await requireCloudUser(request, env, '提交排行榜分数');
  if (user instanceof Response) return user;
  const access = await requireCloudFeatureWork(request, env, workId);
  if (access instanceof Response) return access;
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const score = body.score;
  if (
    typeof score !== 'number' ||
    !Number.isFinite(score) ||
    Math.abs(score) > 1_000_000_000_000
  ) {
    return errorResponse(request, env, 400, 'score 需为有限数字');
  }
  const existing = await env.DB.prepare(
    'SELECT score FROM work_leaderboard WHERE work_id = ? AND user_id = ?',
  )
    .bind(workId, user.id)
    .first<{ score: number }>();
  const now = new Date().toISOString();
  if (!existing) {
    await env.DB.prepare(
      'INSERT INTO work_leaderboard (work_id, user_id, score, updated_at) VALUES (?, ?, ?, ?)',
    )
      .bind(workId, user.id, score, now)
      .run();
  } else if (score > Number(existing.score)) {
    await env.DB.prepare(
      'UPDATE work_leaderboard SET score = ?, updated_at = ? WHERE work_id = ? AND user_id = ?',
    )
      .bind(score, now, workId, user.id)
      .run();
  }
  const leaderboard = await buildWorkLeaderboard(env, workId, user, 50);
  return jsonResponse(request, env, { leaderboard });
}

async function handleCreateDiscussion(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');

  const title = text(body.title, 120);
  const titleEn = text(body.titleEn, 120);
  const summary = text(body.summary, 1000);
  const summaryEn = text(body.summaryEn, 1000);
  const tags = parseTags(body.tags);

  if (!title) return errorResponse(request, env, 400, '请填写中文标题');
  if (!summary) return errorResponse(request, env, 400, '请填写中文描述');

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO discussions
      (id, author_id, votes, title_zh, title_en, summary_zh, summary_en, tags_json, created_at)
     VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, user.id, title, titleEn, summary, summaryEn, JSON.stringify(tags), now)
    .run();

  const date = now.slice(0, 10);
  const discussion: Discussion = {
    id,
    author: user.handle,
    votes: 0,
    title: { zh: title, en: titleEn || title },
    summary: { zh: summary, en: summaryEn || summary },
    tags: tags.map((tag) => ({ zh: tag, en: tag })),
    replies: 0,
    time: { zh: date, en: date },
    repliesList: [],
  };
  return jsonResponse(request, env, { discussion }, 201);
}

async function handleCreateReply(
  request: Request,
  env: Env,
  discussionId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');

  const content = text(body.body, 2000);
  if (!content) return errorResponse(request, env, 400, '回复内容不能为空');

  const discussion = await env.DB.prepare('SELECT id FROM discussions WHERE id = ?')
    .bind(discussionId)
    .first<{ id: string }>();
  if (!discussion) return errorResponse(request, env, 404, '讨论不存在');

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO replies (id, discussion_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, discussionId, user.id, content, now)
    .run();

  const reply: DiscussionReply = {
    id,
    author: user.handle,
    body: content,
    createdAt: now,
  };
  return jsonResponse(request, env, { reply }, 201);
}

const TICKET_SELECT = `SELECT t.*, u.handle AS author_handle,
  (SELECT COUNT(*) FROM ticket_replies r WHERE r.ticket_id = t.id) AS reply_count
  FROM tickets t JOIN users u ON u.id = t.author_id`;

function isTicketStatus(value: unknown): value is TicketStatus {
  return typeof value === 'string' && TICKET_STATUSES.includes(value as TicketStatus);
}

function isTicketCategory(value: unknown): value is TicketCategory {
  return typeof value === 'string' && TICKET_CATEGORIES.includes(value as TicketCategory);
}

async function findTicketRow(env: Env, ticketId: string): Promise<TicketRow | null> {
  return env.DB.prepare(`${TICKET_SELECT} WHERE t.id = ?`)
    .bind(ticketId)
    .first<TicketRow>();
}

async function loadTicketDetail(env: Env, ticketId: string): Promise<TicketDetail | null> {
  const row = await findTicketRow(env, ticketId);
  if (!row) return null;
  const replies = await env.DB.prepare(
    `SELECT r.id, r.ticket_id, r.body, r.created_at, u.handle AS author_handle
     FROM ticket_replies r JOIN users u ON u.id = r.author_id
     WHERE r.ticket_id = ? ORDER BY r.created_at ASC`,
  )
    .bind(ticketId)
    .all<TicketReplyRow>();
  return {
    ...mapTicketSummaryRow(row),
    body: row.body,
    repliesList: (replies.results ?? []).map(mapTicketReplyRow),
  };
}

async function handleListTickets(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const manager = canAccessAdmin(normalizeRole(user.access_role));
  const result = manager
    ? await env.DB.prepare(`${TICKET_SELECT} ORDER BY t.urgent DESC, t.updated_at DESC`).all<TicketRow>()
    : await env.DB.prepare(
        `${TICKET_SELECT} WHERE t.author_id = ? ORDER BY t.urgent DESC, t.updated_at DESC`,
      )
        .bind(user.id)
        .all<TicketRow>();
  return jsonResponse(request, env, {
    tickets: (result.results ?? []).map(mapTicketSummaryRow),
  });
}

async function handleCreateTicket(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const title = text(body.title, 120);
  const content = text(body.body, 4000);
  const category: TicketCategory = isTicketCategory(body.category) ? body.category : 'other';
  if (!title) return errorResponse(request, env, 400, '请填写标题');
  if (!content) return errorResponse(request, env, 400, '请填写详细描述');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO tickets
      (id, author_id, title, category, body, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
  )
    .bind(id, user.id, title, category, content, now, now)
    .run();
  const ticket: TicketDetail = {
    id,
    author: user.handle,
    title,
    category,
    body: content,
    status: 'open',
    replies: 0,
    createdAt: now,
    updatedAt: now,
    repliesList: [],
  };
  return jsonResponse(request, env, { ticket }, 201);
}

async function handleGetTicket(
  request: Request,
  env: Env,
  ticketId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const row = await findTicketRow(env, ticketId);
  if (!row) return errorResponse(request, env, 404, '工单不存在');
  const manager = canAccessAdmin(normalizeRole(user.access_role));
  if (!manager && row.author_id !== user.id) {
    return errorResponse(request, env, 403, '没有权限查看该工单');
  }
  const ticket = await loadTicketDetail(env, ticketId);
  if (!ticket) return errorResponse(request, env, 404, '工单不存在');
  return jsonResponse(request, env, { ticket });
}

async function handleCreateTicketReply(
  request: Request,
  env: Env,
  ticketId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const row = await findTicketRow(env, ticketId);
  if (!row) return errorResponse(request, env, 404, '工单不存在');
  const manager = canAccessAdmin(normalizeRole(user.access_role));
  if (!manager && row.author_id !== user.id) {
    return errorResponse(request, env, 403, '没有权限回复该工单');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const content = text(body.body, 3000);
  if (!content) return errorResponse(request, env, 400, '回复内容不能为空');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO ticket_replies (id, ticket_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(id, ticketId, user.id, content, now),
    env.DB.prepare('UPDATE tickets SET updated_at = ? WHERE id = ?').bind(now, ticketId),
  ]);
  const reply: TicketReply = {
    id,
    author: user.handle,
    body: content,
    createdAt: now,
  };
  return jsonResponse(request, env, { reply }, 201);
}

async function handleUpdateTicketStatus(
  request: Request,
  env: Env,
  ticketId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限修改工单状态');
  }
  const existing = await env.DB.prepare('SELECT id FROM tickets WHERE id = ?')
    .bind(ticketId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '工单不存在');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (!isTicketStatus(body.status)) return errorResponse(request, env, 400, '无效的工单状态');
  await env.DB.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?')
    .bind(body.status, new Date().toISOString(), ticketId)
    .run();
  const ticket = await loadTicketDetail(env, ticketId);
  if (!ticket) return errorResponse(request, env, 404, '工单不存在');
  return jsonResponse(request, env, { ticket });
}

async function handleMakeTicketUrgent(
  request: Request,
  env: Env,
  ticketId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const row = await findTicketRow(env, ticketId);
  if (!row) return errorResponse(request, env, 404, '工单不存在');
  if (row.author_id !== user.id) {
    return errorResponse(request, env, 403, '只能为自己的工单加急');
  }
  if (row.status === 'resolved' || row.status === 'closed') {
    return errorResponse(request, env, 400, '该工单已结束，无需加急');
  }
  if (Number(row.urgent) === 1) {
    return errorResponse(request, env, 409, '该工单已加急');
  }
  const item = pointShopItemDef(TICKET_URGENT_ITEM_KEY);
  if (!item) return errorResponse(request, env, 500, '商品配置异常');
  if (!(await insertPointShopPurchase(env, user.id, item.key, item.price, { ticketId }))) {
    return errorResponse(request, env, 400, '积分不足');
  }
  await env.DB.prepare('UPDATE tickets SET urgent = 1 WHERE id = ?').bind(ticketId).run();
  const [ticket, pointShop, points] = await Promise.all([
    loadTicketDetail(env, ticketId),
    buildPointShopState(env, user.id),
    getAvailablePoints(env, user.id),
  ]);
  if (!ticket) return errorResponse(request, env, 404, '工单不存在');
  return jsonResponse(request, env, { ticket, pointShop, points }, 201);
}

function formatUtcMinute(iso: string): string {
  return `${iso.slice(0, 16).replace('T', ' ')} UTC`;
}

async function expireBans(env: Env): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users
     SET access_role = CASE
           WHEN ban_previous_role IN ('member', 'developer', 'admin') THEN ban_previous_role
           ELSE 'member'
         END,
         ban_reason = '',
         ban_expires_at = NULL,
         ban_previous_role = ''
     WHERE access_role = 'banned'
       AND ban_expires_at IS NOT NULL
       AND ban_expires_at <= ?`,
  )
    .bind(now)
    .run();
}

async function handleSetRole(
  request: Request,
  env: Env,
  handle: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canManageRoles(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理权限组');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const accessRole = body.accessRole;
  if (
    accessRole !== 'member' &&
    accessRole !== 'developer' &&
    accessRole !== 'admin' &&
    accessRole !== 'banned'
  ) {
    return errorResponse(request, env, 400, '无效的权限组');
  }
  const reason = text(body.reason, 120);
  if (accessRole === 'banned' && !reason) {
    return errorResponse(request, env, 400, '请填写封禁原因');
  }
  let banExpiresAt: string | null = null;
  if (
    accessRole === 'banned' &&
    body.banExpiresAt !== undefined &&
    body.banExpiresAt !== null &&
    body.banExpiresAt !== ''
  ) {
    if (typeof body.banExpiresAt !== 'string') {
      return errorResponse(request, env, 400, '封禁结束时间格式不正确');
    }
    const banExpiresMs = Date.parse(body.banExpiresAt);
    if (!Number.isFinite(banExpiresMs)) {
      return errorResponse(request, env, 400, '封禁结束时间格式不正确');
    }
    if (banExpiresMs <= Date.now()) {
      return errorResponse(request, env, 400, '封禁结束时间需晚于当前时间');
    }
    banExpiresAt = new Date(banExpiresMs).toISOString();
  }
  if (handle === user.handle) {
    return errorResponse(request, env, 400, '不能在网页上修改自己的权限组');
  }
  const target = await env.DB.prepare('SELECT * FROM users WHERE handle = ?')
    .bind(handle)
    .first<UserRow>();
  if (!target) return errorResponse(request, env, 404, '账号不存在');
  if (normalizeRole(target.access_role) === 'owner') {
    return errorResponse(request, env, 403, '不能修改站长的权限组');
  }
  const oldRole = normalizeRole(target.access_role);
  const restoreRole =
    oldRole === 'banned' &&
    target.ban_previous_role &&
    ['member', 'developer', 'admin'].includes(target.ban_previous_role)
      ? target.ban_previous_role
      : oldRole === 'banned'
        ? 'member'
        : oldRole;
  const banPreviousRole = accessRole === 'banned' ? restoreRole : '';
  const banReason = accessRole === 'banned' ? reason : '';
  await env.DB.prepare(
    `UPDATE users
     SET access_role = ?, ban_reason = ?, ban_expires_at = ?, ban_previous_role = ?
     WHERE id = ?`,
  )
    .bind(accessRole, banReason, banExpiresAt, banPreviousRole, target.id)
    .run();
  if (accessRole === 'banned') {
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id).run();
  }
  if (oldRole !== accessRole) {
    const untilSuffixZh =
      accessRole === 'banned' && banExpiresAt
        ? `，封禁至 ${formatUtcMinute(banExpiresAt)}`
        : '';
    const untilSuffixEn =
      accessRole === 'banned' && banExpiresAt
        ? `, banned until ${formatUtcMinute(banExpiresAt)}`
        : '';
    const reasonSuffixZh = accessRole === 'banned' ? `（原因：${reason}${untilSuffixZh}）` : '';
    const reasonSuffixEn = accessRole === 'banned' ? ` (reason: ${reason}${untilSuffixEn})` : '';
    await createAnnouncementRow(
      env,
      'role',
      { zh: `@${handle} 的权限变更`, en: `Role change for @${handle}` },
      {
        zh: `@${handle} 的权限组由「${ROLE_LABELS[oldRole].zh}」调整为「${ROLE_LABELS[accessRole].zh}」${reasonSuffixZh}。`,
        en: `@${handle} was changed from ${ROLE_LABELS[oldRole].en} to ${ROLE_LABELS[accessRole].en}${reasonSuffixEn}.`,
      },
      user.handle,
    );
  }
  const account: Account = toAccount({
    ...target,
    access_role: accessRole,
    ban_reason: banReason,
    ban_expires_at: banExpiresAt,
    ban_previous_role: banPreviousRole,
  });
  return jsonResponse(request, env, { account });
}

async function createAnnouncementRow(
  env: Env,
  kind: 'role' | 'custom',
  title: { zh: string; en: string },
  body: { zh: string; en: string },
  author: string,
  options: { pinned?: boolean; link?: AnnouncementLink | null } = {},
): Promise<Announcement> {
  const pinned = Boolean(options.pinned);
  const link = options.link ?? null;
  const linkLabelZh = link?.label?.zh ?? '';
  const linkLabelEn = link?.label?.en ?? '';
  const announcement: Announcement = {
    id: crypto.randomUUID(),
    kind,
    title,
    body,
    author,
    createdAt: new Date().toISOString(),
    ...(pinned ? { pinned: true } : {}),
    ...(link ? { link } : {}),
  };
  await env.DB.prepare(
    `INSERT INTO announcements
      (id, kind, title_zh, title_en, body_zh, body_en, author, created_at, pinned, link_url, link_label_zh, link_label_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      announcement.id,
      announcement.kind,
      announcement.title.zh,
      announcement.title.en,
      announcement.body.zh,
      announcement.body.en,
      announcement.author,
      announcement.createdAt,
      pinned ? 1 : 0,
      link?.url ?? '',
      linkLabelZh,
      linkLabelEn,
    )
    .run();
  return announcement;
}

const MAX_PINNED_ANNOUNCEMENTS = 3;
const MAX_ANNOUNCEMENT_BODY = 5000;
const ANNOUNCEMENT_LINK_PATTERN = /^(?:https?:\/\/\S+|#\/\S*)$/i;

async function handleCreateAnnouncement(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限发布公告');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const title = text(body.title, 80);
  const titleEn = text(body.titleEn, 80);
  const content = text(body.body, MAX_ANNOUNCEMENT_BODY);
  const contentEn = text(body.bodyEn, MAX_ANNOUNCEMENT_BODY);
  if (!title) return errorResponse(request, env, 400, '请填写公告标题');
  if (!content) return errorResponse(request, env, 400, '请填写公告内容');
  const rawLinkUrl = text(body.linkUrl, 1000);
  if (rawLinkUrl && !ANNOUNCEMENT_LINK_PATTERN.test(rawLinkUrl)) {
    return errorResponse(request, env, 400, '跳转链接需以 http://、https:// 或 #/ 开头');
  }
  const linkLabel = text(body.linkLabel, 60);
  const linkLabelEn = text(body.linkLabelEn, 60);
  const link: AnnouncementLink | null = rawLinkUrl
    ? {
        url: rawLinkUrl,
        ...(linkLabel || linkLabelEn
          ? { label: { zh: linkLabel || linkLabelEn, en: linkLabelEn || linkLabel } }
          : {}),
      }
    : null;
  const pinned = body.pinned === true;
  if (pinned) {
    const pinnedCount = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM announcements WHERE pinned = 1',
    ).first<{ n: number }>();
    if (Number(pinnedCount?.n ?? 0) >= MAX_PINNED_ANNOUNCEMENTS) {
      return errorResponse(request, env, 400, `最多置顶 ${MAX_PINNED_ANNOUNCEMENTS} 条公告`);
    }
  }
  const announcement = await createAnnouncementRow(
    env,
    'custom',
    { zh: title, en: titleEn || title },
    { zh: content, en: contentEn || content },
    user.handle,
    { pinned, link },
  );
  return jsonResponse(request, env, { announcement }, 201);
}

async function handleSetAnnouncementPin(
  request: Request,
  env: Env,
  announcementId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限置顶公告');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (typeof body.pinned !== 'boolean') {
    return errorResponse(request, env, 400, '请提供 pinned 布尔值');
  }
  const row = await env.DB.prepare('SELECT * FROM announcements WHERE id = ?')
    .bind(announcementId)
    .first<AnnouncementRow>();
  if (!row) return errorResponse(request, env, 404, '公告不存在');
  if (row.kind !== 'custom') {
    return errorResponse(request, env, 400, '只有自定义公告可以置顶');
  }
  if (body.pinned) {
    const pinnedCount = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM announcements WHERE pinned = 1 AND id != ?',
    )
      .bind(announcementId)
      .first<{ n: number }>();
    if (Number(pinnedCount?.n ?? 0) >= MAX_PINNED_ANNOUNCEMENTS) {
      return errorResponse(request, env, 400, `最多置顶 ${MAX_PINNED_ANNOUNCEMENTS} 条公告`);
    }
  }
  await env.DB.prepare('UPDATE announcements SET pinned = ? WHERE id = ?')
    .bind(body.pinned ? 1 : 0, announcementId)
    .run();
  row.pinned = body.pinned ? 1 : 0;
  return jsonResponse(request, env, { announcement: mapAnnouncementRow(row) });
}

async function handleUpdateAnnouncement(
  request: Request,
  env: Env,
  announcementId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限编辑公告');
  }
  const row = await env.DB.prepare('SELECT * FROM announcements WHERE id = ?')
    .bind(announcementId)
    .first<AnnouncementRow>();
  if (!row) return errorResponse(request, env, 404, '公告不存在');
  if (row.kind !== 'custom') {
    return errorResponse(request, env, 400, '只有自定义公告可以编辑');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const title = text(body.title, 80);
  const titleEn = text(body.titleEn, 80);
  const content = text(body.body, MAX_ANNOUNCEMENT_BODY);
  const contentEn = text(body.bodyEn, MAX_ANNOUNCEMENT_BODY);
  if (!title) return errorResponse(request, env, 400, '请填写公告标题');
  if (!content) return errorResponse(request, env, 400, '请填写公告内容');
  const rawLinkUrl = text(body.linkUrl, 1000);
  if (rawLinkUrl && !ANNOUNCEMENT_LINK_PATTERN.test(rawLinkUrl)) {
    return errorResponse(request, env, 400, '跳转链接需以 http://、https:// 或 #/ 开头');
  }
  const linkLabel = text(body.linkLabel, 60);
  const linkLabelEn = text(body.linkLabelEn, 60);
  const pinned = body.pinned === true;
  if (pinned) {
    const pinnedCount = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM announcements WHERE pinned = 1 AND id != ?',
    )
      .bind(announcementId)
      .first<{ n: number }>();
    if (Number(pinnedCount?.n ?? 0) >= MAX_PINNED_ANNOUNCEMENTS) {
      return errorResponse(request, env, 400, `最多置顶 ${MAX_PINNED_ANNOUNCEMENTS} 条公告`);
    }
  }
  await env.DB.prepare(
    `UPDATE announcements
     SET title_zh = ?, title_en = ?, body_zh = ?, body_en = ?,
         pinned = ?, link_url = ?, link_label_zh = ?, link_label_en = ?
     WHERE id = ?`,
  )
    .bind(
      title,
      titleEn || title,
      content,
      contentEn || content,
      pinned ? 1 : 0,
      rawLinkUrl,
      linkLabel,
      linkLabelEn,
      announcementId,
    )
    .run();
  row.title_zh = title;
  row.title_en = titleEn || title;
  row.body_zh = content;
  row.body_en = contentEn || content;
  row.pinned = pinned ? 1 : 0;
  row.link_url = rawLinkUrl;
  row.link_label_zh = linkLabel;
  row.link_label_en = linkLabelEn;
  return jsonResponse(request, env, { announcement: mapAnnouncementRow(row) });
}

async function handleDeleteAnnouncement(
  request: Request,
  env: Env,
  announcementId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限删除公告');
  }
  const row = await env.DB.prepare('SELECT id, kind FROM announcements WHERE id = ?')
    .bind(announcementId)
    .first<{ id: string; kind: string }>();
  if (!row) return errorResponse(request, env, 404, '公告不存在');
  if (row.kind !== 'custom') {
    return errorResponse(request, env, 400, '只有自定义公告可以删除');
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM announcement_reads WHERE announcement_id = ?').bind(
      announcementId,
    ),
    env.DB.prepare('DELETE FROM announcements WHERE id = ?').bind(announcementId),
  ]);
  return jsonResponse(request, env, { ok: true });
}

interface HuntActivityRow {
  id: string;
  title: string;
  description: string;
  active: number;
  reward_type: string;
  reward_points: number;
  reward_theme_id: string;
  created_by: string;
  created_at: string;
  ends_at: string | null;
}

interface HuntTargetRow {
  id: string;
  activity_id: string;
  content_type: string;
  content: string;
  placement: string;
  created_at: string;
}

function mapHuntTarget(row: HuntTargetRow): HuntTarget {
  return {
    id: row.id,
    contentType: row.content_type === 'svg' ? 'svg' : 'text',
    content: row.content,
    placement: row.placement,
  };
}

function isHuntEffectivelyActive(row: HuntActivityRow, now = Date.now()): boolean {
  if (Number(row.active) !== 1) return false;
  if (!row.ends_at) return true;
  const until = Date.parse(row.ends_at);
  return Number.isFinite(until) && until > now;
}

async function buildHuntResponse(
  env: Env,
  row: HuntActivityRow,
  userId: string | null,
  completionCount?: number,
): Promise<Hunt> {
  const targetsResult = await env.DB.prepare(
    'SELECT * FROM hunt_targets WHERE activity_id = ? ORDER BY created_at ASC, id ASC',
  )
    .bind(row.id)
    .all<HuntTargetRow>();
  const hunt: Hunt = {
    id: row.id,
    title: row.title,
    description: row.description,
    active: Number(row.active) === 1,
    rewardType: row.reward_type === 'theme' ? 'theme' : 'points',
    rewardPoints: Number(row.reward_points) || 0,
    ...(row.reward_theme_id ? { rewardThemeId: row.reward_theme_id } : {}),
    createdBy: row.created_by,
    createdAt: row.created_at,
    ...(row.ends_at ? { endsAt: row.ends_at } : {}),
    targets: (targetsResult.results ?? []).map(mapHuntTarget),
    foundTargetIds: [],
    completed: false,
  };
  if (userId) {
    const [finds, completion, hints] = await Promise.all([
      env.DB.prepare(
        'SELECT target_id FROM hunt_finds WHERE user_id = ? AND activity_id = ?',
      )
        .bind(userId, row.id)
        .all<{ target_id: string }>(),
      env.DB.prepare(
        'SELECT completed_at FROM hunt_completions WHERE user_id = ? AND activity_id = ?',
      )
        .bind(userId, row.id)
        .first<{ completed_at: string }>(),
      env.DB.prepare('SELECT target_id FROM hunt_hints WHERE user_id = ? AND activity_id = ?')
        .bind(userId, row.id)
        .all<{ target_id: string }>(),
    ]);
    hunt.foundTargetIds = (finds.results ?? []).map((item) => item.target_id);
    hunt.hintedTargetIds = (hints.results ?? []).map((item) => item.target_id);
    if (completion) {
      hunt.completed = true;
      hunt.completedAt = completion.completed_at;
    }
  }
  if (completionCount !== undefined) hunt.completionCount = completionCount;
  return hunt;
}

async function handleListHunts(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  const rows = await env.DB.prepare(
    'SELECT * FROM hunt_activities ORDER BY created_at DESC, id DESC',
  ).all<HuntActivityRow>();
  const now = Date.now();
  const activeRows = (rows.results ?? []).filter((row) => isHuntEffectivelyActive(row, now));
  const hunts = await Promise.all(
    activeRows.map((row) => buildHuntResponse(env, row, user?.id ?? null)),
  );
  return jsonResponse(request, env, { hunts });
}

async function handleListAdminHunts(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理找一找活动');
  }
  const [rows, counts] = await Promise.all([
    env.DB.prepare('SELECT * FROM hunt_activities ORDER BY created_at DESC, id DESC').all<
      HuntActivityRow
    >(),
    env.DB.prepare(
      'SELECT activity_id, COUNT(*) AS n FROM hunt_completions GROUP BY activity_id',
    ).all<{ activity_id: string; n: number }>(),
  ]);
  const countMap = new Map(
    (counts.results ?? []).map((item) => [item.activity_id, Number(item.n) || 0]),
  );
  const hunts = await Promise.all(
    (rows.results ?? []).map((row) =>
      buildHuntResponse(env, row, null, countMap.get(row.id) ?? 0),
    ),
  );
  return jsonResponse(request, env, { hunts });
}

async function handleCreateHunt(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限创建找一找活动');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const title = text(body.title, 60);
  const description = text(body.description, 500);
  if (!title) return errorResponse(request, env, 400, '请填写活动标题');
  const rewardTypeRaw = body.rewardType;
  if (rewardTypeRaw !== 'points' && rewardTypeRaw !== 'theme') {
    return errorResponse(request, env, 400, '请选择奖励类型');
  }
  const rewardType: HuntRewardType = rewardTypeRaw;
  let rewardPoints = 0;
  let rewardThemeId = '';
  if (rewardType === 'points') {
    if (
      typeof body.rewardPoints !== 'number' ||
      !Number.isInteger(body.rewardPoints) ||
      body.rewardPoints < 1 ||
      body.rewardPoints > 1_000_000
    ) {
      return errorResponse(request, env, 400, '积分奖励需为 1–1000000 的整数');
    }
    rewardPoints = body.rewardPoints;
  } else {
    const themeId = text(body.rewardThemeId, 64);
    if (!themeId || !/^[A-Za-z0-9_-]{1,64}$/.test(themeId)) {
      return errorResponse(request, env, 400, '请选择奖励主题');
    }
    const catalog = await getThemeCatalog(env);
    const theme = catalog.find((item) => item.id === themeId);
    if (!theme || theme.id === 'default') {
      return errorResponse(request, env, 400, '奖励主题不存在');
    }
    rewardThemeId = theme.id;
  }
  let endsAt: string | null = null;
  const endsInput = text(body.endsAt, 40);
  if (endsInput) {
    const parsed = Date.parse(endsInput);
    if (!Number.isFinite(parsed)) return errorResponse(request, env, 400, '结束时间格式不正确');
    if (parsed <= Date.now()) return errorResponse(request, env, 400, '结束时间需晚于当前时间');
    endsAt = new Date(parsed).toISOString();
  }
  if (!Array.isArray(body.targets) || body.targets.length < 1 || body.targets.length > 20) {
    return errorResponse(request, env, 400, '请添加 1–20 个目标');
  }
  const targets: { contentType: HuntTargetType; content: string; placement: string }[] = [];
  for (let index = 0; index < body.targets.length; index += 1) {
    const raw = body.targets[index];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return errorResponse(request, env, 400, `第 ${index + 1} 个目标格式错误`);
    }
    const item = raw as Record<string, unknown>;
    if (item.contentType !== 'text' && item.contentType !== 'svg') {
      return errorResponse(request, env, 400, `第 ${index + 1} 个目标类型需为文字或 SVG`);
    }
    const rawContent = typeof item.content === 'string' ? item.content.trim() : '';
    let content: string;
    if (item.contentType === 'svg') {
      const sanitized = sanitizeHuntSvg(rawContent);
      if (!sanitized) {
        return errorResponse(
          request,
          env,
          400,
          `第 ${index + 1} 个 SVG 目标需为合法 SVG，且不能包含脚本、事件属性或危险内容`,
        );
      }
      content = sanitized;
    } else {
      if (!rawContent || rawContent.length > 200) {
        return errorResponse(request, env, 400, `第 ${index + 1} 个文字目标需为 1–200 字符`);
      }
      content = rawContent;
    }
    const placement =
      typeof item.placement === 'string' && item.placement.trim()
        ? item.placement.trim()
        : 'random';
    const normalizedPlacement = isValidHuntPlacement(placement)
      ? normalizeHuntPlacement(placement)
      : null;
    if (!normalizedPlacement) {
      return errorResponse(
        request,
        env,
        400,
        isSpecificWorkPage(placement)
          ? `第 ${index + 1} 个目标不能放在具体作品页面中，请更换页面或改用随机页面`
          : `第 ${index + 1} 个目标的显示页面无效：请选择随机页面或填写 #/ 站内链接`,
      );
    }
    targets.push({ contentType: item.contentType, content, placement: normalizedPlacement });
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const statements = [
    env.DB.prepare(
      `INSERT INTO hunt_activities
        (id, title, description, active, reward_type, reward_points, reward_theme_id, created_by, created_at, ends_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id,
      title,
      description,
      rewardType,
      rewardPoints,
      rewardThemeId,
      user.handle,
      now,
      endsAt,
    ),
    ...targets.map((target) =>
      env.DB.prepare(
        `INSERT INTO hunt_targets (id, activity_id, content_type, content, placement, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        id,
        target.contentType,
        target.content,
        target.placement,
        now,
      ),
    ),
  ];
  await env.DB.batch(statements);
  const row = await env.DB.prepare('SELECT * FROM hunt_activities WHERE id = ?')
    .bind(id)
    .first<HuntActivityRow>();
  if (!row) return errorResponse(request, env, 500, '创建活动失败');
  const hunt = await buildHuntResponse(env, row, null, 0);
  return jsonResponse(request, env, { hunt }, 201);
}

async function handleToggleHunt(
  request: Request,
  env: Env,
  huntId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理找一找活动');
  }
  const body = await readJson(request);
  if (!body || typeof body.active !== 'boolean') {
    return errorResponse(request, env, 400, '请提供 active 布尔值');
  }
  const existing = await env.DB.prepare('SELECT id FROM hunt_activities WHERE id = ?')
    .bind(huntId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '活动不存在');
  await env.DB.prepare('UPDATE hunt_activities SET active = ? WHERE id = ?')
    .bind(body.active ? 1 : 0, huntId)
    .run();
  return jsonResponse(request, env, { ok: true, active: body.active });
}

async function handleDeleteHunt(
  request: Request,
  env: Env,
  huntId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限删除找一找活动');
  }
  const existing = await env.DB.prepare('SELECT id FROM hunt_activities WHERE id = ?')
    .bind(huntId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '活动不存在');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM hunt_finds WHERE activity_id = ?').bind(huntId),
    env.DB.prepare('DELETE FROM hunt_targets WHERE activity_id = ?').bind(huntId),
    env.DB.prepare('DELETE FROM hunt_activities WHERE id = ?').bind(huntId),
  ]);
  return jsonResponse(request, env, { ok: true });
}

async function handleFindHuntTarget(
  request: Request,
  env: Env,
  huntId: string,
  targetId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const activity = await env.DB.prepare('SELECT * FROM hunt_activities WHERE id = ?')
    .bind(huntId)
    .first<HuntActivityRow>();
  if (!activity || !isHuntEffectivelyActive(activity)) {
    return errorResponse(request, env, 404, '活动不存在或已结束');
  }
  const target = await env.DB.prepare(
    'SELECT id FROM hunt_targets WHERE id = ? AND activity_id = ?',
  )
    .bind(targetId, huntId)
    .first<{ id: string }>();
  if (!target) return errorResponse(request, env, 404, '目标不存在');
  const existingCompletion = await env.DB.prepare(
    'SELECT completed_at FROM hunt_completions WHERE user_id = ? AND activity_id = ?',
  )
    .bind(user.id, huntId)
    .first<{ completed_at: string }>();
  if (existingCompletion) {
    return jsonResponse(request, env, {
      hunt: await buildHuntResponse(env, activity, user.id),
      newlyCompleted: false,
    });
  }
  await env.DB.prepare(
    `INSERT OR IGNORE INTO hunt_finds (user_id, activity_id, target_id, found_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(user.id, huntId, targetId, new Date().toISOString())
    .run();
  const [foundCount, targetCount] = await Promise.all([
    env.DB.prepare(
      'SELECT COUNT(*) AS n FROM hunt_finds WHERE user_id = ? AND activity_id = ?',
    )
      .bind(user.id, huntId)
      .first<{ n: number }>(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM hunt_targets WHERE activity_id = ?')
      .bind(huntId)
      .first<{ n: number }>(),
  ]);
  let newlyCompleted = false;
  const total = Number(targetCount?.n ?? 0);
  if (total > 0 && Number(foundCount?.n ?? 0) >= total) {
    const now = new Date().toISOString();
    const statements = [
      env.DB.prepare(
        `INSERT OR IGNORE INTO hunt_completions
          (user_id, activity_id, title, reward_type, reward_points, reward_theme_id, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        user.id,
        huntId,
        activity.title,
        activity.reward_type === 'theme' ? 'theme' : 'points',
        activity.reward_type === 'theme' ? 0 : Number(activity.reward_points) || 0,
        activity.reward_type === 'theme' ? activity.reward_theme_id : '',
        now,
      ),
    ];
    if (activity.reward_type === 'theme' && activity.reward_theme_id) {
      statements.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO user_themes (user_id, theme_id, price_paid, unlocked_at)
           SELECT ?, ?, 0, ?
           WHERE EXISTS (
             SELECT 1 FROM hunt_completions WHERE user_id = ? AND activity_id = ?
           )`,
        ).bind(
          user.id,
          activity.reward_theme_id,
          now,
          user.id,
          huntId,
        ),
      );
    }
    const results = await env.DB.batch(statements);
    newlyCompleted = Number(results[0]?.meta?.changes ?? 0) === 1;
  }
  const hunt = await buildHuntResponse(env, activity, user.id);
  return jsonResponse(request, env, { hunt, newlyCompleted });
}

async function handleHintHuntTarget(
  request: Request,
  env: Env,
  huntId: string,
  targetId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const activity = await env.DB.prepare('SELECT * FROM hunt_activities WHERE id = ?')
    .bind(huntId)
    .first<HuntActivityRow>();
  if (!activity || !isHuntEffectivelyActive(activity)) {
    return errorResponse(request, env, 404, '活动不存在或已结束');
  }
  const target = await env.DB.prepare(
    'SELECT id FROM hunt_targets WHERE id = ? AND activity_id = ?',
  )
    .bind(targetId, huntId)
    .first<{ id: string }>();
  if (!target) return errorResponse(request, env, 404, '目标不存在');
  const existingHint = await env.DB.prepare(
    'SELECT 1 AS hinted FROM hunt_hints WHERE user_id = ? AND target_id = ?',
  )
    .bind(user.id, targetId)
    .first<{ hinted: number }>();
  if (existingHint) {
    const [hunt, pointShop, points] = await Promise.all([
      buildHuntResponse(env, activity, user.id),
      buildPointShopState(env, user.id),
      getAvailablePoints(env, user.id),
    ]);
    return jsonResponse(request, env, { hunt, pointShop, points });
  }
  const found = await env.DB.prepare(
    'SELECT 1 AS found FROM hunt_finds WHERE user_id = ? AND activity_id = ? AND target_id = ?',
  )
    .bind(user.id, huntId, targetId)
    .first<{ found: number }>();
  if (found) return errorResponse(request, env, 400, '该目标已找到，无需提示');
  const item = pointShopItemDef(HUNT_HINT_ITEM_KEY);
  if (!item) return errorResponse(request, env, 500, '商品配置异常');
  if (
    !(await insertPointShopPurchase(env, user.id, item.key, item.price, {
      activityId: huntId,
      targetId,
    }))
  ) {
    return errorResponse(request, env, 400, '积分不足');
  }
  await env.DB.prepare(
    `INSERT OR IGNORE INTO hunt_hints (user_id, activity_id, target_id, created_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(user.id, huntId, targetId, new Date().toISOString())
    .run();
  const [hunt, pointShop, points] = await Promise.all([
    buildHuntResponse(env, activity, user.id),
    buildPointShopState(env, user.id),
    getAvailablePoints(env, user.id),
  ]);
  return jsonResponse(request, env, { hunt, pointShop, points }, 201);
}

async function handleGetAnnouncementReads(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const result = await env.DB.prepare(
    'SELECT announcement_id FROM announcement_reads WHERE user_id = ?',
  )
    .bind(user.id)
    .all<{ announcement_id: string }>();
  const readIds = (result.results ?? []).map((row) => row.announcement_id);
  return jsonResponse(request, env, { readIds });
}

async function handleMarkAnnouncementRead(
  request: Request,
  env: Env,
  announcementId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!announcementId || announcementId.length > 200) {
    return errorResponse(request, env, 400, '无效的公告');
  }
  await env.DB.prepare(
    `INSERT OR IGNORE INTO announcement_reads (user_id, announcement_id, read_at)
     VALUES (?, ?, ?)`,
  )
    .bind(user.id, announcementId, new Date().toISOString())
    .run();
  return jsonResponse(request, env, { ok: true, announcementId });
}

const CHECKIN_POINTS = CHECKIN_BASE_POINTS;
const CHECKIN_TZ_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function checkinDate(offsetDays = 0): string {
  return new Date(Date.now() + CHECKIN_TZ_OFFSET_MS - offsetDays * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function previousCheckinDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

async function getCheckinState(env: Env, userId: string): Promise<CheckinState> {
  const today = checkinDate();
  const result = await env.DB.prepare(
    `SELECT checkin_date, points, base_points, bonus_points, makeup
     FROM check_ins WHERE user_id = ? ORDER BY checkin_date DESC`,
  )
    .bind(userId)
    .all<{
      checkin_date: string;
      points: number;
      base_points: number;
      bonus_points: number;
      makeup: number;
    }>();
  const rows = result.results ?? [];
  const dates = new Set(rows.map((row) => row.checkin_date));
  const points = await getAvailablePoints(env, userId);
  let cursor = dates.has(today) ? today : checkinDate(1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = previousCheckinDate(cursor);
  }
  const sortedDates = [...dates].sort();
  let longestStreak = 0;
  let currentRun = 0;
  let previous = '';
  for (const date of sortedDates) {
    if (previous && previousCheckinDate(date) === previous) currentRun += 1;
    else currentRun = 1;
    longestStreak = Math.max(longestStreak, currentRun);
    previous = date;
  }
  longestStreak = Math.max(longestStreak, streak);
  const month = today.slice(0, 7);
  const [year, monthNumber] = today.split('-').map(Number);
  const rowsByDate = new Map(rows.map((row) => [row.checkin_date, row]));
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days: CheckinState['days'] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const row = rowsByDate.get(date);
    let status: CheckinState['days'][number]['status'];
    if (date > today) status = 'future';
    else if (row) status = Number(row.makeup) === 1 ? 'makeup' : 'checked';
    else if (date === today) status = 'today';
    else status = 'missed';
    days.push({
      date,
      day,
      status,
      points: Number(row?.points ?? 0),
      bonusPoints: Number(row?.bonus_points ?? 0),
    });
  }
  const milestone = nextCheckinMilestone(streak);
  return {
    today,
    checkedInToday: dates.has(today),
    points,
    streak,
    checkInPoints: CHECKIN_POINTS,
    longestStreak,
    nextMilestoneDay: milestone.day,
    nextMilestoneReward: milestone.reward,
    month,
    days,
  };
}

/** 可用积分 = 签到 + 主题分成 - 已消费积分 + 作品接口变更 + 管理员调整 + 活动奖励积分。 */
async function getAvailablePoints(env: Env, userId: string): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT
       (SELECT COALESCE(SUM(points), 0) FROM check_ins WHERE user_id = ?) +
       (SELECT COALESCE(SUM(amount), 0) FROM theme_earnings WHERE user_id = ?) -
       (SELECT COALESCE(SUM(price_paid), 0) FROM user_themes WHERE user_id = ?) -
       (SELECT COALESCE(SUM(cost), 0) FROM point_shop_purchases WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM work_point_logs WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM point_adjustments WHERE user_id = ?) +
       (SELECT COALESCE(SUM(reward_points), 0) FROM hunt_completions WHERE user_id = ?) AS available`,
  )
    .bind(userId, userId, userId, userId, userId, userId, userId)
    .first<{ available: number }>();
  return Math.max(0, Number(row?.available ?? 0));
}

async function insertPointShopPurchase(
  env: Env,
  userId: string,
  itemKey: string,
  cost: number,
  context: Record<string, string> = {},
): Promise<boolean> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const result = await env.DB.prepare(
    `INSERT INTO point_shop_purchases (id, user_id, item_key, cost, context_json, created_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE (
       (SELECT COALESCE(SUM(points), 0) FROM check_ins WHERE user_id = ?) +
       (SELECT COALESCE(SUM(amount), 0) FROM theme_earnings WHERE user_id = ?) -
       (SELECT COALESCE(SUM(price_paid), 0) FROM user_themes WHERE user_id = ?) -
       (SELECT COALESCE(SUM(cost), 0) FROM point_shop_purchases WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM work_point_logs WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM point_adjustments WHERE user_id = ?) +
       (SELECT COALESCE(SUM(reward_points), 0) FROM hunt_completions WHERE user_id = ?)
     ) >= ?`,
  )
    .bind(
      id,
      userId,
      itemKey,
      cost,
      JSON.stringify(context),
      now,
      userId,
      userId,
      userId,
      userId,
      userId,
      userId,
      userId,
      cost,
    )
    .run();
  return Number(result.meta?.changes ?? 0) > 0;
}

async function buildPointShopState(env: Env, userId: string): Promise<PointShopState> {
  const [makeupPurchases, makeupUses, badges, hints, urgentTickets, checkins] =
    await Promise.all([
      env.DB.prepare(
        'SELECT COUNT(*) AS n FROM point_shop_purchases WHERE user_id = ? AND item_key = ?',
      )
        .bind(userId, MAKEUP_CARD_ITEM_KEY)
        .first<{ n: number }>(),
      env.DB.prepare(
        'SELECT COUNT(*) AS n FROM point_item_uses WHERE user_id = ? AND item_key = ?',
      )
        .bind(userId, MAKEUP_CARD_ITEM_KEY)
        .first<{ n: number }>(),
      env.DB.prepare(
        'SELECT badge_id FROM user_badges WHERE user_id = ? ORDER BY acquired_at ASC',
      )
        .bind(userId)
        .all<{ badge_id: string }>(),
      env.DB.prepare('SELECT target_id FROM hunt_hints WHERE user_id = ?')
        .bind(userId)
        .all<{ target_id: string }>(),
      env.DB.prepare(
        'SELECT id FROM tickets WHERE author_id = ? AND urgent = 1 ORDER BY updated_at DESC',
      )
        .bind(userId)
        .all<{ id: string }>(),
      env.DB.prepare('SELECT checkin_date FROM check_ins WHERE user_id = ?')
        .bind(userId)
        .all<{ checkin_date: string }>(),
    ]);
  const checkedDates = new Set((checkins.results ?? []).map((row) => row.checkin_date));
  const missedDates: string[] = [];
  for (let offset = 1; offset <= 7; offset += 1) {
    const date = checkinDate(offset);
    if (!checkedDates.has(date)) missedDates.push(date);
  }
  missedDates.sort();
  return {
    makeupCards: Math.max(
      0,
      Number(makeupPurchases?.n ?? 0) - Number(makeupUses?.n ?? 0),
    ),
    badges: (badges.results ?? []).map((row) => row.badge_id),
    hintedTargetIds: (hints.results ?? []).map((row) => row.target_id),
    urgentTicketIds: (urgentTickets.results ?? []).map((row) => row.id),
    missedDates,
  };
}

async function handleGetPointShop(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const pointShop = await buildPointShopState(env, user.id);
  return jsonResponse(request, env, { pointShop });
}

async function handleBuyPointShopItem(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const itemKey = text(body.itemKey, 40);
  if (itemKey === MAKEUP_CARD_ITEM_KEY) {
    const item = pointShopItemDef(MAKEUP_CARD_ITEM_KEY);
    if (!item) return errorResponse(request, env, 500, '商品配置异常');
    if (!(await insertPointShopPurchase(env, user.id, item.key, item.price))) {
      return errorResponse(request, env, 400, '积分不足');
    }
  } else if (itemKey === BADGE_ITEM_KEY) {
    const badgeId = text(body.badgeId, 60);
    const badge = pointShopBadgeDef(badgeId);
    if (!badge) return errorResponse(request, env, 400, '无效的徽章');
    const owned = await env.DB.prepare(
      'SELECT 1 AS owned FROM user_badges WHERE user_id = ? AND badge_id = ?',
    )
      .bind(user.id, badge.id)
      .first<{ owned: number }>();
    if (owned) return errorResponse(request, env, 409, '已经拥有该徽章');
    if (
      !(await insertPointShopPurchase(env, user.id, BADGE_ITEM_KEY, badge.price, {
        badgeId: badge.id,
      }))
    ) {
      return errorResponse(request, env, 400, '积分不足');
    }
    await env.DB.prepare(
      'INSERT OR IGNORE INTO user_badges (user_id, badge_id, acquired_at) VALUES (?, ?, ?)',
    )
      .bind(user.id, badge.id, new Date().toISOString())
      .run();
  } else {
    return errorResponse(request, env, 400, '无效的商品');
  }
  const [pointShop, points] = await Promise.all([
    buildPointShopState(env, user.id),
    getAvailablePoints(env, user.id),
  ]);
  return jsonResponse(request, env, { pointShop, points }, 201);
}

async function handleUseMakeupCard(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (text(body.itemKey, 40) !== MAKEUP_CARD_ITEM_KEY) {
    return errorResponse(request, env, 400, '无效的商品');
  }
  const date = text(body.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return errorResponse(request, env, 400, '补签日期格式不正确');
  }
  const state = await buildPointShopState(env, user.id);
  if (state.makeupCards <= 0) {
    return errorResponse(request, env, 400, '没有可用的补签卡');
  }
  if (!state.missedDates.includes(date)) {
    return errorResponse(request, env, 400, '只能补签最近 7 天内未签到的日期');
  }
  const now = new Date().toISOString();
  const insert = await env.DB.prepare(
    `INSERT OR IGNORE INTO check_ins
      (id, user_id, checkin_date, points, created_at, base_points, bonus_points, makeup)
     VALUES (?, ?, ?, 0, ?, 0, 0, 1)`,
  )
    .bind(crypto.randomUUID(), user.id, date, now)
    .run();
  if (Number(insert.meta?.changes ?? 0) === 0) {
    return errorResponse(request, env, 400, '该日期已签到');
  }
  await env.DB.prepare(
    `INSERT INTO point_item_uses (id, user_id, item_key, ref, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(crypto.randomUUID(), user.id, MAKEUP_CARD_ITEM_KEY, date, now)
    .run();
  const [pointShop, checkin, points] = await Promise.all([
    buildPointShopState(env, user.id),
    getCheckinState(env, user.id),
    getAvailablePoints(env, user.id),
  ]);
  return jsonResponse(request, env, { pointShop, checkin, points });
}

async function handleGetPointLedger(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const [
    checkins,
    earnings,
    purchases,
    workLogs,
    adjustments,
    huntRewards,
    shopPurchases,
    customThemes,
  ] = await Promise.all([
      env.DB.prepare(
        'SELECT id, points, bonus_points, created_at FROM check_ins WHERE user_id = ? AND points > 0 ORDER BY created_at DESC LIMIT 200',
      )
        .bind(user.id)
        .all<{ id: string; points: number; bonus_points: number; created_at: string }>(),
      env.DB.prepare(
        'SELECT id, theme_id, amount, created_at FROM theme_earnings WHERE user_id = ? ORDER BY created_at DESC LIMIT 200',
      )
        .bind(user.id)
        .all<{ id: string; theme_id: string; amount: number; created_at: string }>(),
      env.DB.prepare(
        'SELECT theme_id, price_paid, unlocked_at FROM user_themes WHERE user_id = ? AND price_paid > 0 ORDER BY unlocked_at DESC LIMIT 200',
      )
        .bind(user.id)
        .all<{ theme_id: string; price_paid: number; unlocked_at: string }>(),
      env.DB.prepare(
        'SELECT id, delta, reason, created_at FROM work_point_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 200',
      )
        .bind(user.id)
        .all<{ id: string; delta: number; reason: string; created_at: string }>(),
      env.DB.prepare(
        'SELECT id, delta, reason, created_by, created_at FROM point_adjustments WHERE user_id = ? ORDER BY created_at DESC LIMIT 200',
      )
        .bind(user.id)
        .all<{
          id: string;
          delta: number;
          reason: string;
          created_by: string;
          created_at: string;
        }>(),
      env.DB.prepare(
        `SELECT activity_id, title, reward_points, completed_at
         FROM hunt_completions
         WHERE user_id = ? AND reward_points > 0
         ORDER BY completed_at DESC LIMIT 200`,
      )
        .bind(user.id)
        .all<{
          activity_id: string;
          title: string;
          reward_points: number;
          completed_at: string;
        }>(),
      env.DB.prepare(
        `SELECT id, item_key, context_json, cost, created_at
         FROM point_shop_purchases
         WHERE user_id = ? ORDER BY created_at DESC LIMIT 200`,
      )
        .bind(user.id)
        .all<{
          id: string;
          item_key: string;
          context_json: string;
          cost: number;
          created_at: string;
        }>(),
      env.DB.prepare('SELECT id, name, name_en FROM custom_themes').all<{
        id: string;
        name: string;
        name_en: string;
      }>(),
    ]);
  const themeNames = new Map<string, string>();
  for (const theme of builtinThemeCatalog()) {
    themeNames.set(theme.id, theme.name.zh || theme.name.en);
  }
  for (const theme of customThemes.results ?? []) {
    themeNames.set(theme.id, theme.name || theme.name_en || theme.id);
  }
  const entries: PointLedgerEntry[] = [
    ...(checkins.results ?? []).map((row) => ({
      id: `checkin:${row.id}`,
      type: 'checkin' as const,
      delta: Number(row.points),
      reason:
        Number(row.bonus_points) > 0 ? '每日签到（含连续签到奖励）' : '每日签到',
      createdAt: row.created_at,
    })),
    ...(earnings.results ?? []).map((row) => ({
      id: `earning:${row.id}`,
      type: 'theme_earning' as const,
      delta: Number(row.amount),
      reason: `主题分成：${themeNames.get(row.theme_id) ?? row.theme_id}`,
      createdAt: row.created_at,
    })),
    ...(purchases.results ?? []).map((row) => ({
      id: `purchase:${row.theme_id}:${row.unlocked_at}`,
      type: 'theme_purchase' as const,
      delta: -Number(row.price_paid),
      reason: `兑换主题：${themeNames.get(row.theme_id) ?? row.theme_id}`,
      createdAt: row.unlocked_at,
    })),
    ...(workLogs.results ?? []).map((row) => ({
      id: `work:${row.id}`,
      type: 'work_points' as const,
      delta: Number(row.delta),
      reason: row.reason,
      createdAt: row.created_at,
    })),
    ...(adjustments.results ?? []).map((row) => ({
      id: `adjust:${row.id}`,
      type: 'admin_adjustment' as const,
      delta: Number(row.delta),
      reason: `管理员调整：${row.reason}（@${row.created_by}）`,
      createdAt: row.created_at,
    })),
    ...(huntRewards.results ?? []).map((row) => ({
      id: `hunt:${row.activity_id}`,
      type: 'activity_reward' as const,
      delta: Number(row.reward_points),
      reason: `找一找活动奖励：${row.title || row.activity_id}`,
      createdAt: row.completed_at,
    })),
    ...(shopPurchases.results ?? []).map((row) => {
      let context: { badgeId?: string; ticketId?: string; targetId?: string } = {};
      try {
        const parsed = JSON.parse(row.context_json || '{}') as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          context = parsed as typeof context;
        }
      } catch {
        // 忽略无法解析的上下文
      }
      return {
        id: `point-shop:${row.id}`,
        type: 'point_shop_purchase' as const,
        delta: -Number(row.cost),
        reason: pointShopPurchaseLabel(row.item_key, context),
        createdAt: row.created_at,
      };
    }),
  ].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
  const available = await getAvailablePoints(env, user.id);
  return jsonResponse(request, env, { available, entries: entries.slice(0, 300) });
}

async function handleGetPointAdjustments(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限查看积分调整');
  }
  const result = await env.DB.prepare(
    `SELECT a.id, a.delta, a.reason, a.created_by, a.created_at, u.handle
     FROM point_adjustments a JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 100`,
  ).all<{
    id: string;
    delta: number;
    reason: string;
    created_by: string;
    created_at: string;
    handle: string;
  }>();
  const adjustments: PointAdjustment[] = (result.results ?? []).map((row) => ({
    id: row.id,
    handle: row.handle,
    delta: Number(row.delta),
    reason: row.reason,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }));
  return jsonResponse(request, env, { adjustments });
}

async function handleAdjustPoints(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限调整积分');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const handle = text(body.handle, 40).toLowerCase();
  const reason = text(body.reason, 200);
  const delta = body.delta;
  if (!handle) return errorResponse(request, env, 400, '请填写账号用户名');
  if (!reason) return errorResponse(request, env, 400, '请填写调整原因');
  if (
    typeof delta !== 'number' ||
    !Number.isInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > 1_000_000
  ) {
    return errorResponse(request, env, 400, '积分调整量需为非零整数，且绝对值不超过 1000000');
  }
  const target = await env.DB.prepare('SELECT id, handle FROM users WHERE handle = ?')
    .bind(handle)
    .first<{ id: string; handle: string }>();
  if (!target) return errorResponse(request, env, 404, '账号不存在');
  const current = await getAvailablePoints(env, target.id);
  if (current + delta < 0) {
    return errorResponse(request, env, 400, '调整后积分不能为负');
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO point_adjustments (id, user_id, delta, reason, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, target.id, delta, reason, user.handle, now)
    .run();
  const available = await getAvailablePoints(env, target.id);
  const adjustment: PointAdjustment = {
    id,
    handle: target.handle,
    delta,
    reason,
    createdBy: user.handle,
    createdAt: now,
  };
  return jsonResponse(request, env, { adjustment, available }, 201);
}

const CUSTOM_THEME_SELECT = `SELECT t.*, u.handle AS author_handle
  FROM custom_themes t JOIN users u ON u.id = t.author_id`;

async function getApprovedCustomThemes(env: Env): Promise<CustomThemeRow[]> {
  const result = await env.DB.prepare(
    `${CUSTOM_THEME_SELECT} WHERE t.status = 'approved' ORDER BY t.created_at ASC`,
  ).all<CustomThemeRow>();
  return result.results ?? [];
}

interface PromotionRow {
  id: string;
  scope: string;
  theme_ids_json: string;
  discount_percent: number;
  reason: string;
  created_by: string;
  created_at: string;
  ends_at?: string | null;
}

function parsePromotionThemeIds(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function mapPromotionRow(row: PromotionRow): ShopPromotion {
  return {
    id: row.id,
    scope: row.scope === 'selected' ? 'selected' : 'all',
    themeIds: parsePromotionThemeIds(row.theme_ids_json),
    discountPercent: Number(row.discount_percent) || 0,
    reason: row.reason,
    createdBy: row.created_by,
    createdAt: row.created_at,
    endsAt: row.ends_at || null,
  };
}

function isPromotionActive(row: PromotionRow, now = new Date().toISOString()): boolean {
  return !row.ends_at || row.ends_at > now;
}

async function getPromotionRows(env: Env): Promise<PromotionRow[]> {
  const result = await env.DB.prepare(
    'SELECT * FROM shop_promotions ORDER BY created_at DESC',
  ).all<PromotionRow>();
  return result.results ?? [];
}

function bestPromotionForTheme(themeId: string, promotions: PromotionRow[]): PromotionRow | null {
  let best: PromotionRow | null = null;
  for (const row of promotions) {
    const applies =
      row.scope === 'all' ||
      (row.scope === 'selected' && parsePromotionThemeIds(row.theme_ids_json).includes(themeId));
    if (!applies) continue;
    if (!best || Number(row.discount_percent) > Number(best.discount_percent)) best = row;
  }
  return best;
}

function applyPromotion(item: ThemeCatalogItem, promo: PromotionRow | null): ThemeCatalogItem {
  if (!promo) return item;
  const discount = Math.max(0, Math.min(100, Math.round(Number(promo.discount_percent) || 0)));
  if (discount <= 0) return item;
  const originalPrice = item.price;
  const price = Math.max(0, Math.round((originalPrice * (100 - discount)) / 100));
  return {
    ...item,
    originalPrice,
    price,
    discountPercent: discount,
    promotionId: promo.id,
    promotionReason: promo.reason,
    ...(promo.ends_at ? { promotionEndsAt: promo.ends_at } : {}),
  };
}

/** 商店 / 设置使用的完整主题目录：内置主题 + 审核通过的用户投稿主题，并套用当前优惠。 */
async function getThemeCatalog(env: Env): Promise<ThemeCatalogItem[]> {
  const [rows, promotions] = await Promise.all([
    getApprovedCustomThemes(env),
    getPromotionRows(env),
  ]);
  const now = new Date().toISOString();
  const activePromotions = promotions.filter((row) => isPromotionActive(row, now));
  const custom = rows
    .map(mapCustomThemeCatalogItem)
    .filter((item): item is ThemeCatalogItem => Boolean(item));
  return [...builtinThemeCatalog(), ...custom].map((item) =>
    item.rewardOnly
      ? item
      : applyPromotion(item, bestPromotionForTheme(item.id, activePromotions)),
  );
}

async function handleGetThemes(request: Request, env: Env): Promise<Response> {
  return jsonResponse(request, env, { themes: await getThemeCatalog(env) });
}

async function getShopState(env: Env, user: UserRow): Promise<ShopState> {
  const isOwner = normalizeRole(user.access_role) === 'owner';
  const points = await getAvailablePoints(env, user.id);
  const catalog = await getThemeCatalog(env);
  if (isOwner) {
    return { points, isOwner: true, unlocked: catalog.map((theme) => theme.id) };
  }
  const result = await env.DB.prepare('SELECT theme_id FROM user_themes WHERE user_id = ?')
    .bind(user.id)
    .all<{ theme_id: string }>();
  const owned = new Set((result.results ?? []).map((row) => row.theme_id));
  const unlocked = catalog
    .filter(
      (theme) =>
        theme.id === 'default' ||
        (!theme.rewardOnly && (theme.originalPrice ?? theme.price) === 0) ||
        owned.has(theme.id) ||
        (theme.custom && theme.author === user.handle),
    )
    .map((theme) => theme.id);
  return { points, isOwner: false, unlocked };
}

async function handleGetShop(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const shop = await getShopState(env, user);
  return jsonResponse(request, env, { shop });
}

async function handleRedeemTheme(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const themeId = body.themeId;
  if (typeof themeId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(themeId)) {
    return errorResponse(request, env, 400, '无效的主题');
  }
  const catalog = await getThemeCatalog(env);
  const theme = catalog.find((item) => item.id === themeId);
  if (!theme) return errorResponse(request, env, 400, '无效的主题');
  if (theme.rewardOnly) {
    return errorResponse(request, env, 400, '该主题只能通过活动奖励获得，不能在商店兑换');
  }
  const basePrice = theme.originalPrice ?? theme.price;
  if (basePrice <= 0) {
    return errorResponse(request, env, 400, '该主题无需兑换');
  }
  if (normalizeRole(user.access_role) === 'owner') {
    return errorResponse(request, env, 400, '站长无需兑换主题');
  }
  if (theme.custom && theme.author === user.handle) {
    return errorResponse(request, env, 409, '这是你投稿的主题，无需兑换');
  }
  const existing = await env.DB.prepare(
    'SELECT 1 AS owned FROM user_themes WHERE user_id = ? AND theme_id = ?',
  )
    .bind(user.id, themeId)
    .first<{ owned: number }>();
  if (existing) return errorResponse(request, env, 409, '已经拥有该主题');

  const now = new Date().toISOString();
  const purchaseStatement = env.DB.prepare(
    `INSERT INTO user_themes (user_id, theme_id, price_paid, unlocked_at)
     SELECT ?, ?, ?, ?
     WHERE (
       (SELECT COALESCE(SUM(points), 0) FROM check_ins WHERE user_id = ?) +
       (SELECT COALESCE(SUM(amount), 0) FROM theme_earnings WHERE user_id = ?) -
       (SELECT COALESCE(SUM(price_paid), 0) FROM user_themes WHERE user_id = ?) -
       (SELECT COALESCE(SUM(cost), 0) FROM point_shop_purchases WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM work_point_logs WHERE user_id = ?) +
       (SELECT COALESCE(SUM(delta), 0) FROM point_adjustments WHERE user_id = ?) +
       (SELECT COALESCE(SUM(reward_points), 0) FROM hunt_completions WHERE user_id = ?)
     ) >= ?`,
  ).bind(
    user.id,
    theme.id,
    theme.price,
    now,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    user.id,
    theme.price,
  );
  const statements = [purchaseStatement];
  const commission = theme.custom ? themeAuthorShare(theme.price) : 0;
  if (commission > 0 && theme.author) {
    const author = await env.DB.prepare('SELECT id FROM users WHERE handle = ?')
      .bind(theme.author)
      .first<{ id: string }>();
    if (author && author.id !== user.id) {
      statements.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO theme_earnings
            (id, user_id, theme_id, buyer_id, amount, created_at)
           SELECT ?, ?, ?, ?, ?, ?
           WHERE EXISTS (
             SELECT 1 FROM user_themes WHERE user_id = ? AND theme_id = ? AND price_paid = ?
           )`,
        ).bind(
          crypto.randomUUID(),
          author.id,
          theme.id,
          user.id,
          commission,
          now,
          user.id,
          theme.id,
          theme.price,
        ),
      );
    }
  }
  const results = await env.DB.batch(statements);
  if (!results[0]?.meta?.changes) {
    const owned = await env.DB.prepare(
      'SELECT 1 AS owned FROM user_themes WHERE user_id = ? AND theme_id = ?',
    )
      .bind(user.id, theme.id)
      .first<{ owned: number }>();
    if (owned) return errorResponse(request, env, 409, '已经拥有该主题');
    return errorResponse(request, env, 400, '积分不足');
  }
  const shop = await getShopState(env, user);
  return jsonResponse(request, env, { shop, themeId: theme.id }, 201);
}

async function handleListPromotions(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  const rows = await getPromotionRows(env);
  const isAdmin = Boolean(
    user && canAccessAdmin(normalizeRole(user.access_role)),
  );
  const visible = isAdmin
    ? rows
    : rows.filter((row) => isPromotionActive(row, new Date().toISOString()));
  return jsonResponse(request, env, { promotions: visible.map(mapPromotionRow) });
}

async function handleCreatePromotion(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理商店优惠');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (body.scope !== 'all' && body.scope !== 'selected') {
    return errorResponse(request, env, 400, '无效的优惠范围');
  }
  const scope: PromotionScope = body.scope;
  const discountPercent = body.discountPercent;
  if (
    typeof discountPercent !== 'number' ||
    !Number.isInteger(discountPercent) ||
    discountPercent < 1 ||
    discountPercent > 100
  ) {
    return errorResponse(request, env, 400, '优惠比例需为 1–100 的整数');
  }
  const reason = text(body.reason, 100);
  if (!reason) return errorResponse(request, env, 400, '请填写优惠理由');
  let endsAt: string | null = null;
  if (body.endsAt !== undefined && body.endsAt !== null && body.endsAt !== '') {
    if (typeof body.endsAt !== 'string') {
      return errorResponse(request, env, 400, '优惠结束时间格式不正确');
    }
    const endsAtMs = Date.parse(body.endsAt);
    if (!Number.isFinite(endsAtMs)) {
      return errorResponse(request, env, 400, '优惠结束时间格式不正确');
    }
    if (endsAtMs <= Date.now()) {
      return errorResponse(request, env, 400, '优惠结束时间需晚于当前时间');
    }
    endsAt = new Date(endsAtMs).toISOString();
  }

  let themeIds: string[] = [];
  if (scope === 'selected') {
    const raw = Array.isArray(body.themeIds) ? body.themeIds : [];
    const catalog = await getThemeCatalog(env);
    const valid = new Set(catalog.map((item) => item.id));
    const invalid = raw.some((id) => typeof id !== 'string' || !valid.has(id));
    if (invalid) return errorResponse(request, env, 400, '包含无效的主题');
    themeIds = [
      ...new Set(
        raw.filter((id): id is string => typeof id === 'string' && valid.has(id)),
      ),
    ];
    if (themeIds.length === 0) {
      return errorResponse(request, env, 400, '请选择参与优惠的主题');
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO shop_promotions
      (id, scope, theme_ids_json, discount_percent, reason, created_by, created_at, ends_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, scope, JSON.stringify(themeIds), discountPercent, reason, user.handle, now, endsAt)
    .run();
  const promotion: ShopPromotion = {
    id,
    scope,
    themeIds,
    discountPercent,
    reason,
    createdBy: user.handle,
    createdAt: now,
    endsAt,
  };
  return jsonResponse(request, env, { promotion }, 201);
}

async function handleDeletePromotion(
  request: Request,
  env: Env,
  promotionId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限管理商店优惠');
  }
  const existing = await env.DB.prepare('SELECT id FROM shop_promotions WHERE id = ?')
    .bind(promotionId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '优惠不存在');
  await env.DB.prepare('DELETE FROM shop_promotions WHERE id = ?').bind(promotionId).run();
  return jsonResponse(request, env, { ok: true });
}

async function handleListThemeSubmissions(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const mineOnly = new URL(request.url).searchParams.get('scope') === 'mine';
  const manager = canAccessAdmin(normalizeRole(user.access_role));
  const result =
    !manager || mineOnly
      ? await env.DB.prepare(
          `${CUSTOM_THEME_SELECT} WHERE t.author_id = ? ORDER BY t.created_at DESC`,
        )
          .bind(user.id)
          .all<CustomThemeRow>()
      : await env.DB.prepare(`${CUSTOM_THEME_SELECT} ORDER BY t.created_at DESC`).all<CustomThemeRow>();
  const submissions = (result.results ?? [])
    .map(mapThemeSubmissionRow)
    .filter((item): item is ThemeSubmission => Boolean(item));
  return jsonResponse(request, env, { submissions });
}

async function handleCreateThemeSubmission(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const format = typeof body.format === 'string' ? body.format : '';
  if (!format) return errorResponse(request, env, 400, '请填写主题包 JSON');
  if (format.length > 300000) return errorResponse(request, env, 400, '主题包内容过长');
  let parsed: unknown;
  try {
    parsed = JSON.parse(format);
  } catch {
    return errorResponse(request, env, 400, 'JSON 格式不正确');
  }
  const draft = parseThemeSubmission(parsed);
  if (!draft) {
    return errorResponse(request, env, 400, '主题格式不正确，请检查名称、描述、价格和颜色字段');
  }
  const id = `theme-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO custom_themes
      (id, author_id, name, name_en, description, description_en, price, spec_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  )
    .bind(
      id,
      user.id,
      draft.name,
      draft.nameEn,
      draft.description,
      draft.descriptionEn,
      draft.price,
      JSON.stringify(draft.spec),
      now,
    )
    .run();
  const submission: ThemeSubmission = {
    id,
    author: user.handle,
    name: draft.name,
    nameEn: draft.nameEn,
    description: draft.description,
    descriptionEn: draft.descriptionEn,
    price: draft.price,
    spec: draft.spec,
    status: 'pending',
    reviewNote: '',
    createdAt: now,
  };
  return jsonResponse(request, env, { submission }, 201);
}

async function handleReviewThemeSubmission(
  request: Request,
  env: Env,
  submissionId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限审核主题');
  }
  const existing = await env.DB.prepare('SELECT id FROM custom_themes WHERE id = ?')
    .bind(submissionId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '投稿不存在');
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  if (body.status !== 'approved' && body.status !== 'rejected') {
    return errorResponse(request, env, 400, '无效的审核结果');
  }
  const note = text(body.note, 200);
  await env.DB.prepare(
    'UPDATE custom_themes SET status = ?, review_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?',
  )
    .bind(body.status, note, new Date().toISOString(), user.handle, submissionId)
    .run();
  const row = await env.DB.prepare(`${CUSTOM_THEME_SELECT} WHERE t.id = ?`)
    .bind(submissionId)
    .first<CustomThemeRow>();
  const submission = row ? mapThemeSubmissionRow(row) : null;
  if (!submission) return errorResponse(request, env, 404, '投稿不存在');
  return jsonResponse(request, env, { submission });
}

async function handleDelistThemeSubmission(
  request: Request,
  env: Env,
  submissionId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const existing = await env.DB.prepare(
    'SELECT id, author_id, status FROM custom_themes WHERE id = ?',
  )
    .bind(submissionId)
    .first<{ id: string; author_id: string; status: string }>();
  if (!existing) return errorResponse(request, env, 404, '主题不存在');
  const role = normalizeRole(user.access_role);
  const canDelist = canAccessAdmin(role) || existing.author_id === user.id;
  if (!canDelist) return errorResponse(request, env, 403, '没有权限下架这个主题');
  if (existing.status !== 'approved') {
    return errorResponse(request, env, 400, '只有已上架的主题可以下架');
  }
  await env.DB.prepare(
    "UPDATE custom_themes SET status = 'delisted', reviewed_at = ?, reviewed_by = ? WHERE id = ?",
  )
    .bind(new Date().toISOString(), user.handle, submissionId)
    .run();
  const row = await env.DB.prepare(`${CUSTOM_THEME_SELECT} WHERE t.id = ?`)
    .bind(submissionId)
    .first<CustomThemeRow>();
  const submission = row ? mapThemeSubmissionRow(row) : null;
  if (!submission) return errorResponse(request, env, 404, '主题不存在');
  return jsonResponse(request, env, { submission });
}

interface NewyearWishRow {
  body: string;
  created_at: string;
  updated_at: string;
  author: string;
  name: string;
}

function mapNewyearWish(row: NewyearWishRow): NewyearWish {
  return {
    author: row.author,
    name: row.name || row.author,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function buildNewyearState(
  env: Env,
  userId: string | null,
): Promise<NewyearState> {
  const wishSelect = `SELECT w.body, w.created_at, w.updated_at,
      u.handle AS author, u.name AS name
    FROM newyear_wishes w JOIN users u ON u.id = w.user_id`;
  const [wishesResult, totalRow, myRow] = await Promise.all([
    env.DB.prepare(`${wishSelect} ORDER BY w.updated_at DESC LIMIT 60`).all<NewyearWishRow>(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM newyear_wishes').first<{ n: number }>(),
    userId
      ? env.DB.prepare(`${wishSelect} WHERE w.user_id = ?`)
          .bind(userId)
          .first<NewyearWishRow>()
      : Promise.resolve(null),
  ]);
  return {
    wishes: (wishesResult.results ?? []).map(mapNewyearWish),
    total: Number(totalRow?.n ?? 0),
    myWish: myRow ? mapNewyearWish(myRow) : null,
    now: new Date().toISOString(),
  };
}

async function handleGetNewyear(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed(request, env);
  const user = await getSessionUser(env, request);
  const state = await buildNewyearState(env, user?.id ?? null);
  return jsonResponse(request, env, { state });
}

async function handleSubmitNewyearWish(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const nowMs = Date.now();
  if (nowMs < NEWYEAR_EVENT_START_MS) {
    return errorResponse(request, env, 400, '跨年活动尚未开始');
  }
  if (nowMs > NEWYEAR_EVENT_END_MS) {
    return errorResponse(request, env, 400, '跨年活动已结束');
  }
  const body = await readJson(request);
  if (!body) return errorResponse(request, env, 400, '请求格式错误');
  const content = typeof body.body === 'string' ? body.body.trim() : '';
  if (!content) return errorResponse(request, env, 400, '请填写你的跨年愿望');
  if (content.length > NEWYEAR_WISH_MAX_LENGTH) {
    return errorResponse(
      request,
      env,
      400,
      `愿望最长 ${NEWYEAR_WISH_MAX_LENGTH} 个字符`,
    );
  }
  const now = new Date(nowMs).toISOString();
  await env.DB.prepare(
    `INSERT INTO newyear_wishes (user_id, body, created_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
  )
    .bind(user.id, content, now, now)
    .run();
  const state = await buildNewyearState(env, user.id);
  return jsonResponse(request, env, { state }, 201);
}

async function handleGetCheckin(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const checkin = await getCheckinState(env, user.id);
  return jsonResponse(request, env, { checkin });
}

async function handleCheckIn(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const today = checkinDate();
  const history = await env.DB.prepare(
    'SELECT checkin_date FROM check_ins WHERE user_id = ? ORDER BY checkin_date DESC',
  )
    .bind(user.id)
    .all<{ checkin_date: string }>();
  const dates = new Set((history.results ?? []).map((row) => row.checkin_date));
  if (dates.has(today)) return errorResponse(request, env, 409, '今天已经签到过了');
  let streak = 1;
  let cursor = previousCheckinDate(today);
  while (dates.has(cursor)) {
    streak += 1;
    cursor = previousCheckinDate(cursor);
  }
  const basePoints = CHECKIN_POINTS;
  const bonusPoints = checkinMilestoneReward(streak);
  const earned = basePoints + bonusPoints;
  try {
    await env.DB.prepare(
      `INSERT INTO check_ins
        (id, user_id, checkin_date, points, created_at, base_points, bonus_points, makeup)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    )
      .bind(
        crypto.randomUUID(),
        user.id,
        today,
        earned,
        new Date().toISOString(),
        basePoints,
        bonusPoints,
      )
      .run();
  } catch (error) {
    console.error('checkin insert failed', error);
    return errorResponse(request, env, 409, '今天已经签到过了');
  }
  const checkin = await getCheckinState(env, user.id);
  return jsonResponse(
    request,
    env,
    { checkin, earned, basePoints, bonusPoints },
    201,
  );
}

async function handleDeleteWork(request: Request, env: Env, workId: string): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  const work = await env.DB.prepare('SELECT id, author_id, preview FROM works WHERE id = ?')
    .bind(workId)
    .first<{ id: string; author_id: string; preview: string }>();
  if (!work) return errorResponse(request, env, 404, '作品不存在');
  const role = normalizeRole(user.access_role);
  const canDelete = canAccessAdmin(role) || (canPublishWork(role) && work.author_id === user.id);
  if (!canDelete) {
    return errorResponse(request, env, 403, '没有权限删除这个作品');
  }
  await env.DB.prepare('DELETE FROM works WHERE id = ?').bind(workId).run();
  if (work.preview.startsWith('upload:')) {
    await env.PREVIEWS.delete(`preview:${work.preview.slice('upload:'.length)}`);
  }
  return jsonResponse(request, env, { ok: true });
}

async function handleDeleteDiscussion(
  request: Request,
  env: Env,
  discussionId: string,
): Promise<Response> {
  const user = await getSessionUser(env, request);
  if (!user) return errorResponse(request, env, 401, '请先登录');
  if (!canAccessAdmin(normalizeRole(user.access_role))) {
    return errorResponse(request, env, 403, '没有权限执行管理操作');
  }
  const existing = await env.DB.prepare('SELECT id FROM discussions WHERE id = ?')
    .bind(discussionId)
    .first<{ id: string }>();
  if (!existing) return errorResponse(request, env, 404, '讨论不存在');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM replies WHERE discussion_id = ?').bind(discussionId),
    env.DB.prepare('DELETE FROM discussions WHERE id = ?').bind(discussionId),
  ]);
  return jsonResponse(request, env, { ok: true });
}

function methodNotAllowed(request: Request, env: Env): Response {
  return errorResponse(request, env, 405, '不支持的请求方法');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, hostname } = url;
    const method = request.method;
    const previewByPath = pathname.startsWith('/preview/');
    if (hostname === 'sites.jl0.cc.cd' || previewByPath) {
      try {
        return await handlePreviewAsset(request, env, url, previewByPath);
      } catch (error) {
        console.error('preview request failed', error);
        return new Response('预览服务暂时不可用', {
          status: 500,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    }
    if (method === 'OPTIONS') return preflight(request, env);

    try {
      await expireBans(env);

      if (pathname === '/api/health') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return jsonResponse(request, env, { ok: true });
      }

      if (pathname === '/api/newyear') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetNewyear(request, env);
      }

      if (pathname === '/api/newyear/wishes') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleSubmitNewyearWish(request, env);
      }

      if (pathname === '/api/site') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        const content = await buildSiteContent(env);
        const response: SiteResponse = { content };
        return jsonResponse(request, env, response);
      }

      if (pathname === '/api/hunts') {
        if (method === 'GET') return handleListHunts(request, env);
        if (method === 'POST') return handleCreateHunt(request, env);
        return methodNotAllowed(request, env);
      }

      if (pathname === '/api/hunts/admin') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleListAdminHunts(request, env);
      }

      const huntToggleMatch = /^\/api\/hunts\/([^/]+)\/toggle$/.exec(pathname);
      if (huntToggleMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let huntId = huntToggleMatch[1];
        try {
          huntId = decodeURIComponent(huntId);
        } catch {
          // keep raw segment
        }
        return handleToggleHunt(request, env, huntId);
      }

      const huntFindMatch = /^\/api\/hunts\/([^/]+)\/targets\/([^/]+)\/find$/.exec(
        pathname,
      );
      if (huntFindMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let huntId = huntFindMatch[1];
        let targetId = huntFindMatch[2];
        try {
          huntId = decodeURIComponent(huntId);
          targetId = decodeURIComponent(targetId);
        } catch {
          // keep raw segments
        }
        return handleFindHuntTarget(request, env, huntId, targetId);
      }

      const huntHintMatch = /^\/api\/hunts\/([^/]+)\/targets\/([^/]+)\/hint$/.exec(
        pathname,
      );
      if (huntHintMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let huntId = huntHintMatch[1];
        let targetId = huntHintMatch[2];
        try {
          huntId = decodeURIComponent(huntId);
          targetId = decodeURIComponent(targetId);
        } catch {
          // keep raw segments
        }
        return handleHintHuntTarget(request, env, huntId, targetId);
      }

      const huntMatch = /^\/api\/hunts\/([^/]+)$/.exec(pathname);
      if (huntMatch) {
        if (method !== 'DELETE') return methodNotAllowed(request, env);
        let huntId = huntMatch[1];
        try {
          huntId = decodeURIComponent(huntId);
        } catch {
          // keep raw segment
        }
        return handleDeleteHunt(request, env, huntId);
      }

      if (pathname === '/api/me') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleMe(request, env);
      }

      if (pathname === '/api/auth/register') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleRegister(request, env);
      }

      if (pathname === '/api/auth/login') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleLogin(request, env);
      }

      if (pathname === '/api/auth/logout') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleLogout(request, env);
      }

      if (pathname === '/api/auth/password') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleChangePassword(request, env);
      }

      if (pathname === '/api/invite-codes') {
        if (method === 'GET') return handleListInviteCodes(request, env);
        if (method === 'POST') return handleCreateInviteCode(request, env);
        return methodNotAllowed(request, env);
      }

      if (pathname === '/api/works/upload') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleCreateWorkUpload(request, env);
      }

      if (pathname === '/api/works/mine') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleListMyWorks(request, env);
      }

      if (pathname === '/api/works/reviews') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleListWorkReviews(request, env);
      }

      if (pathname === '/api/works') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleCreateWork(request, env);
      }

      if (pathname === '/api/discussions') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleCreateDiscussion(request, env);
      }

      if (pathname === '/api/announcements') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleCreateAnnouncement(request, env);
      }

      if (pathname === '/api/announcements/reads') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetAnnouncementReads(request, env);
      }

      const announcementReadMatch = /^\/api\/announcements\/([^/]+)\/read$/.exec(pathname);
      if (announcementReadMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let announcementId = announcementReadMatch[1];
        try {
          announcementId = decodeURIComponent(announcementId);
        } catch {
          // keep raw segment
        }
        return handleMarkAnnouncementRead(request, env, announcementId);
      }

      const announcementPinMatch = /^\/api\/announcements\/([^/]+)\/pin$/.exec(pathname);
      if (announcementPinMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let announcementId = announcementPinMatch[1];
        try {
          announcementId = decodeURIComponent(announcementId);
        } catch {
          // keep raw segment
        }
        return handleSetAnnouncementPin(request, env, announcementId);
      }

      const announcementMatch = /^\/api\/announcements\/([^/]+)$/.exec(pathname);
      if (announcementMatch) {
        let announcementId = announcementMatch[1];
        try {
          announcementId = decodeURIComponent(announcementId);
        } catch {
          // keep raw segment
        }
        if (method === 'POST') {
          return handleUpdateAnnouncement(request, env, announcementId);
        }
        if (method === 'DELETE') {
          return handleDeleteAnnouncement(request, env, announcementId);
        }
        return methodNotAllowed(request, env);
      }

      if (pathname === '/api/checkin') {
        if (method === 'GET') return handleGetCheckin(request, env);
        if (method === 'POST') return handleCheckIn(request, env);
        return methodNotAllowed(request, env);
      }

      if (pathname === '/api/points/ledger') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetPointLedger(request, env);
      }

      if (pathname === '/api/points/adjustments') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetPointAdjustments(request, env);
      }

      if (pathname === '/api/points/adjust') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleAdjustPoints(request, env);
      }

      if (pathname === '/api/shop') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetShop(request, env);
      }

      if (pathname === '/api/shop/redeem') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleRedeemTheme(request, env);
      }

      if (pathname === '/api/points-shop') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetPointShop(request, env);
      }

      if (pathname === '/api/points-shop/buy') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleBuyPointShopItem(request, env);
      }

      if (pathname === '/api/points-shop/use') {
        if (method !== 'POST') return methodNotAllowed(request, env);
        return handleUseMakeupCard(request, env);
      }

      if (pathname === '/api/themes') {
        if (method !== 'GET') return methodNotAllowed(request, env);
        return handleGetThemes(request, env);
      }

      if (pathname === '/api/promotions') {
        if (method === 'GET') return handleListPromotions(request, env);
        if (method === 'POST') return handleCreatePromotion(request, env);
        return methodNotAllowed(request, env);
      }

      const promotionDeleteMatch = /^\/api\/promotions\/([^/]+)$/.exec(pathname);
      if (promotionDeleteMatch) {
        if (method !== 'DELETE') return methodNotAllowed(request, env);
        let promotionId = promotionDeleteMatch[1];
        try {
          promotionId = decodeURIComponent(promotionId);
        } catch {
          // keep raw segment
        }
        return handleDeletePromotion(request, env, promotionId);
      }

      if (pathname === '/api/theme-submissions') {
        if (method === 'GET') return handleListThemeSubmissions(request, env);
        if (method === 'POST') return handleCreateThemeSubmission(request, env);
        return methodNotAllowed(request, env);
      }

      const themeReviewMatch = /^\/api\/theme-submissions\/([^/]+)\/review$/.exec(pathname);
      if (themeReviewMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let submissionId = themeReviewMatch[1];
        try {
          submissionId = decodeURIComponent(submissionId);
        } catch {
          // keep raw segment
        }
        return handleReviewThemeSubmission(request, env, submissionId);
      }

      const themeDelistMatch = /^\/api\/theme-submissions\/([^/]+)\/delist$/.exec(pathname);
      if (themeDelistMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let submissionId = themeDelistMatch[1];
        try {
          submissionId = decodeURIComponent(submissionId);
        } catch {
          // keep raw segment
        }
        return handleDelistThemeSubmission(request, env, submissionId);
      }

      if (pathname === '/api/tickets') {
        if (method === 'GET') return handleListTickets(request, env);
        if (method === 'POST') return handleCreateTicket(request, env);
        return methodNotAllowed(request, env);
      }

      const replyMatch = /^\/api\/discussions\/([^/]+)\/replies$/.exec(pathname);
      if (replyMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let discussionId = replyMatch[1];
        try {
          discussionId = decodeURIComponent(discussionId);
        } catch {
          // keep raw segment
        }
        return handleCreateReply(request, env, discussionId);
      }

      const ticketReplyMatch = /^\/api\/tickets\/([^/]+)\/replies$/.exec(pathname);
      if (ticketReplyMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let ticketId = ticketReplyMatch[1];
        try {
          ticketId = decodeURIComponent(ticketId);
        } catch {
          // keep raw segment
        }
        return handleCreateTicketReply(request, env, ticketId);
      }

      const ticketStatusMatch = /^\/api\/tickets\/([^/]+)\/status$/.exec(pathname);
      if (ticketStatusMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let ticketId = ticketStatusMatch[1];
        try {
          ticketId = decodeURIComponent(ticketId);
        } catch {
          // keep raw segment
        }
        return handleUpdateTicketStatus(request, env, ticketId);
      }

      const ticketUrgentMatch = /^\/api\/tickets\/([^/]+)\/urgent$/.exec(pathname);
      if (ticketUrgentMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let ticketId = ticketUrgentMatch[1];
        try {
          ticketId = decodeURIComponent(ticketId);
        } catch {
          // keep raw segment
        }
        return handleMakeTicketUrgent(request, env, ticketId);
      }

      const ticketMatch = /^\/api\/tickets\/([^/]+)$/.exec(pathname);
      if (ticketMatch) {
        if (method !== 'GET') return methodNotAllowed(request, env);
        let ticketId = ticketMatch[1];
        try {
          ticketId = decodeURIComponent(ticketId);
        } catch {
          // keep raw segment
        }
        return handleGetTicket(request, env, ticketId);
      }

      const roleMatch = /^\/api\/users\/([^/]+)\/role$/.exec(pathname);
      if (roleMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let handle = roleMatch[1];
        try {
          handle = decodeURIComponent(handle);
        } catch {
          // keep raw segment
        }
        return handleSetRole(request, env, handle);
      }

      const workUpdateMatch = /^\/api\/works\/([^/]+)\/update$/.exec(pathname);
      if (workUpdateMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let workId = workUpdateMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleUpdateWork(request, env, workId);
      }

      const workReviewMatch = /^\/api\/works\/([^/]+)\/review$/.exec(pathname);
      if (workReviewMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let workId = workReviewMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleReviewWork(request, env, workId);
      }

      const workBridgeStateMatch = /^\/api\/works\/([^/]+)\/bridge\/state$/.exec(pathname);
      if (workBridgeStateMatch) {
        if (method !== 'GET') return methodNotAllowed(request, env);
        let workId = workBridgeStateMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleGetWorkBridgeState(request, env, workId);
      }

      const workBridgePointsMatch = /^\/api\/works\/([^/]+)\/bridge\/points$/.exec(pathname);
      if (workBridgePointsMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let workId = workBridgePointsMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleChangeWorkPoints(request, env, workId);
      }

      const workBridgeSaveMatch = /^\/api\/works\/([^/]+)\/bridge\/save$/.exec(pathname);
      if (workBridgeSaveMatch) {
        let workId = workBridgeSaveMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        if (method === 'GET') return handleGetWorkSave(request, env, workId);
        if (method === 'POST') return handleSetWorkSave(request, env, workId);
        return methodNotAllowed(request, env);
      }

      const workBridgeLeaderboardMatch = /^\/api\/works\/([^/]+)\/bridge\/leaderboard$/.exec(
        pathname,
      );
      if (workBridgeLeaderboardMatch) {
        let workId = workBridgeLeaderboardMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        if (method === 'GET') return handleGetWorkLeaderboard(request, env, workId);
        if (method === 'POST') return handleSubmitWorkScore(request, env, workId);
        return methodNotAllowed(request, env);
      }

      const workUploadUpdateMatch = /^\/api\/works\/([^/]+)\/upload$/.exec(pathname);
      if (workUploadUpdateMatch) {
        if (method !== 'POST') return methodNotAllowed(request, env);
        let workId = workUploadUpdateMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleUpdateWorkUpload(request, env, workId);
      }

      const workDeleteMatch = /^\/api\/works\/([^/]+)$/.exec(pathname);
      if (workDeleteMatch) {
        if (method !== 'DELETE') return methodNotAllowed(request, env);
        let workId = workDeleteMatch[1];
        try {
          workId = decodeURIComponent(workId);
        } catch {
          // keep raw segment
        }
        return handleDeleteWork(request, env, workId);
      }

      const discussionDeleteMatch = /^\/api\/discussions\/([^/]+)$/.exec(pathname);
      if (discussionDeleteMatch) {
        if (method !== 'DELETE') return methodNotAllowed(request, env);
        let discussionId = discussionDeleteMatch[1];
        try {
          discussionId = decodeURIComponent(discussionId);
        } catch {
          // keep raw segment
        }
        return handleDeleteDiscussion(request, env, discussionId);
      }

      return errorResponse(request, env, 404, '接口不存在');
    } catch (error) {
      console.error('worker request failed', error);
      return errorResponse(request, env, 500, '服务器错误，请稍后重试');
    }
  },
} satisfies { fetch: (request: Request, env: Env) => Promise<Response> };
