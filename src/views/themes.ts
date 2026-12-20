import { icon } from '../components/icons';
import { themePreviewHtml } from '../components/theme';
import type { MessageKey } from '../i18n';
import { escapeHtml } from '../lib/html';
import { THEME_AUTHOR_SHARE, themeSubmissionTemplate } from '../shared/themes';
import type {
  ThemeCatalogItem,
  ThemeSubmission,
  ThemeSubmissionStatus,
} from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired } from './guards';

const STATUS_KEYS: Record<ThemeSubmissionStatus, MessageKey> = {
  pending: 'themes.status.pending',
  approved: 'themes.status.approved',
  rejected: 'themes.status.rejected',
};

function formatTime(value: string): string {
  return value.slice(0, 16).replace('T', ' ');
}

function submissionAsTheme(submission: ThemeSubmission): ThemeCatalogItem {
  return {
    id: submission.id,
    name: { zh: submission.name, en: submission.nameEn || submission.name },
    description: {
      zh: submission.description,
      en: submission.descriptionEn || submission.description,
    },
    price: submission.price,
    iconSet: submission.spec.iconSet,
    custom: true,
    author: submission.author,
    spec: submission.spec,
  };
}

export function renderSubmissionCard(
  submission: ThemeSubmission,
  ctx: ViewContext,
  review = false,
): string {
  const { t } = ctx;
  const theme = submissionAsTheme(submission);
  const reviewArea =
    review
      ? `<div class="submission-review">
          <input class="review-note" data-review-note type="text" maxlength="200" placeholder="${escapeHtml(t('themes.reviewNotePlaceholder'))}" aria-label="${escapeHtml(t('themes.reviewNote'))}" value="${escapeHtml(submission.reviewNote)}" />
          <div class="submission-review-actions">
            <button type="button" class="primary-button small" data-theme-review="approved" data-id="${escapeHtml(submission.id)}">${escapeHtml(t('themes.review.approved'))}</button>
            <button type="button" class="danger-button small" data-theme-review="rejected" data-id="${escapeHtml(submission.id)}">${escapeHtml(t('themes.review.rejected'))}</button>
          </div>
        </div>`
      : '';
  return `<article class="submission-card card" data-submission-id="${escapeHtml(submission.id)}">
    <div class="submission-preview">${themePreviewHtml(theme)}</div>
    <div class="submission-main">
      <div class="submission-head">
        <h3 class="submission-title">${escapeHtml(submission.name)}${submission.nameEn ? ` <span class="submission-title-en">${escapeHtml(submission.nameEn)}</span>` : ''}</h3>
        <span class="status-badge submission-status-${submission.status}">${escapeHtml(t(STATUS_KEYS[submission.status]))}</span>
      </div>
      <p class="submission-desc">${escapeHtml(submission.description)}</p>
      <div class="submission-meta">
        <span>${escapeHtml(theme.price > 0 ? `${theme.price} ${t('shop.pointsUnit')}` : t('shop.free'))}</span>
        <span>${escapeHtml(t('shop.submittedBy', { handle: submission.author }))}</span>
        <span>${escapeHtml(formatTime(submission.createdAt))}</span>
      </div>
      ${submission.reviewNote ? `<p class="submission-note">${escapeHtml(t('themes.reviewNote'))}: ${escapeHtml(submission.reviewNote)}</p>` : ''}
      ${reviewArea}
    </div>
  </article>`;
}

function renderMySubmissions(ctx: ViewContext): string {
  const { themeSubmissions, themeSubmissionsError, t } = ctx;
  if (themeSubmissionsError) {
    return `<section class="themes-section">
      <h2 class="section-title">${escapeHtml(t('themes.mySubmissions'))}</h2>
      <div class="ticket-status-card card"><p class="field-hint">${escapeHtml(t('themes.submissionsUnavailable'))}</p></div>
    </section>`;
  }
  if (themeSubmissions === null) {
    return `<section class="themes-section">
      <h2 class="section-title">${escapeHtml(t('themes.mySubmissions'))}</h2>
      <div class="ticket-status-card card"><p class="field-hint">${escapeHtml(t('themes.submissionsLoading'))}</p></div>
    </section>`;
  }
  const body =
    themeSubmissions.length > 0
      ? `<div class="submission-list">${themeSubmissions.map((item) => renderSubmissionCard(item, ctx)).join('')}</div>`
      : `<div class="empty-state card">
          <span class="empty-icon">${icon('palette')}</span>
          <h2 class="empty-title">${escapeHtml(t('themes.noSubmissions'))}</h2>
          <p class="empty-hint">${escapeHtml(t('themes.noSubmissionsHint'))}</p>
        </div>`;
  return `<section class="themes-section">
    <h2 class="section-title">${escapeHtml(t('themes.mySubmissions'))}</h2>
    <p class="section-hint">${escapeHtml(t('themes.mySubmissionsHint'))}</p>
    ${body}
  </section>`;
}

export function renderThemeSubmissions(ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'themes.submitTitle');
  const percent = Math.round(THEME_AUTHOR_SHARE * 100);
  return {
    title: t('themes.submitTitle'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('themes.submitTitle'))}</h1>
        <a class="primary-link" href="#/shop">${escapeHtml(t('themes.goShop'))}</a>
      </div>
      <p class="section-hint">${escapeHtml(t('themes.submitHint', { percent }))}</p>
      <form class="form-card card theme-submit-form" data-form="theme-submit">
        <div class="field">
          <label for="theme-format">${escapeHtml(t('themes.formatLabel'))}</label>
          <textarea id="theme-format" name="format" rows="18" maxlength="20000" spellcheck="false" required>${escapeHtml(themeSubmissionTemplate())}</textarea>
          <p class="field-hint">${escapeHtml(t('themes.formatHint'))}</p>
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('themes.submit'))}</button>
        </div>
      </form>
      ${renderMySubmissions(ctx)}`,
  };
}
