import { escapeHtml, pick } from '../lib/html';
import { roleLabelKey } from '../i18n';
import { ASSIGNABLE_ROLES, canAccessAdmin, canManageRoles } from '../shared/roles';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';

function renderRoleSection(ctx: ViewContext): string {
  const { content, currentAccount, t } = ctx;
  if (!currentAccount || !canManageRoles(currentAccount.accessRole)) return '';
  const targets = content.accounts.filter(
    (account) => account.handle !== currentAccount.handle && account.accessRole !== 'owner',
  );
  const rows = targets
    .map((account) => {
      const options = ASSIGNABLE_ROLES.map(
        (role) =>
          `<option value="${role}"${account.accessRole === role ? ' selected' : ''}>${escapeHtml(t(roleLabelKey(role)))}</option>`,
      ).join('');
      return `<form class="row role-row" data-form="role" data-handle="${escapeHtml(account.handle)}">
        <span class="row-label">${escapeHtml(account.name)}<span class="role-handle">@${escapeHtml(account.handle)}</span></span>
        <select name="accessRole" class="role-select" aria-label="${escapeHtml(t('roles.title'))}">${options}</select>
        <button type="submit" class="primary-button small">${escapeHtml(t('roles.save'))}</button>
      </form>`;
    })
    .join('');
  return `<section class="roles-section" aria-labelledby="roles-title">
    <h2 class="section-title" id="roles-title">${escapeHtml(t('roles.title'))}</h2>
    <p class="section-hint">${escapeHtml(t('roles.hint'))}</p>
    <div class="settings-card card role-list">${rows || `<p class="field-hint role-empty">${escapeHtml(t('roles.empty'))}</p>`}</div>
  </section>`;
}

function renderWorksSection(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const rows = content.works
    .map(
      (work) => `<div class="admin-row">
        <div class="admin-item">
          <span class="admin-item-title">${escapeHtml(pick(work.title, lang))}</span>
          <span class="admin-item-meta">@${escapeHtml(work.author)}${work.link ? ` · ${escapeHtml(work.link)}` : ''}</span>
        </div>
        <button type="button" class="danger-button small" data-action="delete-work" data-id="${escapeHtml(work.id)}">${escapeHtml(t('admin.delete'))}</button>
      </div>`,
    )
    .join('');
  return `<section class="admin-section" aria-labelledby="admin-works-title">
    <h2 class="section-title" id="admin-works-title">${escapeHtml(t('admin.works'))}</h2>
    <div class="admin-list card">${rows || `<p class="admin-empty">${escapeHtml(t('admin.noWorks'))}</p>`}</div>
  </section>`;
}

function renderDiscussionsSection(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const rows = content.discussions
    .map(
      (discussion) => `<div class="admin-row">
        <div class="admin-item">
          <span class="admin-item-title">${escapeHtml(pick(discussion.title, lang))}</span>
          <span class="admin-item-meta">@${escapeHtml(discussion.author)} · ${escapeHtml(t('discussions.replies', { n: discussion.replies }))}</span>
        </div>
        <button type="button" class="danger-button small" data-action="delete-discussion" data-id="${escapeHtml(discussion.id)}">${escapeHtml(t('admin.delete'))}</button>
      </div>`,
    )
    .join('');
  return `<section class="admin-section" aria-labelledby="admin-discussions-title">
    <h2 class="section-title" id="admin-discussions-title">${escapeHtml(t('admin.discussions'))}</h2>
    <div class="admin-list card">${rows || `<p class="admin-empty">${escapeHtml(t('admin.noDiscussions'))}</p>`}</div>
  </section>`;
}

export function renderAdmin(ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'admin.title');
  if (!canAccessAdmin(currentAccount.accessRole)) {
    return renderPermissionDenied(
      ctx,
      'admin.title',
      'admin.noPermission',
      'admin.noPermissionHint',
    );
  }
  return {
    title: t('admin.title'),
    html: `<h1 class="page-title">${escapeHtml(t('admin.title'))}</h1>
      ${renderWorksSection(ctx)}
      ${renderDiscussionsSection(ctx)}
      ${renderRoleSection(ctx)}`,
  };
}
