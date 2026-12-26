import { escapeHtml, pick } from '../lib/html';
import { roleLabelKey } from '../i18n';
import { ASSIGNABLE_ROLES, canAccessAdmin, canManageRoles } from '../shared/roles';
import type { AdminTab, ViewContext, ViewResult } from './context';
import { renderLoginRequired, renderPermissionDenied } from './guards';
import { renderSubmissionCard } from './themes';
import { huntTargetHtml } from './hunts';
import { previewUrl } from './works';
import {
  buildHuntRandomPool,
  huntPlacementDisplay,
  resolveHuntTargetPage,
} from '../shared/hunts';
import type { Hunt } from '../shared/types';

function adminSearchToolbar(name: string, placeholder: string): string {
  return `<div class="admin-list-toolbar">
    <input class="admin-list-search" type="search" data-admin-search="${name}" placeholder="${escapeHtml(placeholder)}" aria-label="${escapeHtml(placeholder)}" autocomplete="off" />
    <span class="admin-list-count" data-admin-list-count="${name}"></span>
  </div>`;
}

function adminListFooter(name: string, t: ViewContext['t']): string {
  return `<p class="admin-empty admin-list-empty" data-admin-list-empty="${name}" hidden>${escapeHtml(t('admin.noResults'))}</p>
    <div class="admin-list-pagination" data-admin-pagination="${name}"></div>`;
}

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
        account.accessRole === 'banned' && (account.banReason || account.banExpiresAt)
          ? `<span class="role-ban-reason">${escapeHtml(
              [
                account.banReason
                  ? t('roles.banReason', { reason: account.banReason })
                  : t('roles.banned'),
                account.banExpiresAt
                  ? t('roles.banUntil', {
                      time: `${account.banExpiresAt.slice(0, 16).replace('T', ' ')} UTC`,
                    })
                  : '',
              ]
                .filter(Boolean)
                .join(' · '),
            )}</span>`
          : '';
      return `<form class="row role-row" data-form="role" data-handle="${escapeHtml(account.handle)}" data-admin-item data-search="${escapeHtml(`${account.name} ${account.handle} ${account.accessRole} ${account.banReason ?? ''}`)}">
        <span class="row-label">${escapeHtml(account.name)}<span class="role-handle">@${escapeHtml(account.handle)}</span>${banReason}</span>
        <input class="role-reason" name="reason" type="text" maxlength="120" placeholder="${escapeHtml(t('roles.reasonPlaceholder'))}" aria-label="${escapeHtml(t('roles.reasonLabel'))}" />
        <input class="role-ban-until" name="banExpiresAt" type="datetime-local" aria-label="${escapeHtml(t('roles.banUntilLabel'))}" title="${escapeHtml(t('roles.banUntilLabel'))}" />
        <select name="accessRole" class="role-select" aria-label="${escapeHtml(t('roles.title'))}">${options}</select>
        <button type="submit" class="primary-button small">${escapeHtml(t('roles.save'))}</button>
        <p class="form-error role-form-error" data-form-error role="alert" hidden></p>
      </form>`;
    })
    .join('');
  return `<section class="roles-section" id="admin-roles" aria-labelledby="roles-title">
    <h2 class="section-title" id="roles-title">${escapeHtml(t('roles.title'))}</h2>
    <p class="section-hint">${escapeHtml(t('roles.hint'))}</p>
    <div class="settings-card card role-list" data-admin-list="roles" data-page-size="10">
      ${adminSearchToolbar('roles', t('admin.searchRoles'))}
      ${rows}
      ${adminListFooter('roles', t)}
    </div>
  </section>`;
}

function renderWorksSection(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const rows = content.works
    .map(
      (work) => `<div class="admin-row" data-admin-item data-search="${escapeHtml(`${pick(work.title, lang)} ${work.title.en} ${work.title.zh} ${work.author} ${work.preview ?? ''}`)}">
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
    <div class="admin-list card" data-admin-list="works" data-page-size="10">
      ${adminSearchToolbar('works', t('admin.searchWorks'))}
      ${rows}
      ${adminListFooter('works', t)}
    </div>
  </section>`;
}

function renderDiscussionsSection(ctx: ViewContext): string {
  const { content, lang, t } = ctx;
  const rows = content.discussions
    .map(
      (discussion) => `<div class="admin-row" data-admin-item data-search="${escapeHtml(`${pick(discussion.title, lang)} ${discussion.title.en} ${discussion.title.zh} ${discussion.author}`)}">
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
    <div class="admin-list card" data-admin-list="discussions" data-page-size="10">
      ${adminSearchToolbar('discussions', t('admin.searchDiscussions'))}
      ${rows}
      ${adminListFooter('discussions', t)}
    </div>
  </section>`;
}

function renderAnnouncementSection(ctx: ViewContext): string {
  const { content, t } = ctx;
  const customAnnouncements = content.announcements
    .filter((announcement) => announcement.kind === 'custom')
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  const rows = customAnnouncements
    .map((announcement) => {
      const pinBadge = announcement.pinned
        ? `<span class="announcement-pin">${escapeHtml(t('announcements.pinnedBadge'))}</span>`
        : '';
      const searchText = [
        announcement.title.zh,
        announcement.title.en,
        announcement.body.zh,
        announcement.body.en,
        announcement.author,
      ].join(' ');
      const id = escapeHtml(announcement.id);
      return `<div class="admin-row announcement-admin-row" data-admin-item data-search="${escapeHtml(searchText)}">
        <div class="admin-item">
          <span class="admin-item-title">${pinBadge}${escapeHtml(pick(announcement.title, ctx.lang))}</span>
          <span class="admin-item-meta">@${escapeHtml(announcement.author)} · ${escapeHtml(announcement.createdAt.slice(0, 10))}${announcement.link ? ` · ${escapeHtml(t('announcements.linkLabelShort'))}` : ''}</span>
        </div>
        <div class="announcement-admin-actions">
          <button type="button" class="primary-button small" data-action="toggle-announcement-pin" data-id="${id}" data-pinned="${announcement.pinned ? 'true' : 'false'}">${escapeHtml(t(announcement.pinned ? 'announcements.unpinAction' : 'announcements.pinAction'))}</button>
          <button type="button" class="primary-button small" data-action="toggle-announcement-edit" data-id="${id}" aria-expanded="false">${escapeHtml(t('admin.edit'))}</button>
          <button type="button" class="danger-button small" data-action="delete-announcement" data-id="${id}" data-confirm="false">${escapeHtml(t('admin.delete'))}</button>
        </div>
        <form class="form-card card announcement-edit-form" data-form="announcement-edit" data-id="${id}" hidden>
          <div class="field">
            <label for="announcement-edit-title-${id}">${escapeHtml(t('announcements.titleLabel'))}</label>
            <input id="announcement-edit-title-${id}" name="title" type="text" maxlength="80" required value="${escapeHtml(announcement.title.zh)}" />
          </div>
          <div class="field">
            <label for="announcement-edit-title-en-${id}">${escapeHtml(t('announcements.titleEnLabel'))}</label>
            <input id="announcement-edit-title-en-${id}" name="titleEn" type="text" maxlength="80" value="${escapeHtml(announcement.title.en)}" />
          </div>
          <div class="field">
            <label for="announcement-edit-body-${id}">${escapeHtml(t('announcements.bodyLabel'))}</label>
            <textarea id="announcement-edit-body-${id}" name="body" rows="6" maxlength="5000" required>${escapeHtml(announcement.body.zh)}</textarea>
            <p class="field-hint">${escapeHtml(t('announcements.bodyLongHint'))}</p>
          </div>
          <div class="field">
            <label for="announcement-edit-body-en-${id}">${escapeHtml(t('announcements.bodyEnLabel'))}</label>
            <textarea id="announcement-edit-body-en-${id}" name="bodyEn" rows="5" maxlength="5000">${escapeHtml(announcement.body.en)}</textarea>
          </div>
          <div class="field">
            <label for="announcement-edit-link-url-${id}">${escapeHtml(t('announcements.linkUrlLabel'))}</label>
            <input id="announcement-edit-link-url-${id}" name="linkUrl" type="text" maxlength="1000" placeholder="https://example.com/… 或 #/works" value="${escapeHtml(announcement.link?.url ?? '')}" />
            <p class="field-hint">${escapeHtml(t('announcements.linkUrlHint'))}</p>
          </div>
          <div class="field">
            <label for="announcement-edit-link-label-${id}">${escapeHtml(t('announcements.linkLabel'))}</label>
            <input id="announcement-edit-link-label-${id}" name="linkLabel" type="text" maxlength="60" placeholder="${escapeHtml(t('announcements.linkLabelPlaceholder'))}" value="${escapeHtml(announcement.link?.label?.zh ?? '')}" />
          </div>
          <div class="field">
            <label for="announcement-edit-link-label-en-${id}">${escapeHtml(t('announcements.linkLabelEn'))}</label>
            <input id="announcement-edit-link-label-en-${id}" name="linkLabelEn" type="text" maxlength="60" placeholder="${escapeHtml(t('announcements.linkLabelPlaceholder'))}" value="${escapeHtml(announcement.link?.label?.en ?? '')}" />
          </div>
          <div class="field">
            <label class="announcement-pin-option" for="announcement-edit-pinned-${id}"><input id="announcement-edit-pinned-${id}" name="pinned" type="checkbox" value="true"${announcement.pinned ? ' checked' : ''} /><span>${escapeHtml(t('announcements.pinLabel'))}</span></label>
          </div>
          <p class="form-error" data-form-error role="alert" hidden></p>
          <div class="form-actions">
            <button class="primary-button" type="submit">${escapeHtml(t('announcements.save'))}</button>
          </div>
        </form>
      </div>`;
    })
    .join('');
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
        <textarea id="announcement-body" name="body" rows="8" maxlength="5000" required></textarea>
        <p class="field-hint">${escapeHtml(t('announcements.bodyLongHint'))}</p>
      </div>
      <div class="field">
        <label for="announcement-body-en">${escapeHtml(t('announcements.bodyEnLabel'))}</label>
        <textarea id="announcement-body-en" name="bodyEn" rows="6" maxlength="5000"></textarea>
      </div>
      <div class="field">
        <label for="announcement-link-url">${escapeHtml(t('announcements.linkUrlLabel'))}</label>
        <input id="announcement-link-url" name="linkUrl" type="text" maxlength="1000" placeholder="https://example.com/… 或 #/works" />
        <p class="field-hint">${escapeHtml(t('announcements.linkUrlHint'))}</p>
      </div>
      <div class="field">
        <label for="announcement-link-label">${escapeHtml(t('announcements.linkLabel'))}</label>
        <input id="announcement-link-label" name="linkLabel" type="text" maxlength="60" placeholder="${escapeHtml(t('announcements.linkLabelPlaceholder'))}" />
      </div>
      <div class="field">
        <label for="announcement-link-label-en">${escapeHtml(t('announcements.linkLabelEn'))}</label>
        <input id="announcement-link-label-en" name="linkLabelEn" type="text" maxlength="60" placeholder="${escapeHtml(t('announcements.linkLabelPlaceholder'))}" />
      </div>
      <div class="field">
        <label class="announcement-pin-option" for="announcement-pinned"><input id="announcement-pinned" name="pinned" type="checkbox" value="true" /><span>${escapeHtml(t('announcements.pinLabel'))}</span></label>
        <p class="field-hint">${escapeHtml(t('announcements.pinHint'))}</p>
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('announcements.submit'))}</button>
      </div>
    </form>
    <h3 class="settings-subhead-title">${escapeHtml(t('announcements.manageTitle'))}</h3>
    <div class="admin-list card announcement-admin-list" data-admin-list="announcements" data-page-size="10">
      ${adminSearchToolbar('announcements', t('admin.searchAnnouncements'))}
      ${rows}
      ${adminListFooter('announcements', t)}
    </div>
  </section>`;
}

function renderThemeReviewSection(ctx: ViewContext): string {
  const { themeSubmissions, themeSubmissionsError, t } = ctx;
  let body: string;
  if (themeSubmissionsError) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('themes.submissionsUnavailable'))}</p></div>`;
  } else if (themeSubmissions === null) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('themes.submissionsLoading'))}</p></div>`;
  } else {
    body = `<div class="submission-list" data-admin-list="themes" data-page-size="6">
      ${adminSearchToolbar('themes', t('admin.searchThemes'))}
      ${themeSubmissions
        .map((submission) => {
          const searchText = [
            submission.name,
            submission.nameEn,
            submission.author,
            submission.status,
          ].join(' ');
          return `<div class="admin-list-item" data-admin-item data-search="${escapeHtml(searchText)}">${renderSubmissionCard(submission, ctx, true)}</div>`;
        })
        .join('')}
      ${adminListFooter('themes', t)}
    </div>`;
  }
  return `<section class="admin-section" id="admin-themes" aria-labelledby="admin-themes-title">
    <h2 class="section-title" id="admin-themes-title">${escapeHtml(t('themes.reviewTitle'))}</h2>
    <p class="section-hint">${escapeHtml(t('themes.reviewHint'))} <a class="text-link" href="#/docs/theme-authoring">${escapeHtml(t('docs.themeAuthoringTitle'))}</a></p>
    ${body}
  </section>`;
}

function renderPromotionSection(ctx: ViewContext): string {
  const { themes, promotions, promotionsError, lang, t } = ctx;
  const themeOptions = themes
    .map(
      (theme) =>
        `<label class="promotion-theme-option"><input type="checkbox" name="themes" value="${escapeHtml(theme.id)}" /><span>${escapeHtml(pick(theme.name, lang))}</span></label>`,
    )
    .join('');
  let list: string;
  if (promotionsError) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('promotions.unavailable'))}</p></div>`;
  } else if (promotions === null) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('promotions.loading'))}</p></div>`;
  } else if (promotions.length === 0) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('promotions.listEmpty'))}</p></div>`;
  } else {
    list = `<div class="promotion-list">${promotions
      .map((promotion) => {
        const themeNames =
          promotion.scope === 'all'
            ? t('promotions.scope.all')
            : promotion.themeIds
                .map((id) => {
                  const theme = themes.find((item) => item.id === id);
                  return theme ? pick(theme.name, lang) : id;
                })
                .join('、');
        const ended = Boolean(
          promotion.endsAt && Date.parse(promotion.endsAt) <= Date.now(),
        );
        return `<article class="promotion-card card">
          <div class="promotion-head">
            <span class="promotion-discount">-${promotion.discountPercent}%</span>
            <span class="promotion-scope">${escapeHtml(themeNames)}</span>
            ${ended ? `<span class="promotion-ended">${escapeHtml(t('promotions.ended'))}</span>` : ''}
            <button type="button" class="danger-button small" data-promotion-delete="${escapeHtml(promotion.id)}">${escapeHtml(t('promotions.cancel'))}</button>
          </div>
          <p class="promotion-reason">${escapeHtml(t('promotions.reasonLabel'))}: ${escapeHtml(promotion.reason)}</p>
          <p class="promotion-meta">${escapeHtml(t('promotions.createdBy'))}: @${escapeHtml(promotion.createdBy)} · ${escapeHtml(promotion.createdAt.slice(0, 16).replace('T', ' '))}</p>
          ${promotion.endsAt ? `<p class="promotion-meta">${escapeHtml(t('promotions.endsAtDisplay'))}: ${escapeHtml(`${promotion.endsAt.slice(0, 16).replace('T', ' ')} UTC`)}</p>` : ''}
        </article>`;
      })
      .join('')}</div>`;
  }
  return `<section class="admin-section" id="admin-promotions" aria-labelledby="admin-promotions-title">
    <h2 class="section-title" id="admin-promotions-title">${escapeHtml(t('promotions.title'))}</h2>
    <p class="section-hint">${escapeHtml(t('promotions.formHint'))}</p>
    <form class="form-card card promotion-form" data-form="promotion">
      <div class="field">
        <label for="promotion-scope">${escapeHtml(t('promotions.scopeLabel'))}</label>
        <select id="promotion-scope" name="scope">
          <option value="all">${escapeHtml(t('promotions.scope.all'))}</option>
          <option value="selected">${escapeHtml(t('promotions.scope.selected'))}</option>
        </select>
      </div>
      <div class="field">
        <label>${escapeHtml(t('promotions.themesLabel'))}</label>
        <div class="promotion-themes">${themeOptions}</div>
        <p class="field-hint">${escapeHtml(t('promotions.themesHint'))}</p>
      </div>
      <div class="field">
        <label for="promotion-discount">${escapeHtml(t('promotions.discountLabel'))}</label>
        <input id="promotion-discount" name="discountPercent" type="number" min="1" max="100" step="1" required />
      </div>
      <div class="field">
        <label for="promotion-reason">${escapeHtml(t('promotions.reasonLabel'))}</label>
        <input id="promotion-reason" name="reason" type="text" maxlength="100" placeholder="${escapeHtml(t('promotions.reasonPlaceholder'))}" required />
      </div>
      <div class="field">
        <label for="promotion-ends-at">${escapeHtml(t('promotions.endsAtLabel'))}</label>
        <input id="promotion-ends-at" name="endsAt" type="datetime-local" />
        <p class="field-hint">${escapeHtml(t('promotions.endsAtHint'))}</p>
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('promotions.submit'))}</button>
      </div>
    </form>
    <h3 class="settings-subhead-title promotion-list-title">${escapeHtml(t('promotions.listTitle'))}</h3>
    ${list}
  </section>`;
}

function renderWorkReviewSection(ctx: ViewContext): string {
  const { workReviews, workReviewsError, lang, t } = ctx;
  let body: string;
  if (workReviewsError) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('works.reviewUnavailable'))}</p></div>`;
  } else if (workReviews === null) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('works.reviewLoading'))}</p></div>`;
  } else if (workReviews.length === 0) {
    body = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('works.reviewEmpty'))}</p></div>`;
  } else {
    body = `<div class="work-review-list" data-admin-list="workReviews" data-page-size="6">${adminSearchToolbar('workReviews', t('admin.searchWorkReviews'))}${workReviews
      .map((work) => {
        const status =
          work.reviewStatus === 'rejected'
            ? `<span class="status-badge work-review-status-rejected">${escapeHtml(t('works.review.rejected'))}</span>`
            : `<span class="status-badge work-review-status-pending">${escapeHtml(t('works.review.pending'))}</span>`;
        const usage =
          work.bridgeUsage && work.bridgeUsage.length > 0
            ? `<ul class="work-usage-list">${work.bridgeUsage
                .map(
                  (item) =>
                    `<li class="work-usage-item"><div class="work-usage-head"><code>${escapeHtml(item.file)}:${item.line}</code><span class="work-usage-kind">${escapeHtml(item.kind)}</span></div><code class="work-usage-excerpt">${escapeHtml(item.excerpt)}</code></li>`,
                )
                .join('')}</ul>`
            : `<p class="field-hint">${escapeHtml(t('works.reviewNoUsage'))}</p>`;
        const previewLink =
          work.preview && work.preview.startsWith('upload:')
            ? `<a class="text-link" href="${escapeHtml(previewUrl(work.preview))}" target="_blank" rel="noopener">${escapeHtml(t('works.openPreview'))}</a>`
            : '';
        return `<article class="work-review-card card" data-work-review-card="${escapeHtml(work.id)}" data-admin-item data-search="${escapeHtml(`${pick(work.title, lang)} ${work.title.en} ${work.title.zh} ${work.author} ${work.reviewStatus}`)}">
          <div class="work-review-head">
            <h3 class="work-review-title">${escapeHtml(pick(work.title, lang))}</h3>
            ${status}
          </div>
          <p class="work-review-meta">${escapeHtml(t('works.reviewAuthor', { author: work.author }))} · ${escapeHtml(t('works.reviewUsesBridge'))}</p>
          <p class="work-review-summary">${escapeHtml(pick(work.summary, lang))}</p>
          <div class="work-review-block">
            <span class="work-review-label">${escapeHtml(t('works.bridgePurpose'))}</span>
            <p class="work-review-purpose">${escapeHtml(work.bridgePurpose || t('works.reviewNoPurpose'))}</p>
          </div>
          <div class="work-review-block">
            <span class="work-review-label">${escapeHtml(t('works.reviewUsageTitle'))}</span>
            ${usage}
          </div>
          <div class="work-review-actions">
            ${previewLink}
          </div>
          <div class="submission-review">
            <input class="review-note" data-work-review-note type="text" maxlength="300" placeholder="${escapeHtml(t('works.reviewNotePlaceholder'))}" aria-label="${escapeHtml(t('works.reviewNote'))}" value="${escapeHtml(work.reviewNote ?? '')}" />
            <div class="submission-review-actions">
              <button type="button" class="primary-button small" data-work-review="approved" data-id="${escapeHtml(work.id)}">${escapeHtml(t('works.review.approve'))}</button>
              <button type="button" class="danger-button small" data-work-review="rejected" data-id="${escapeHtml(work.id)}">${escapeHtml(t('works.review.reject'))}</button>
            </div>
          </div>
        </article>`;
      })
      .join('')}${adminListFooter('workReviews', t)}</div>`;
  }
  return `<section class="admin-section" id="admin-work-reviews" aria-labelledby="admin-work-reviews-title">
    <h2 class="section-title" id="admin-work-reviews-title">${escapeHtml(t('admin.workReviews'))}</h2>
    <p class="section-hint">${escapeHtml(t('works.reviewHint'))}</p>
    ${body}
  </section>`;
}

function renderInviteSection(ctx: ViewContext): string {
  const { inviteCodes, inviteCodesError, t } = ctx;
  let list: string;
  if (inviteCodesError) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('invite.unavailable'))}</p></div>`;
  } else if (inviteCodes === null) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('invite.loading'))}</p></div>`;
  } else {
    list = `<div class="admin-list card" data-admin-list="invites" data-page-size="10">
      ${adminSearchToolbar('invites', t('admin.searchInvites'))}
      <div class="invite-list">${inviteCodes
      .map((invite) => {
        const used = Boolean(invite.usedAt);
        return `<div class="invite-row" data-admin-item data-search="${escapeHtml(`${invite.code} ${invite.note} ${invite.createdBy} ${invite.usedBy ?? ''} ${used ? 'used' : 'unused'}`)}">
          <code class="invite-code">${escapeHtml(invite.code)}</code>
          <span class="invite-status${used ? ' is-used' : ''}">${escapeHtml(used ? t('invite.used') : t('invite.unused'))}</span>
          ${invite.note ? `<span class="invite-meta">${escapeHtml(t('invite.note'))}: ${escapeHtml(invite.note)}</span>` : ''}
          <span class="invite-meta">${escapeHtml(t('invite.creator'))}: @${escapeHtml(invite.createdBy)} · ${escapeHtml(invite.createdAt.slice(0, 16).replace('T', ' '))}</span>
          ${invite.usedBy ? `<span class="invite-meta">${escapeHtml(t('invite.usedBy'))}: @${escapeHtml(invite.usedBy)}</span>` : ''}
        </div>`;
      })
      .join('')}</div>
      ${adminListFooter('invites', t)}
    </div>`;
  }
  return `<section class="admin-section" id="admin-invites" aria-labelledby="admin-invites-title">
    <h2 class="section-title" id="admin-invites-title">${escapeHtml(t('admin.invites'))}</h2>
    <p class="section-hint">${escapeHtml(t('invite.hint'))}</p>
    <form class="form-card card invite-form" data-form="invite">
      <div class="field">
        <label for="invite-note">${escapeHtml(t('invite.noteLabel'))}</label>
        <input id="invite-note" name="note" type="text" maxlength="100" placeholder="${escapeHtml(t('invite.notePlaceholder'))}" />
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('invite.submit'))}</button>
      </div>
    </form>
    <h3 class="settings-subhead-title promotion-list-title">${escapeHtml(t('invite.listTitle'))}</h3>
    ${list}
  </section>`;
}

function renderPointsAdminSection(ctx: ViewContext): string {
  const { pointAdjustments, pointAdjustmentsError, t } = ctx;
  let list: string;
  if (pointAdjustmentsError) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('points.adjustmentsUnavailable'))}</p></div>`;
  } else if (pointAdjustments === null) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('points.adjustmentsLoading'))}</p></div>`;
  } else if (pointAdjustments.length === 0) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('points.adjustmentsEmpty'))}</p></div>`;
  } else {
    list = `<div class="points-list card">${pointAdjustments
      .map((adjustment) => {
        const sign = adjustment.delta > 0 ? '+' : '';
        const direction =
          adjustment.delta > 0 ? 'is-positive' : adjustment.delta < 0 ? 'is-negative' : '';
        return `<div class="points-row">
          <div class="points-main">
            <span class="points-type">@${escapeHtml(adjustment.handle)}</span>
            <span class="points-reason">${escapeHtml(adjustment.reason)}</span>
            <span class="points-meta">${escapeHtml(t('points.adjustmentBy', { by: adjustment.createdBy }))}</span>
          </div>
          <span class="points-delta ${direction}">${escapeHtml(`${sign}${adjustment.delta}`)}</span>
          <time class="points-time" datetime="${escapeHtml(adjustment.createdAt)}">${escapeHtml(adjustment.createdAt.slice(0, 16).replace('T', ' '))}</time>
        </div>`;
      })
      .join('')}</div>`;
  }
  return `<section class="admin-section" id="admin-points" aria-labelledby="admin-points-title">
    <h2 class="section-title" id="admin-points-title">${escapeHtml(t('points.adminTitle'))}</h2>
    <p class="section-hint">${escapeHtml(t('points.adminHint'))}</p>
    <form class="form-card card" data-form="points-adjust">
      <div class="field">
        <label for="points-handle">${escapeHtml(t('points.handleLabel'))}</label>
        <input id="points-handle" name="handle" type="text" maxlength="40" placeholder="${escapeHtml(t('points.handlePlaceholder'))}" required autocomplete="off" />
      </div>
      <div class="field">
        <label for="points-delta">${escapeHtml(t('points.deltaLabel'))}</label>
        <input id="points-delta" name="delta" type="number" step="1" required />
        <p class="field-hint">${escapeHtml(t('points.deltaHint'))}</p>
      </div>
      <div class="field">
        <label for="points-reason">${escapeHtml(t('points.reasonLabel'))}</label>
        <input id="points-reason" name="reason" type="text" maxlength="200" placeholder="${escapeHtml(t('points.reasonPlaceholder'))}" required />
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('points.submit'))}</button>
      </div>
    </form>
    <h3 class="settings-subhead-title">${escapeHtml(t('points.adjustmentsTitle'))}</h3>
    ${list}
  </section>`;
}

function renderHuntRewardText(hunt: Hunt, ctx: ViewContext): string {
  const { themes, lang, t } = ctx;
  if (hunt.rewardType === 'theme') {
    const theme = themes.find((item) => item.id === hunt.rewardThemeId);
    const name = theme ? pick(theme.name, lang) : hunt.rewardThemeId ?? '';
    return t('hunts.rewardTheme', { name });
  }
  return t('hunts.rewardPoints', { points: hunt.rewardPoints });
}

function renderHuntTargetRow(ctx: ViewContext): string {
  const { t } = ctx;
  return `<div class="hunt-target-row" data-hunt-target-row>
    <div class="hunt-target-fields">
      <label class="hunt-target-field">
        <span>${escapeHtml(t('hunts.targetType'))}</span>
        <select data-hunt-target-type>
          <option value="text">${escapeHtml(t('hunts.typeText'))}</option>
          <option value="svg">${escapeHtml(t('hunts.typeSvg'))}</option>
        </select>
      </label>
      <label class="hunt-target-field">
        <span>${escapeHtml(t('hunts.targetPlacement'))}</span>
        <select data-hunt-target-placement>
          <option value="random">${escapeHtml(t('hunts.placementRandom'))}</option>
          <option value="specified">${escapeHtml(t('hunts.placementSpecified'))}</option>
        </select>
      </label>
      <label class="hunt-target-field" data-hunt-target-link-field hidden>
        <span>${escapeHtml(t('hunts.targetLink'))}</span>
        <input data-hunt-target-link type="text" maxlength="300" placeholder="${escapeHtml(t('hunts.targetLinkPlaceholder'))}" autocomplete="off" />
      </label>
    </div>
    <textarea data-hunt-target-content rows="2" maxlength="20000" placeholder="${escapeHtml(t('hunts.targetContentPlaceholder'))}" required></textarea>
    <div class="hunt-target-row-actions">
      <button type="button" class="danger-button small" data-hunt-remove-target>${escapeHtml(t('hunts.removeTarget'))}</button>
    </div>
  </div>`;
}

function renderHuntsAdminSection(ctx: ViewContext): string {
  const { adminHunts, adminHuntsError, content, currentAccount, themes, t } = ctx;
  const isOwner = currentAccount?.accessRole === 'owner';
  const ownerId = currentAccount?.id ?? currentAccount?.handle ?? '';
  const randomPool = isOwner ? buildHuntRandomPool(content, themes) : [];
  const rewardTypeDefault = 'points';
  const themeOptions = themes
    .filter((theme) => theme.id !== 'default')
    .map(
      (theme) =>
        `<option value="${escapeHtml(theme.id)}">${escapeHtml(pick(theme.name, ctx.lang))}${theme.rewardOnly ? ` · ${escapeHtml(t('shop.activityReward'))}` : ''}</option>`,
    )
    .join('');
  let list: string;
  if (adminHuntsError) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.unavailable'))}</p></div>`;
  } else if (adminHunts === null) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.loading'))}</p></div>`;
  } else if (adminHunts.length === 0) {
    list = `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.adminEmpty'))}</p></div>`;
  } else {
    list = `<div class="hunt-admin-list">${adminHunts
      .map((hunt) => {
        const ended = Boolean(hunt.endsAt && Date.parse(hunt.endsAt) <= Date.now());
        const targetHtml = hunt.targets
          .map(
            (target) => {
              const resolvedPage = isOwner
                ? resolveHuntTargetPage(target, hunt.id, ownerId, randomPool)
                : null;
              return `<div class="hunt-admin-target">
                ${huntTargetHtml(target)}
                <span class="hunt-admin-target-meta">${escapeHtml(huntPlacementDisplay(target.placement, ctx.lang))}</span>
                ${isOwner && resolvedPage ? `<a class="text-link hunt-owner-position-link" href="${escapeHtml(resolvedPage)}">${escapeHtml(t('hunts.ownerPositionLink', { path: resolvedPage }))}</a>` : ''}
              </div>`;
            },
          )
          .join('');
        return `<article class="hunt-admin-card card">
          <div class="hunt-card-head">
            <div>
              <h3 class="hunt-title">${escapeHtml(hunt.title)}</h3>
              <div class="hunt-meta-row">
                <span class="hunt-meta">${escapeHtml(t('hunts.targetCount', { count: hunt.targets.length }))}</span>
                <span class="hunt-meta">${escapeHtml(t('hunts.completionCount', { count: hunt.completionCount ?? 0 }))}</span>
                <span class="hunt-meta">${escapeHtml(renderHuntRewardText(hunt, ctx))}</span>
                <span class="hunt-meta">@${escapeHtml(hunt.createdBy)} · ${escapeHtml(hunt.createdAt.slice(0, 16).replace('T', ' '))}</span>
                ${hunt.endsAt ? `<span class="hunt-meta">${escapeHtml(t('hunts.endsAt', { time: `${hunt.endsAt.slice(0, 16).replace('T', ' ')} UTC` }))}</span>` : ''}
              </div>
            </div>
            <div class="hunt-badges">
              <span class="hunt-status ${hunt.active && !ended ? 'is-active' : 'is-inactive'}">${escapeHtml(t(ended ? 'hunts.ended' : hunt.active ? 'hunts.active' : 'hunts.inactive'))}</span>
              <button type="button" class="primary-button small" data-hunt-toggle="${escapeHtml(hunt.id)}" data-active="${hunt.active ? 'true' : 'false'}">${escapeHtml(t(hunt.active ? 'hunts.deactivate' : 'hunts.activate'))}</button>
              <button type="button" class="danger-button small" data-hunt-delete="${escapeHtml(hunt.id)}" data-confirm="false">${escapeHtml(t('admin.delete'))}</button>
            </div>
          </div>
          ${hunt.description ? `<p class="hunt-desc">${escapeHtml(hunt.description)}</p>` : ''}
          <details class="hunt-admin-targets"${isOwner ? ' open' : ''}>
            <summary>${escapeHtml(t('hunts.targetsTitle'))}${isOwner ? ` · ${escapeHtml(t('hunts.ownerPositionTitle'))}` : ''}</summary>
            <div class="hunt-targets hunt-admin-target-list">${targetHtml}</div>
          </details>
        </article>`;
      })
      .join('')}</div>`;
  }
  const targetRow = renderHuntTargetRow(ctx);
  return `<section class="admin-section" id="admin-hunts" aria-labelledby="admin-hunts-title">
    <h2 class="section-title" id="admin-hunts-title">${escapeHtml(t('hunts.adminTitle'))}</h2>
    <p class="section-hint">${escapeHtml(t('hunts.adminHint'))}</p>
    ${isOwner ? `<p class="section-hint hunt-owner-hint">${escapeHtml(t('hunts.ownerPositionHint'))}</p>` : ''}
    <form class="form-card card" data-form="hunt">
      <div class="field">
        <label for="hunt-title">${escapeHtml(t('hunts.titleLabel'))}</label>
        <input id="hunt-title" name="title" type="text" maxlength="60" required />
      </div>
      <div class="field">
        <label for="hunt-description">${escapeHtml(t('hunts.descriptionLabel'))}</label>
        <textarea id="hunt-description" name="description" rows="3" maxlength="500"></textarea>
      </div>
      <div class="field">
        <label for="hunt-reward-type">${escapeHtml(t('hunts.rewardTypeLabel'))}</label>
        <select id="hunt-reward-type" name="rewardType">
          <option value="points"${rewardTypeDefault === 'points' ? ' selected' : ''}>${escapeHtml(t('hunts.rewardTypePoints'))}</option>
          <option value="theme">${escapeHtml(t('hunts.rewardTypeTheme'))}</option>
        </select>
      </div>
      <div class="field" data-hunt-reward-field="points">
        <label for="hunt-reward-points">${escapeHtml(t('hunts.rewardPointsLabel'))}</label>
        <input id="hunt-reward-points" name="rewardPoints" type="number" min="1" max="1000000" step="1" value="100" />
      </div>
      <div class="field" data-hunt-reward-field="theme" hidden>
        <label for="hunt-reward-theme">${escapeHtml(t('hunts.rewardThemeLabel'))}</label>
        <select id="hunt-reward-theme" name="rewardThemeId">${themeOptions}</select>
        <p class="field-hint">${escapeHtml(t('hunts.rewardThemeHint'))}</p>
      </div>
      <div class="field">
        <label for="hunt-ends-at">${escapeHtml(t('hunts.endsAtLabel'))}</label>
        <input id="hunt-ends-at" name="endsAt" type="datetime-local" />
        <p class="field-hint">${escapeHtml(t('hunts.endsAtHint'))}</p>
      </div>
      <div class="field">
        <label>${escapeHtml(t('hunts.targetsTitle'))}</label>
        <p class="field-hint">${escapeHtml(t('hunts.targetsHint'))}</p>
        <div class="hunt-target-builder" data-hunt-targets>${targetRow}</div>
        <template id="hunt-target-template">${targetRow}</template>
        <div class="form-actions">
          <button type="button" class="primary-button small" data-hunt-add-target>${escapeHtml(t('hunts.addTarget'))}</button>
        </div>
      </div>
      <p class="form-error" data-form-error role="alert" hidden></p>
      <div class="form-actions">
        <button class="primary-button" type="submit">${escapeHtml(t('hunts.create'))}</button>
      </div>
    </form>
    <h3 class="settings-subhead-title">${escapeHtml(t('hunts.adminListTitle'))}</h3>
    ${list}
  </section>`;
}

interface AdminTabItem {
  id: AdminTab;
  label: string;
  count?: string;
  attention?: boolean;
}

function renderAdminTabs(tabs: AdminTabItem[], active: AdminTab, t: ViewContext['t']): string {
  return `<nav class="admin-tabs card" role="tablist" aria-label="${escapeHtml(t('admin.tabListLabel'))}">
    ${tabs
      .map((tab) => {
        const isActive = tab.id === active;
        const className = [
          'admin-tab',
          isActive ? 'is-active' : '',
          tab.attention ? 'has-attention' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<button type="button" role="tab" id="admin-tab-${tab.id}" class="${className}" data-admin-tab="${tab.id}" aria-selected="${isActive ? 'true' : 'false'}" aria-controls="admin-panel-${tab.id}">
          <span>${escapeHtml(tab.label)}</span>
          ${tab.count !== undefined ? `<span class="admin-tab-count">${escapeHtml(tab.count)}</span>` : ''}
        </button>`;
      })
      .join('')}
  </nav>`;
}

export function renderAdmin(ctx: ViewContext): ViewResult {
  const {
    currentAccount,
    t,
    content,
    themeSubmissions,
    workReviews,
    adminHunts,
    adminTab,
  } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'admin.title');
  if (!canAccessAdmin(currentAccount.accessRole)) {
    return renderPermissionDenied(
      ctx,
      'admin.title',
      'admin.noPermission',
      'admin.noPermissionHint',
    );
  }
  const includeRoles = canManageRoles(currentAccount.accessRole);
  const pendingWork =
    workReviews === null
      ? null
      : workReviews.filter((work) => work.reviewStatus === 'pending').length;
  const pendingThemes =
    themeSubmissions === null
      ? null
      : themeSubmissions.filter((item) => item.status === 'pending').length;
  const pendingCount =
    pendingWork === null || pendingThemes === null
      ? '…'
      : String(pendingWork + pendingThemes);
  const tabs: AdminTabItem[] = [
    {
      id: 'content',
      label: t('admin.tabs.content'),
      count: String(content.works.length + content.discussions.length),
    },
    {
      id: 'review',
      label: t('admin.tabs.review'),
      count: pendingCount,
      attention: (pendingWork ?? 0) + (pendingThemes ?? 0) > 0,
    },
    { id: 'points', label: t('admin.tabs.points') },
    {
      id: 'hunts',
      label: t('admin.tabs.hunts'),
      count: adminHunts === null ? '…' : String(adminHunts.filter((hunt) => hunt.active).length),
    },
    { id: 'operations', label: t('admin.tabs.operations') },
  ];
  if (includeRoles) tabs.push({ id: 'permissions', label: t('admin.tabs.permissions') });
  const activeTab = tabs.some((tab) => tab.id === adminTab) ? adminTab : 'content';
  const panels: Record<AdminTab, string> = {
    content: `${renderWorksSection(ctx)}${renderDiscussionsSection(ctx)}`,
    review: `${renderWorkReviewSection(ctx)}${renderThemeReviewSection(ctx)}`,
    points: renderPointsAdminSection(ctx),
    hunts: `${renderHuntsAdminSection(ctx)}${renderPromotionSection(ctx)}`,
    operations: `${renderInviteSection(ctx)}${renderAnnouncementSection(ctx)}`,
    permissions: includeRoles ? renderRoleSection(ctx) : '',
  };
  return {
    title: t('admin.title'),
    html: `<div class="page-head">
        <h1 class="page-title">${escapeHtml(t('admin.title'))}</h1>
      </div>
      ${renderAdminTabs(tabs, activeTab, t)}
      <div class="admin-panel" id="admin-panel-${activeTab}" role="tabpanel" aria-labelledby="admin-tab-${activeTab}">
        ${panels[activeTab]}
      </div>`,
  };
}
