import { icon } from '../components/icons';
import type { MessageKey } from '../i18n';
import { escapeHtml, pick, tagLine } from '../lib/html';
import { canAccessAdmin, canPublishWork } from '../shared/roles';
import type { Work } from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';

export function canEditWork(work: Work, ctx: ViewContext): boolean {
  const account = ctx.currentAccount;
  if (!account) return false;
  return (
    canAccessAdmin(account.accessRole) ||
    (canPublishWork(account.accessRole) && work.author === account.handle)
  );
}

function previewLabel(work: Work, ctx: ViewContext): string {
  if (!work.preview) return ctx.t('works.noPreview');
  if (work.preview.startsWith('upload:')) return ctx.t('works.uploadedPreview');
  return work.preview;
}

export function renderMyWorks(ctx: ViewContext): ViewResult {
  const { currentAccount, content, lang, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'works.myWorks');
  if (!canPublishWork(currentAccount.accessRole)) {
    return renderPermissionDenied(
      ctx,
      'works.myWorks',
      'works.noPermission',
      'works.noPermissionHint',
    );
  }
  const source = ctx.myWorks ?? content.works;
  const works = source.filter((work) => work.author === currentAccount.handle);
  const rows = works
    .map((work) => {
      const pending = work.reviewStatus === 'pending';
      const rejected = work.reviewStatus === 'rejected';
      const statusBadge = pending
        ? `<span class="status-badge work-review-status-pending">${escapeHtml(t('works.review.pending'))}</span>`
        : rejected
          ? `<span class="status-badge work-review-status-rejected">${escapeHtml(t('works.review.rejected'))}</span>`
          : '';
      const reviewLine =
        pending || rejected
          ? `<span class="admin-item-meta work-review-meta">${escapeHtml(rejected ? t('works.reviewRejectedHint') : t('works.reviewPendingHint'))}${work.reviewNote ? ` · ${escapeHtml(t('works.reviewNote'))}: ${escapeHtml(work.reviewNote)}` : ''}</span>`
          : '';
      const purposeLine = work.bridgePurpose
        ? `<span class="admin-item-meta work-review-meta">${escapeHtml(t('works.bridgePurposeShort'))}: ${escapeHtml(work.bridgePurpose)}</span>`
        : '';
      return `<div class="admin-row">
        <div class="admin-item">
          <span class="admin-item-title">${escapeHtml(pick(work.title, lang))} ${statusBadge}</span>
          <span class="admin-item-meta">${escapeHtml(tagLine(work.tags, lang))} · ${escapeHtml(previewLabel(work, ctx))}</span>
          ${reviewLine}
          ${purposeLine}
        </div>
        <div class="my-work-actions">
          <a class="primary-button small" href="#/works/${encodeURIComponent(work.id)}/edit">${escapeHtml(t('works.editAction'))}</a>
          <button type="button" class="danger-button small" data-action="delete-work" data-id="${escapeHtml(work.id)}">${escapeHtml(t('admin.delete'))}</button>
        </div>
      </div>`;
    })
    .join('');
  const list = works.length
    ? `<div class="admin-list card">${rows}</div>`
    : `<div class="empty-state card">
        <span class="empty-icon">${icon('folder')}</span>
        <h2 class="empty-title">${escapeHtml(t('works.myWorksEmptyTitle'))}</h2>
        <p class="empty-hint">${escapeHtml(t('works.myWorksEmptyHint'))}</p>
      </div>`;
  return {
    title: t('works.myWorks'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('works.myWorks'))}</h1>
        <div class="page-actions">
          <a class="text-link" href="#/works">${escapeHtml(t('works.back'))}</a>
          <a class="primary-link" href="#/works/new">${escapeHtml(t('works.publish'))}</a>
        </div>
      </div>
      <p class="section-hint">${escapeHtml(t('works.myWorksHint'))}</p>
      ${list}`,
  };
}

const WORK_ICON_OPTIONS: readonly { value: string; key: MessageKey }[] = [
  { value: 'code', key: 'works.icon.code' },
  { value: 'star', key: 'works.icon.star' },
  { value: 'folder', key: 'works.icon.folder' },
];

export function renderWorkEdit(work: Work, ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'works.editTitle');
  if (!canEditWork(work, ctx)) {
    return renderPermissionDenied(
      ctx,
      'works.editTitle',
      'works.noPermission',
      'works.noPermissionHint',
    );
  }
  const iconOptions = WORK_ICON_OPTIONS.map(
    (item) =>
      `<option value="${item.value}"${work.icon === item.value ? ' selected' : ''}>${escapeHtml(t(item.key))}</option>`,
  ).join('');
  const tags = work.tags.map((tag) => tag.zh).join(', ');
  const uploaded = Boolean(work.preview?.startsWith('upload:'));
  const reviewNotice =
    work.reviewStatus === 'pending'
      ? `<div class="notice-card card"><p class="field-hint">${escapeHtml(t('works.reviewEditPendingHint'))}</p></div>`
      : work.reviewStatus === 'rejected'
        ? `<div class="notice-card card"><p class="field-hint">${escapeHtml(t('works.reviewRejectedHint'))}${work.reviewNote ? ` · ${escapeHtml(t('works.reviewNote'))}: ${escapeHtml(work.reviewNote)}` : ''}</p></div>`
        : '';
  const bridgePurposeField = `<div class="field">
        <label for="work-bridge-purpose">${escapeHtml(t('works.bridgePurpose'))}</label>
        <textarea id="work-bridge-purpose" name="bridgePurpose" rows="3" maxlength="1000">${escapeHtml(work.bridgePurpose ?? '')}</textarea>
        <p class="field-hint">${escapeHtml(t(work.usesBridge ? 'works.bridgePurposeEditHint' : 'works.bridgePurposeReplaceHint'))}</p>
      </div>`;
  const previewField = uploaded
    ? `<div class="field">
        <label>${escapeHtml(t('works.previewLabel'))}</label>
        <p class="field-hint">${escapeHtml(t('works.uploadedPreview'))} · ${escapeHtml(t('works.uploadReplaceHint'))}</p>
      </div>`
    : `<div class="field">
        <label for="work-preview">${escapeHtml(t('works.previewLabel'))}</label>
        <input id="work-preview" name="preview" type="text" maxlength="120" pattern="previews/[A-Za-z0-9][A-Za-z0-9_\\-]*/" value="${escapeHtml(work.preview ?? '')}" />
        <p class="field-hint">${escapeHtml(t('works.previewEditHint'))}</p>
      </div>`;
  return {
    title: t('works.editTitle'),
    html: `<a class="back-link" href="#/works/mine">${icon('back')}<span>${escapeHtml(t('works.backToMyWorks'))}</span></a>
      <h1 class="page-title">${escapeHtml(t('works.editTitle'))}</h1>
      ${reviewNotice}
      <form class="form-card card" data-form="work-edit" data-work-id="${escapeHtml(work.id)}">
        <div class="field">
          <label for="work-icon">${escapeHtml(t('works.icon'))}</label>
          <select id="work-icon" name="icon">${iconOptions}</select>
        </div>
        <div class="field">
          <label for="work-title">${escapeHtml(t('works.titleLabel'))}</label>
          <input id="work-title" name="title" type="text" maxlength="80" value="${escapeHtml(work.title.zh)}" required />
        </div>
        <div class="field">
          <label for="work-title-en">${escapeHtml(t('works.titleEn'))}</label>
          <input id="work-title-en" name="titleEn" type="text" maxlength="80" value="${escapeHtml(work.title.en)}" />
        </div>
        <div class="field">
          <label for="work-summary">${escapeHtml(t('works.summary'))}</label>
          <textarea id="work-summary" name="summary" rows="3" maxlength="500" required>${escapeHtml(work.summary.zh)}</textarea>
        </div>
        <div class="field">
          <label for="work-summary-en">${escapeHtml(t('works.summaryEn'))}</label>
          <textarea id="work-summary-en" name="summaryEn" rows="3" maxlength="500">${escapeHtml(work.summary.en)}</textarea>
        </div>
        <div class="field">
          <label for="work-tags">${escapeHtml(t('works.tags'))}</label>
          <input id="work-tags" name="tags" type="text" maxlength="200" value="${escapeHtml(tags)}" />
        </div>
        ${bridgePurposeField}
        <div class="field">
          <label for="work-file">${escapeHtml(t('works.uploadReplaceLabel'))}</label>
          <input id="work-file" name="file" type="file" accept=".zip,.html,.htm,application/zip,text/html" />
          <p class="field-hint">${escapeHtml(t('works.uploadReplaceHint'))}</p>
        </div>
        ${previewField}
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('works.updateSubmit'))}</button>
          <a class="text-link" href="#/works/${encodeURIComponent(work.id)}">${escapeHtml(t('works.back'))}</a>
        </div>
      </form>`,
  };
}
