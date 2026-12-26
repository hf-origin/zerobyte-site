import { icon } from '../components/icons';
import { themeMarkHtml, themePreviewHtml } from '../components/theme';
import type { MessageKey } from '../i18n';
import { escapeHtml, pick } from '../lib/html';
import { canAccessAdmin } from '../shared/roles';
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
  delisted: 'themes.status.delisted',
};

function formatTime(value: string): string {
  return value.slice(0, 16).replace('T', ' ');
}

export function submissionAsTheme(submission: ThemeSubmission): ThemeCatalogItem {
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

export function renderThemePreview(ctx: ViewContext): ViewResult {
  const {
    previewTheme: theme,
    previewError,
    previewAppearance,
    currentAccount,
    shop,
    settings,
    lang,
    t,
  } = ctx;
  const back = `<a class="back-link" href="#/shop">${icon('back')}<span>${escapeHtml(t('themes.goShop'))}</span></a>`;
  if (!theme) {
    return {
      title: t('themes.previewTitle'),
      html: `${back}
        <div class="gate-card card">
          <span class="private-icon">${icon('palette')}</span>
          <h2 class="private-title">${escapeHtml(t(previewError ? 'themes.previewNotFound' : 'themes.previewLoading'))}</h2>
        </div>`,
    };
  }
  const name = pick(theme.name, lang);
  const description = pick(theme.description, lang);
  const basePrice = theme.originalPrice ?? theme.price;
  const available =
    theme.id === 'default' ||
    (!theme.rewardOnly && basePrice === 0) ||
    Boolean(shop?.isOwner) ||
    Boolean(currentAccount && shop?.unlocked.includes(theme.id));
  const current = settings.skin === theme.id;
  const applyAction = available
    ? current
      ? `<span class="theme-badge">${escapeHtml(t('themes.inUse'))}</span>`
      : `<button type="button" class="primary-button" data-theme-apply="${escapeHtml(theme.id)}" data-preview-apply="true">${escapeHtml(t('shop.use'))}</button>`
    : theme.rewardOnly
      ? currentAccount
        ? `<a class="primary-button" href="#/activities">${escapeHtml(t('shop.goHunts'))}</a>`
        : `<a class="primary-button" href="#/login">${escapeHtml(t('shop.loginToRedeem'))}</a>`
      : '';
  const adminLink =
    currentAccount && canAccessAdmin(currentAccount.accessRole)
      ? `<a class="text-link" href="#/admin">${escapeHtml(t('nav.admin'))}</a>`
      : '';
  const submissionsLink = currentAccount
    ? `<a class="text-link" href="#/themes">${escapeHtml(t('themes.mySubmissions'))}</a>`
    : '';
  const price = theme.rewardOnly
    ? t('shop.activityReward')
    : theme.price > 0
      ? `${theme.price} ${t('shop.pointsUnit')}`
      : t('shop.free');
  const author =
    theme.custom && theme.author
      ? `<span>${escapeHtml(t('shop.submittedBy', { handle: theme.author }))}</span>`
      : '';
  const nextMode =
    previewAppearance === 'light' ? t('settings.appearance.dark') : t('settings.appearance.light');
  return {
    title: `${t('themes.previewTitle')} · ${name}`,
    html: `${back}
      <div class="page-head">
        <h1 class="page-title">${escapeHtml(t('themes.previewTitle'))}</h1>
        <div class="page-actions">
          ${submissionsLink}
          ${adminLink}
          <a class="text-link" href="#/shop">${escapeHtml(t('themes.goShop'))}</a>
        </div>
      </div>
      <section class="theme-preview-head card">
        <h2 class="theme-preview-name">${themeMarkHtml(theme, 'theme-mark theme-preview-mark-big')}${escapeHtml(name)}</h2>
        <p class="theme-desc">${escapeHtml(description)}</p>
        <div class="theme-preview-meta">
          ${author}
          <span>${escapeHtml(price)}</span>
        </div>
        <div class="theme-preview-actions">
          <button type="button" class="primary-button small" data-preview-toggle>${escapeHtml(t('themes.previewToggle', { mode: nextMode }))}</button>
          ${applyAction}
        </div>
      </section>
      <section class="theme-preview-showcase card">
        <h2 class="section-title">${escapeHtml(t('themes.previewSampleTitle'))}</h2>
        <p class="theme-preview-text">${escapeHtml(t('themes.previewSampleText'))}</p>
        <div class="theme-preview-row">
          <button type="button" class="primary-button" disabled>${escapeHtml(t('themes.previewSampleButton'))}</button>
          <span class="theme-badge">${escapeHtml(previewAppearance === 'light' ? t('settings.appearance.light') : t('settings.appearance.dark'))}</span>
        </div>
        <div class="field">
          <label for="theme-preview-input">${escapeHtml(t('themes.previewSampleInput'))}</label>
          <input id="theme-preview-input" type="text" placeholder="${escapeHtml(t('themes.previewSamplePlaceholder'))}" />
        </div>
      </section>`,
  };
}

export function renderSubmissionCard(
  submission: ThemeSubmission,
  ctx: ViewContext,
  review = false,
): string {
  const { t } = ctx;
  const theme = submissionAsTheme(submission);
  const previewLink = `<a class="text-link" href="#/themes/preview/${encodeURIComponent(submission.id)}">${escapeHtml(t('themes.preview'))}</a>`;
  const delistButton =
    submission.status === 'approved'
      ? `<button type="button" class="danger-button small" data-theme-delist="${escapeHtml(submission.id)}">${escapeHtml(t('themes.delist'))}</button>`
      : '';
  const reviewArea =
    review
      ? `<div class="submission-review">
          <input class="review-note" data-review-note type="text" maxlength="200" placeholder="${escapeHtml(t('themes.reviewNotePlaceholder'))}" aria-label="${escapeHtml(t('themes.reviewNote'))}" value="${escapeHtml(submission.reviewNote)}" />
          <div class="submission-review-actions">
            ${previewLink}
            <button type="button" class="primary-button small" data-theme-review="approved" data-id="${escapeHtml(submission.id)}">${escapeHtml(t('themes.review.approved'))}</button>
            <button type="button" class="danger-button small" data-theme-review="rejected" data-id="${escapeHtml(submission.id)}">${escapeHtml(t('themes.review.rejected'))}</button>
            ${delistButton}
          </div>
        </div>`
      : `<div class="submission-review-actions submission-own-actions">${previewLink}${delistButton}</div>`;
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
        <div class="page-actions">
          <a class="text-link" href="#/docs/theme-authoring">${escapeHtml(t('docs.themeAuthoringTitle'))}</a>
          <a class="primary-link" href="#/shop">${escapeHtml(t('themes.goShop'))}</a>
        </div>
      </div>
      <p class="section-hint">${escapeHtml(t('themes.submitHint', { percent }))}</p>
      <form class="form-card card theme-submit-form" data-form="theme-submit">
        <div class="field">
          <label for="theme-format">${escapeHtml(t('themes.formatLabel'))}</label>
          <textarea id="theme-format" name="format" rows="18" maxlength="300000" spellcheck="false" required>${escapeHtml(themeSubmissionTemplate())}</textarea>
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
