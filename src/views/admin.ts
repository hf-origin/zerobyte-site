import { escapeHtml, pick } from '../lib/html';
import { roleLabelKey } from '../i18n';
import { ASSIGNABLE_ROLES, canAccessAdmin, canManageRoles } from '../shared/roles';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';
import { renderSubmissionCard } from './themes';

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
      const banReason =
        account.accessRole === 'banned' && account.banReason
          ? `<span class="role-ban-reason">${escapeHtml(t('roles.banReason', { reason: account.banReason }))}</span>`
          : '';
      return `<form class="row role-row" data-form="role" data-handle="${escapeHtml(account.handle)}">
        <span class="row-label">${escapeHtml(account.name)}<span class="role-handle">@${escapeHtml(account.handle)}</span>${banReason}</span>
        <input class="role-reason" name="reason" type="text" maxlength="120" placeholder="${escapeHtml(t('roles.reasonPlaceholder'))}" aria-label="${escapeHtml(t('roles.reasonLabel'))}" />
        <select name="accessRole" class="role-select" aria-label="${escapeHtml(t('roles.title'))}">${options}</select>
        <button type="submit" class="primary-button small">${escapeHtml(t('roles.save'))}</button>
        <p class="form-error role-form-error" data-form-error role="alert" hidden></p>
      </form>`;
    })
    .join('');
  return `<section class="roles-section" id="admin-roles" aria-labelledby="roles-title">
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
        <span class="admin-item-meta">@${escapeHtml(work.author)}${work.preview ? ` · ${escapeHtml(work.preview.startsWith('upload:') ? t('works.uploadedPreview') : work.preview)}` : ''}</span>
        </div>
        <button type="button" class="danger-button small" data-action="delete-work" data-id="${escapeHtml(work.id)}">${escapeHtml(t('admin.delete'))}</button>
      </div>`,
    )
    .join('');
  return `<section class="admin-section" id="admin-works" aria-labelledby="admin-works-title">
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
  return `<section class="admin-section" id="admin-discussions" aria-labelledby="admin-discussions-title">
    <h2 class="section-title" id="admin-discussions-title">${escapeHtml(t('admin.discussions'))}</h2>
    <div class="admin-list card">${rows || `<p class="admin-empty">${escapeHtml(t('admin.noDiscussions'))}</p>`}</div>
  </section>`;
}

function renderAnnouncementSection(ctx: ViewContext): string {
  const { t } = ctx;
  return `<section class="admin-section" id="admin-announcements" aria-labelledby="admin-announcement-title">
    <h2 class="section-title" id="admin-announcement-title">${escapeHtml(t('announcements.formTitle'))}</h2>
    <p class="section-hint">${escapeHtml(t('announcements.formHint'))}</p>
    <form class="form-card card announcement-form" data-form="announcement">
      <div class="field">
        <label for="announcement-title">${escapeHtml(t('announcements.titleLabel'))}</label>
        <input id="announcement-title" name="title" type="text" maxlength="80" required />
      </div>
      <div class="field">
        <label for="announcement-title-en">${escapeHtml(t('announcements.titleEnLabel'))}</label>
        <input id="announcement-title-en" name="titleEn" type="text" maxlength="80" />
      </div>
      <div class="field">
        <label for="announcement-body">${escapeHtml(t('announcements.bodyLabel'))}</label>
        <textarea id="announcement-body" name="body" rows="4" maxlength="600" required></textarea>
      </div>
      <div class="field">
        <label for="announcement-body-en">${escapeHtml(t('announcements.bodyEnLabel'))}</label>
        <textarea id="announcement-body-en" name="bodyEn" rows="3" maxlength="600"></textarea>
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('announcements.submit'))}</button>
      </div>
    </form>
  </section>`;
}

function renderThemeReviewSection(ctx: ViewContext): string {
  const { themeSubmissions, themeSubmissionsError, t } = ctx;
  let body: string;
  if (themeSubmissionsError) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('themes.submissionsUnavailable'))}</p></div>`;
  } else if (themeSubmissions === null) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('themes.submissionsLoading'))}</p></div>`;
  } else if (themeSubmissions.length === 0) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('themes.noSubmissions'))}</p></div>`;
  } else {
    body = `<div class="submission-list">${themeSubmissions
      .map((submission) => renderSubmissionCard(submission, ctx, true))
      .join('')}</div>`;
  }
  return `<section class="admin-section" id="admin-themes" aria-labelledby="admin-themes-title">
    <h2 class="section-title" id="admin-themes-title">${escapeHtml(t('themes.reviewTitle'))}</h2>
    <p class="section-hint">${escapeHtml(t('themes.reviewHint'))}</p>
    ${body}
  </section>`;
}

function renderAdminIndex(ctx: ViewContext, includeRoles: boolean): string {
  const { content, themeSubmissions, t } = ctx;
  const pending =
    themeSubmissions === null
      ? '…'
      : String(themeSubmissions.filter((item) => item.status === 'pending').length);
  const items: Array<{ target: string; label: string; count?: string }> = [
    { target: 'admin-works', label: t('admin.works'), count: String(content.works.length) },
    {
      target: 'admin-discussions',
      label: t('admin.discussions'),
      count: String(content.discussions.length),
    },
    { target: 'admin-themes', label: t('themes.reviewTitle'), count: pending },
    { target: 'admin-announcements', label: t('announcements.formTitle') },
  ];
  if (includeRoles) items.push({ target: 'admin-roles', label: t('roles.title') });
  return `<nav class="admin-index card" aria-label="${escapeHtml(t('admin.indexTitle'))}">
    <span class="admin-index-title">${escapeHtml(t('admin.indexTitle'))}</span>
    <div class="admin-index-items">
      ${items
        .map(
          (item) =>
            `<button type="button" class="admin-index-item" data-admin-jump="${item.target}"><span>${escapeHtml(item.label)}</span>${item.count !== undefined ? `<span class="admin-index-count">${escapeHtml(item.count)}</span>` : ''}</button>`,
        )
        .join('')}
    </div>
  </nav>`;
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
      ${renderAdminIndex(ctx, canManageRoles(currentAccount.accessRole))}
      ${renderWorksSection(ctx)}
      ${renderDiscussionsSection(ctx)}
      ${renderThemeReviewSection(ctx)}
      ${renderAnnouncementSection(ctx)}
      ${renderRoleSection(ctx)}`,
  };
}
