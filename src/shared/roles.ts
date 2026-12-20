import type { UserRole } from './types';

const LEVEL: Record<UserRole, number> = {
  banned: -1,
  member: 0,
  developer: 1,
  admin: 2,
  owner: 3,
};

/** 可在网页上分配的权限组（站长身份不可转让）。 */
export const ASSIGNABLE_ROLES = ['member', 'developer', 'admin', 'banned'] as const;

export const ROLE_LABELS: Record<UserRole, { zh: string; en: string }> = {
  owner: { zh: '站长', en: 'Owner' },
  admin: { zh: '管理员', en: 'Admin' },
  developer: { zh: '开发者', en: 'Developer' },
  member: { zh: '成员', en: 'Member' },
  banned: { zh: '封禁', en: 'Banned' },
};

export function normalizeRole(value: unknown): UserRole {
  return value === 'owner' ||
    value === 'admin' ||
    value === 'developer' ||
    value === 'member' ||
    value === 'banned'
    ? value
    : 'member';
}

export function hasRole(role: UserRole, required: UserRole): boolean {
  return LEVEL[role] >= LEVEL[required];
}

export function isBanned(role: UserRole): boolean {
  return role === 'banned';
}

/** 发布作品：开发者及以上。 */
export function canPublishWork(role: UserRole): boolean {
  return hasRole(role, 'developer');
}

/** 管理页面（内容删除等管理操作）：管理员及以上。 */
export function canAccessAdmin(role: UserRole): boolean {
  return hasRole(role, 'admin');
}

/** 设置他人权限组：仅站长。 */
export function canManageRoles(role: UserRole): boolean {
  return hasRole(role, 'owner');
}
