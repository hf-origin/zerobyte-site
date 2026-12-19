import { icon } from '../components/icons';
import { escapeHtml, pick, tagLine } from '../lib/html';
import { canAccessAdmin, canPublishWork } from '../shared/roles';
import type { Work } from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';

function externalLink(work: Work): string | null {
  return work.link && /^https?:\/\//.test(work.link) ? work.link : null;
}

function canDeleteWork(work: Work, ctx: ViewContext): boolean {
  const account = ctx.currentAccount;
  if (!account) return false;
  return (
    canAccessAdmin(account.accessRole) ||
    (canPublishWork(account.accessRole) && work.author === account.handle)
  );
}

function renderWorkCard(work: Work, ctx: ViewContext): string {
  const { lang, t } = ctx;
  const link = externalLink(work);
  const href = link ?? `#/works/${encodeURIComponent(work.id)}`;
  const target = link ? ' target="_blank" rel="noopener noreferrer"' : '';
  const del = canDeleteWork(work, ctx)
    ? `<button type="button" class="danger-button small" data-action="delete-work" data-id="${escapeHtml(work.id)}">${escapeHtml(t('admin.delete'))}</button>`
    : '';
  return `<article class="project-card card">
    <a class="project-card-link" href="${escapeHtml(href)}"${target}>
      <span class="project-badge">${icon(work.icon)}</span>
      ${icon('arrow', 'icon arrow')}
      <h2 class="project-title">${escapeHtml(pick(work.title, lang))}</h2>
      <p class="project-desc">${escapeHtml(pick(work.summary, lang))}</p>
    </a>
    <div class="project-footer">
      <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
      ${del}
    </div>
  </article>`;
}

function renderWorksHead(ctx: ViewContext): string {
  const { t } = ctx;
  return `<div class="page-head">
    <h1 class="page-title">${escapeHtml(t('works.title'))}</h1>
    <a class="primary-link" href="#/works/new">${escapeHtml(t('works.publish'))}</a>
  </div>`;
}

export function renderWorks(ctx: ViewContext): ViewResult {
  const { content, t } = ctx;
  const head = renderWorksHead(ctx);
  if (content.works.length === 0) {
    return {
      title: t('works.title'),
      html: `${head}
        <div class="empty-state card">
          <span class="empty-icon">${icon('folder')}</span>
          <h2 class="empty-title">${escapeHtml(t('works.emptyTitle'))}</h2>
          <p class="empty-hint">${escapeHtml(t('works.emptyHint'))}</p>
        </div>`,
    };
  }
  const cards = content.works.map((work) => renderWorkCard(work, ctx)).join('');
  return {
    title: t('works.title'),
    html: `${head}<div class="works-grid">${cards}</div>`,
  };
}

export function renderWorkDetail(work: Work, ctx: ViewContext): ViewResult {
  const { lang, t } = ctx;
  const link = externalLink(work);
  const visit = link
    ? `<a class="primary-link" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('works.visit'))}</a>`
    : '';
  const del = canDeleteWork(work, ctx)
    ? `<button type="button" class="danger-button" data-action="delete-work" data-id="${escapeHtml(work.id)}">${escapeHtml(t('admin.delete'))}</button>`
    : '';
  const actions = visit || del ? `<div class="detail-actions">${visit}${del}</div>` : '';
  return {
    title: pick(work.title, lang),
    html: `<a class="back-link" href="#/works">${icon('back')}<span>${escapeHtml(t('works.back'))}</span></a>
      <article class="detail-card card">
        <span class="project-badge">${icon(work.icon)}</span>
        <h1 class="detail-title">${escapeHtml(pick(work.title, lang))}</h1>
        <p class="detail-desc">${escapeHtml(pick(work.summary, lang))}</p>
        <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
        ${actions}
      </article>`,
  };
}

export function renderWorkNew(ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'works.formTitle');
  if (!canPublishWork(currentAccount.accessRole)) {
    return renderPermissionDenied(
      ctx,
      'works.formTitle',
      'works.noPermission',
      'works.noPermissionHint',
    );
  }
  return {
    title: t('works.formTitle'),
    html: `<h1 class="page-title">${escapeHtml(t('works.formTitle'))}</h1>
      <form class="form-card card" data-form="work">
        <div class="field">
          <label for="work-icon">${escapeHtml(t('works.icon'))}</label>
          <select id="work-icon" name="icon">
            <option value="code">${escapeHtml(t('works.icon.code'))}</option>
            <option value="star">${escapeHtml(t('works.icon.star'))}</option>
            <option value="folder">${escapeHtml(t('works.icon.folder'))}</option>
          </select>
        </div>
        <div class="field">
          <label for="work-title">${escapeHtml(t('works.titleLabel'))}</label>
          <input id="work-title" name="title" type="text" maxlength="80" required />
        </div>
        <div class="field">
          <label for="work-title-en">${escapeHtml(t('works.titleEn'))}</label>
          <input id="work-title-en" name="titleEn" type="text" maxlength="80" />
        </div>
        <div class="field">
          <label for="work-summary">${escapeHtml(t('works.summary'))}</label>
          <textarea id="work-summary" name="summary" rows="3" maxlength="500" required></textarea>
        </div>
        <div class="field">
          <label for="work-summary-en">${escapeHtml(t('works.summaryEn'))}</label>
          <textarea id="work-summary-en" name="summaryEn" rows="3" maxlength="500"></textarea>
        </div>
        <div class="field">
          <label for="work-tags">${escapeHtml(t('works.tags'))}</label>
          <input id="work-tags" name="tags" type="text" maxlength="200" />
        </div>
        <div class="field">
          <label for="work-link">${escapeHtml(t('works.link'))}</label>
          <input id="work-link" name="link" type="url" maxlength="500" placeholder="https://" />
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('works.submit'))}</button>
          <a class="text-link" href="#/works">${escapeHtml(t('works.back'))}</a>
        </div>
      </form>`,
  };
}
