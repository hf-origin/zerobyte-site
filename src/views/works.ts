import { icon } from '../components/icons';
import { escapeHtml, pick, tagLine } from '../lib/html';
import { configuredApiBase } from '../services/api';
import { canAccessAdmin, canPublishWork } from '../shared/roles';
import type { Work } from '../shared/types';
import { renderAuthorLine, renderHandleLink } from './author';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';

function uploadedPreviewSrc(id: string): string {
  const apiBase = configuredApiBase();
  const local = Boolean(
    apiBase && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(apiBase),
  );
  const base =
    local && apiBase ? `${apiBase.replace(/\/+$/, '')}/preview/` : 'https://sites.jl0.cc.cd/';
  return `${base}${encodeURIComponent(id)}/`;
}

export function previewUrl(preview: string): string {
  const base = preview.startsWith('upload:')
    ? uploadedPreviewSrc(preview.slice('upload:'.length))
    : preview;
  const version = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : '';
  if (!version) return base;
  return `${base}${base.includes('?') ? '&' : '?'}v=${encodeURIComponent(version)}`;
}

function renderWorkCard(work: Work, ctx: ViewContext): string {
  const { lang } = ctx;
  const href = `#/works/${encodeURIComponent(work.id)}`;
  return `<article class="project-card card">
    <a class="project-card-link" href="${escapeHtml(href)}">
      <span class="project-badge">${icon(work.icon)}</span>
      ${icon('arrow', 'icon arrow')}
      <h2 class="project-title">${escapeHtml(pick(work.title, lang))}</h2>
      <p class="project-desc">${escapeHtml(pick(work.summary, lang))}</p>
    </a>
    <div class="project-footer">
      <div class="project-footer-info">
        <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
        ${renderHandleLink(work.author)}
      </div>
    </div>
  </article>`;
}

function renderWorksHead(ctx: ViewContext): string {
  const { t, currentAccount } = ctx;
  const myWorks =
    currentAccount && canPublishWork(currentAccount.accessRole)
      ? `<a class="text-link" href="#/works/mine">${escapeHtml(t('works.myWorks'))}</a>`
      : '';
  return `<div class="page-head">
    <h1 class="page-title">${escapeHtml(t('works.title'))}</h1>
    <div class="page-actions"><a class="text-link" href="#/docs/works-bridge">${escapeHtml(t('works.bridgeDoc'))}</a>${myWorks}<a class="primary-link" href="#/works/new">${escapeHtml(t('works.publish'))}</a></div>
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
  const { lang, t, currentAccount } = ctx;
  const title = pick(work.title, lang);
  const canEdit =
    currentAccount &&
    (canAccessAdmin(currentAccount.accessRole) ||
      (canPublishWork(currentAccount.accessRole) && work.author === currentAccount.handle));
  const editAction = canEdit
    ? `<div class="detail-actions"><a class="primary-link" href="#/works/${encodeURIComponent(work.id)}/edit">${escapeHtml(t('works.editAction'))}</a></div>`
    : '';
  const previewSrc = work.preview ? previewUrl(work.preview) : '';
  const preview = previewSrc
    ? `<section class="preview-section" aria-labelledby="preview-title">
        <div class="preview-head">
          <h2 class="section-title" id="preview-title">${escapeHtml(t('works.previewTitle'))}</h2>
          <div class="preview-actions">
            <button type="button" class="primary-link preview-button" data-action="fullscreen-preview">${escapeHtml(t('works.fullscreen'))}</button>
            <a class="primary-link" href="#/works/${encodeURIComponent(work.id)}/play" target="_blank" rel="noopener">${escapeHtml(t('works.openPreview'))}</a>
          </div>
        </div>
        <div class="preview-frame">
          <iframe
            src="${escapeHtml(previewSrc)}"
            data-work-frame
            title="${escapeHtml(title)}"
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads allow-presentation"
            allow="fullscreen; autoplay; clipboard-write; encrypted-media; gamepad"
            allowfullscreen
          ></iframe>
        </div>
        <p class="preview-hint">${escapeHtml(t('works.previewTip'))}</p>
      </section>`
    : `<section class="preview-section" aria-labelledby="preview-title">
        <h2 class="section-title" id="preview-title">${escapeHtml(t('works.previewTitle'))}</h2>
        <div class="preview-frame preview-empty">
          <p class="field-hint">${escapeHtml(t('works.noPreview'))}</p>
        </div>
      </section>`;
  return {
    title,
    html: `<a class="back-link" href="#/works">${icon('back')}<span>${escapeHtml(t('works.back'))}</span></a>
      <article class="detail-card card">
        <span class="project-badge">${icon(work.icon)}</span>
        <h1 class="detail-title">${escapeHtml(title)}</h1>
        ${renderAuthorLine(work.author, ctx)}
        <p class="detail-desc">${escapeHtml(pick(work.summary, lang))}</p>
        <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
        ${editAction}
      </article>
      ${preview}`,
  };
}

export function renderWorkPlay(work: Work, ctx: ViewContext): ViewResult {
  const { lang, t } = ctx;
  const title = pick(work.title, lang);
  const previewSrc = work.preview ? previewUrl(work.preview) : '';
  if (!previewSrc) {
    return {
      title,
      html: `<div class="work-play work-play-empty">
        <p class="field-hint">${escapeHtml(t('works.noPreview'))}</p>
        <a class="primary-link" href="#/works/${encodeURIComponent(work.id)}">${escapeHtml(t('works.back'))}</a>
      </div>`,
    };
  }
  return {
    title,
    html: `<div class="work-play">
      <iframe
        src="${escapeHtml(previewSrc)}"
        data-work-frame
        title="${escapeHtml(title)}"
        loading="eager"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads allow-presentation"
        allow="fullscreen; autoplay; clipboard-write; encrypted-media; gamepad"
        allowfullscreen
      ></iframe>
      <a class="work-play-back" href="#/works/${encodeURIComponent(work.id)}">${escapeHtml(t('works.back'))}</a>
    </div>`,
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
          <label for="work-file">${escapeHtml(t('works.uploadLabel'))}</label>
          <input id="work-file" name="file" type="file" accept=".zip,.html,.htm,application/zip,text/html" />
          <p class="field-hint">${escapeHtml(t('works.uploadHint'))}</p>
        </div>
        <div class="field">
          <label for="work-preview">${escapeHtml(t('works.previewLabel'))}</label>
          <input id="work-preview" name="preview" type="text" maxlength="120" pattern="previews/[A-Za-z0-9][A-Za-z0-9_\\-]*/" placeholder="previews/my-game/" />
          <p class="field-hint">${escapeHtml(t('works.previewHint'))}</p>
        </div>
        <div class="field">
          <label for="work-bridge-purpose">${escapeHtml(t('works.bridgePurpose'))}</label>
          <textarea id="work-bridge-purpose" name="bridgePurpose" rows="3" maxlength="1000" placeholder="${escapeHtml(t('works.bridgePurposePlaceholder'))}"></textarea>
          <p class="field-hint">${escapeHtml(t('works.bridgePurposeHint'))} <a class="text-link" href="#/docs/works-bridge">${escapeHtml(t('works.bridgeDoc'))}</a></p>
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('works.submit'))}</button>
          <a class="text-link" href="#/works">${escapeHtml(t('works.back'))}</a>
        </div>
      </form>`,
  };
}
