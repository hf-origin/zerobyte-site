import { siteContent } from '../../src/data/content';
import type {
  Account,
  AccountLink,
  Announcement,
  AnnouncementKind,
  Discussion,
  DiscussionReply,
  IconName,
  Localized,
  SiteContent,
  ThemeCatalogItem,
  ThemeSpec,
  ThemeSubmission,
  ThemeSubmissionStatus,
  TicketCategory,
  TicketReply,
  TicketStatus,
  TicketSummary,
  Work,
  WorkBridgeUsage,
} from '../../src/shared/types';
import { normalizeRole } from '../../src/shared/roles';
import {
  compareAnnouncementsForDisplay,
  withAnnouncementNumbers,
} from '../../src/shared/announcements';
import { normalizeThemeSpec } from '../../src/shared/themes';
import type { Env } from './env';

export interface UserRow {
  id: string;
  handle: string;
  email: string;
  password_hash: string;
  name: string;
  avatar: string;
  access_role: string;
  ban_reason: string;
  ban_expires_at?: string | null;
  ban_previous_role?: string | null;
  role_zh: string;
  role_en: string;
  bio_zh: string;
  bio_en: string;
  links_json: string;
  created_at: string;
}

export interface WorkRow {
  id: string;
  author_id: string;
  author_handle: string;
  icon: string;
  title_zh: string;
  title_en: string;
  summary_zh: string;
  summary_en: string;
  tags_json: string;
  preview: string;
  created_at: string;
  review_status?: string;
  uses_bridge?: number;
  bridge_purpose?: string;
  bridge_usage_json?: string;
  review_note?: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface DiscussionRow {
  id: string;
  author_id: string;
  author_handle: string;
  votes: number;
  title_zh: string;
  title_en: string;
  summary_zh: string;
  summary_en: string;
  tags_json: string;
  created_at: string;
  reply_count: number;
}

export interface ReplyRow {
  id: string;
  discussion_id: string;
  author_handle: string;
  body: string;
  created_at: string;
}

export interface AnnouncementRow {
  id: string;
  kind: string;
  title_zh: string;
  title_en: string;
  body_zh: string;
  body_en: string;
  author: string;
  created_at: string;
  pinned?: number;
  link_url?: string;
  link_label_zh?: string;
  link_label_en?: string;
}

export interface TicketRow {
  id: string;
  author_id: string;
  author_handle: string;
  title: string;
  category: string;
  body: string;
  status: string;
  created_at: string;
  updated_at: string;
  reply_count: number;
  urgent: number;
}

export interface TicketReplyRow {
  id: string;
  ticket_id: string;
  author_handle: string;
  body: string;
  created_at: string;
}

export interface CustomThemeRow {
  id: string;
  author_id: string;
  author_handle: string;
  name: string;
  name_en: string;
  description: string;
  description_en: string;
  price: number;
  spec_json: string;
  status: string;
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
}

function parseStringArray(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

function parseLinks(json: string): AccountLink[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AccountLink =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as AccountLink).label === 'string',
    );
  } catch {
    return [];
  }
}

function localizedTags(tags: string[]): Localized[] {
  return tags.map((tag) => ({ zh: tag, en: tag }));
}

function dateLabel(createdAt: string): string {
  return createdAt.slice(0, 10);
}

export function toAccount(row: UserRow): Account {
  const accessRole = normalizeRole(row.access_role);
  const account: Account = {
    id: row.id,
    handle: row.handle,
    name: row.name,
    avatar: row.avatar,
    accessRole,
    role: {
      zh: row.role_zh || '',
      en: row.role_en || row.role_zh || '',
    },
    bio: {
      zh: row.bio_zh || '',
      en: row.bio_en || row.bio_zh || '',
    },
    links: parseLinks(row.links_json),
  };
  if (accessRole === 'banned' && row.ban_reason) account.banReason = row.ban_reason;
  if (accessRole === 'banned' && row.ban_expires_at) account.banExpiresAt = row.ban_expires_at;
  return account;
}

function parseBridgeUsage(json: string | undefined): WorkBridgeUsage[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => ({
        file: typeof item.file === 'string' ? item.file : '',
        line: Number(item.line) || 0,
        kind: typeof item.kind === 'string' ? item.kind : '',
        excerpt: typeof item.excerpt === 'string' ? item.excerpt : '',
      }))
      .filter((item) => item.file || item.excerpt);
  } catch {
    return [];
  }
}

export function mapWorkRow(row: WorkRow): Work {
  const work: Work = {
    id: row.id,
    author: row.author_handle,
    icon: row.icon as IconName,
    title: { zh: row.title_zh, en: row.title_en || row.title_zh },
    summary: { zh: row.summary_zh, en: row.summary_en || row.summary_zh },
    tags: localizedTags(parseStringArray(row.tags_json)),
  };
  if (row.preview) work.preview = row.preview;
  if (row.review_status === 'pending' || row.review_status === 'rejected') {
    work.reviewStatus = row.review_status;
  } else {
    work.reviewStatus = 'approved';
  }
  work.usesBridge = Boolean(Number(row.uses_bridge));
  if (work.usesBridge) {
    work.bridgePurpose = row.bridge_purpose || '';
    work.bridgeUsage = parseBridgeUsage(row.bridge_usage_json);
  }
  if (row.review_note) work.reviewNote = row.review_note;
  return work;
}

export function mapReplyRow(row: ReplyRow): DiscussionReply {
  return {
    id: row.id,
    author: row.author_handle,
    body: row.body,
    createdAt: row.created_at,
  };
}

export function ticketCategoryOf(value: string): TicketCategory {
  return value === 'issue' || value === 'feature' || value === 'account'
    ? value
    : 'other';
}

export function ticketStatusOf(value: string): TicketStatus {
  return value === 'processing' || value === 'resolved' || value === 'closed'
    ? value
    : 'open';
}

export function mapTicketSummaryRow(row: TicketRow): TicketSummary {
  return {
    id: row.id,
    author: row.author_handle,
    title: row.title,
    category: ticketCategoryOf(row.category),
    status: ticketStatusOf(row.status),
    replies: Number(row.reply_count) || 0,
    urgent: Number(row.urgent) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTicketReplyRow(row: TicketReplyRow): TicketReply {
  return {
    id: row.id,
    author: row.author_handle,
    body: row.body,
    createdAt: row.created_at,
  };
}

function parseStoredThemeSpec(json: string): ThemeSpec | null {
  try {
    return normalizeThemeSpec(JSON.parse(json));
  } catch {
    return null;
  }
}

function normalizeSubmissionStatus(value: string): ThemeSubmissionStatus {
  return value === 'approved' || value === 'rejected' || value === 'delisted'
    ? value
    : 'pending';
}

export function mapCustomThemeCatalogItem(row: CustomThemeRow): ThemeCatalogItem | null {
  const spec = parseStoredThemeSpec(row.spec_json);
  if (!spec) return null;
  return {
    id: row.id,
    name: { zh: row.name, en: row.name_en || row.name },
    description: { zh: row.description, en: row.description_en || row.description },
    price: Number(row.price) || 0,
    iconSet: spec.iconSet,
    custom: true,
    author: row.author_handle,
    spec,
    publishedAt: row.reviewed_at || row.created_at,
  };
}

export function mapThemeSubmissionRow(row: CustomThemeRow): ThemeSubmission | null {
  const spec = parseStoredThemeSpec(row.spec_json);
  if (!spec) return null;
  const submission: ThemeSubmission = {
    id: row.id,
    author: row.author_handle,
    name: row.name,
    nameEn: row.name_en,
    description: row.description,
    descriptionEn: row.description_en,
    price: Number(row.price) || 0,
    spec,
    status: normalizeSubmissionStatus(row.status),
    reviewNote: row.review_note || '',
    createdAt: row.created_at,
  };
  if (row.reviewed_at) submission.reviewedAt = row.reviewed_at;
  if (row.reviewed_by) submission.reviewedBy = row.reviewed_by;
  return submission;
}

function normalizeAnnouncementKind(kind: string): AnnouncementKind {
  return kind === 'update' || kind === 'role' || kind === 'custom' ? kind : 'custom';
}

export function mapAnnouncementRow(row: AnnouncementRow): Announcement {
  const linkUrl = row.link_url || '';
  const linkLabelZh = row.link_label_zh || '';
  const linkLabelEn = row.link_label_en || linkLabelZh;
  return {
    id: row.id,
    kind: normalizeAnnouncementKind(row.kind),
    title: { zh: row.title_zh, en: row.title_en || row.title_zh },
    body: { zh: row.body_zh, en: row.body_en || row.body_zh },
    author: row.author || 'system',
    createdAt: row.created_at,
    ...(Number(row.pinned) === 1 ? { pinned: true } : {}),
    ...(linkUrl
      ? {
          link: {
            url: linkUrl,
            ...(linkLabelZh
              ? { label: { zh: linkLabelZh, en: linkLabelEn || linkLabelZh } }
              : {}),
          },
        }
      : {}),
  };
}

export async function buildSiteContent(env: Env): Promise<SiteContent> {
  const [
    usersResult,
    worksResult,
    discussionsResult,
    repliesResult,
    announcementsResult,
    badgesResult,
  ] =
    await Promise.all([
    env.DB.prepare('SELECT * FROM users ORDER BY created_at ASC').all<UserRow>(),
    env.DB.prepare(
      `SELECT w.*, u.handle AS author_handle
       FROM works w JOIN users u ON u.id = w.author_id
       WHERE w.review_status = 'approved'
       ORDER BY w.created_at DESC`,
    ).all<WorkRow>(),
    env.DB.prepare(
      `SELECT d.*, u.handle AS author_handle,
        (SELECT COUNT(*) FROM replies r WHERE r.discussion_id = d.id) AS reply_count
       FROM discussions d JOIN users u ON u.id = d.author_id
       ORDER BY d.created_at DESC`,
    ).all<DiscussionRow>(),
    env.DB.prepare(
      `SELECT r.id, r.discussion_id, r.body, r.created_at, u.handle AS author_handle
       FROM replies r JOIN users u ON u.id = r.author_id
       ORDER BY r.created_at ASC`,
    ).all<ReplyRow>(),
    env.DB.prepare('SELECT * FROM announcements ORDER BY created_at DESC').all<AnnouncementRow>(),
    env.DB.prepare('SELECT user_id, badge_id FROM user_badges ORDER BY acquired_at ASC').all<{
      user_id: string;
      badge_id: string;
    }>(),
  ]);

  const accounts = new Map<string, Account>();
  const staticAccounts = new Map<string, Account>();
  const badgesByUser = new Map<string, string[]>();
  for (const row of badgesResult.results ?? []) {
    const list = badgesByUser.get(row.user_id) ?? [];
    list.push(row.badge_id);
    badgesByUser.set(row.user_id, list);
  }
  for (const account of siteContent.accounts ?? []) {
    staticAccounts.set(account.handle, account);
    accounts.set(account.handle, account);
  }
  for (const row of usersResult.results ?? []) {
    const account = toAccount(row);
    const badges = badgesByUser.get(row.id);
    if (badges && badges.length > 0) account.badges = badges;
    const fallback = staticAccounts.get(account.handle);
    if (fallback) {
      // 注册用户覆盖同 handle 的内置资料时，空字段沿用内置资料（例如站长的角色描述/简介/链接）。
      if (!account.role.zh && !account.role.en) account.role = fallback.role;
      if (!account.bio.zh && !account.bio.en) account.bio = fallback.bio;
      if (account.links.length === 0) account.links = fallback.links;
    }
    accounts.set(account.handle, account);
  }

  const repliesByDiscussion = new Map<string, DiscussionReply[]>();
  for (const row of repliesResult.results ?? []) {
    const list = repliesByDiscussion.get(row.discussion_id) ?? [];
    list.push(mapReplyRow(row));
    repliesByDiscussion.set(row.discussion_id, list);
  }

  const works: Work[] = (worksResult.results ?? []).map(mapWorkRow);
  const discussions: Discussion[] = (discussionsResult.results ?? []).map((row) => {
    const repliesList = repliesByDiscussion.get(row.id) ?? [];
    return {
      id: row.id,
      author: row.author_handle,
      votes: row.votes,
      title: { zh: row.title_zh, en: row.title_en || row.title_zh },
      summary: { zh: row.summary_zh, en: row.summary_en || row.summary_zh },
      tags: localizedTags(parseStringArray(row.tags_json)),
      replies: Number(row.reply_count) || repliesList.length,
      time: { zh: dateLabel(row.created_at), en: dateLabel(row.created_at) },
      repliesList,
    };
  });

  const announcements: Announcement[] = [
    ...withAnnouncementNumbers([
      ...(announcementsResult.results ?? []).map(mapAnnouncementRow),
      ...(siteContent.announcements ?? []),
    ]),
  ].sort(compareAnnouncementsForDisplay);

  return {
    site: siteContent.site,
    accounts: [...accounts.values()],
    works,
    discussions,
    announcements,
  };
}
