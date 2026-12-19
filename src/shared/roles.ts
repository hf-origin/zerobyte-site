import type { UserRole } from './types';

const LEVEL: Record<UserRole, number> = {
  member: 0,
  developer: 1,
  admin: 2,
  owner: 3,
};

/** 可在网页上分配的权限组（站长身份不可转让）。 */
export const ASSIGNABLE_ROLES = ['member', 'developer', 'admin'] as const;

export function normalizeRole(value: unknown): UserRole {
  return value === 'owner' || value === 'admin' || value === 'developer' || value === 'member'
    ? value
    : 'member';
}

export function hasRole(role: UserRole, required: UserRole): boolean {
  return LEVEL[role] >= LEVEL[required];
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
