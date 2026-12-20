import { icon } from '../components/icons';
import { accountHref } from '../app/router';
import { escapeHtml, pick } from '../lib/html';
import type { Translate } from '../i18n';
import type { Discussion, DiscussionReply, Lang } from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderAuthorLine } from './author';
import { renderLoginRequired } from './guards';

/** `#前端 · 12 回复 · 2026-12-19`（返回纯文本，渲染时统一转义）。 */
function metaLine(discussion: Discussion, lang: Lang, t: Translate): string {
  const tags = discussion.tags.map((tag) => pick(tag, lang)).join(' · ');
  return `#${tags} · ${t('discussions.replies', { n: discussion.replies })} · ${pick(discussion.time, lang)}`;
}

function renderThreadCard(discussion: Discussion, ctx: ViewContext): string {
  const { lang, t } = ctx;
  return `<a class="thread card" href="#/discussions/${encodeURIComponent(discussion.id)}">
    <div class="votes">${discussion.votes}</div>
    <div class="thread-body">
      <h2 class="thread-title">${escapeHtml(pick(discussion.title, lang))}</h2>
      <p class="thread-excerpt">${escapeHtml(pick(discussion.summary, lang))}</p>
      <div class="thread-meta">${escapeHtml(metaLine(discussion, lang, t))}</div>
    </div>
    ${icon('arrow', 'icon arrow')}
  </a>`;
}

function renderDiscussionsHead(ctx: ViewContext): string {
  const { t } = ctx;
  return `<div class="page-head">
    <h1 class="page-title">${escapeHtml(t('discussions.title'))}</h1>
    <a class="primary-link" href="#/discussions/new">${escapeHtml(t('discussions.publish'))}</a>
  </div>`;
}

export function renderDiscussions(ctx: ViewContext): ViewResult {
  const { content, t } = ctx;
  const head = renderDiscussionsHead(ctx);
  if (content.discussions.length === 0) {
    return {
      title: t('discussions.title'),
      html: `${head}
        <div class="empty-state card">
          <span class="empty-icon">${icon('comments')}</span>
          <h2 class="empty-title">${escapeHtml(t('discussions.emptyTitle'))}</h2>
          <p class="empty-hint">${escapeHtml(t('discussions.emptyHint'))}</p>
        </div>`,
    };
  }
  const threads = content.discussions.map((discussion) => renderThreadCard(discussion, ctx)).join('');
  return {
    title: t('discussions.title'),
    html: `${head}<div class="thread-list">${threads}</div>`,
  };
}

function renderReply(reply: DiscussionReply, ctx: ViewContext): string {
  const account = ctx.content.accounts.find((item) => item.handle === reply.author);
  const avatar = account?.avatar || reply.author.slice(0, 1).toUpperCase();
  const name = account?.name || reply.author;
  return `<article class="reply card">
    <div class="reply-author">
      <a class="reply-author-link" href="${accountHref(reply.author)}">
        <span class="reply-avatar" aria-hidden="true">${escapeHtml(avatar)}</span>
        <span>${escapeHtml(name)}</span>
        <span class="reply-handle">@${escapeHtml(reply.author)}</span>
      </a>
      <span class="reply-time">${escapeHtml(reply.createdAt.slice(0, 10))}</span>
    </div>
    <p class="reply-body">${escapeHtml(reply.body)}</p>
  </article>`;
}

export function renderDiscussionDetail(discussion: Discussion, ctx: ViewContext): ViewResult {
  const { lang, t, currentAccount } = ctx;
  const repliesHtml =
    discussion.repliesList.length > 0
      ? discussion.repliesList.map((reply) => renderReply(reply, ctx)).join('')
      : `<p class="reply-empty">${escapeHtml(t('discussions.noReplies'))}</p>`;
  const replyForm = currentAccount
    ? `<form class="reply-form card" data-form="reply" data-discussion-id="${escapeHtml(discussion.id)}">
        <textarea id="reply-body" name="body" rows="3" maxlength="2000" placeholder="${escapeHtml(t('discussions.replyPlaceholder'))}" aria-label="${escapeHtml(t('discussions.replySubmit'))}" required></textarea>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('discussions.replySubmit'))}</button>
        </div>
      </form>`
    : `<p class="reply-login"><a class="text-link" href="#/login">${escapeHtml(t('discussions.loginToReply'))}</a> · <a class="text-link" href="#/register">${escapeHtml(t('auth.toRegister'))}</a></p>`;

  return {
    title: pick(discussion.title, lang),
    html: `<a class="back-link" href="#/discussions">${icon('back')}<span>${escapeHtml(t('discussions.back'))}</span></a>
      <article class="detail-card card">
        <div class="thread-meta">${escapeHtml(metaLine(discussion, lang, t))}</div>
        <h1 class="detail-title">${escapeHtml(pick(discussion.title, lang))}</h1>
        ${renderAuthorLine(discussion.author, ctx)}
        <p class="detail-desc">${escapeHtml(pick(discussion.summary, lang))}</p>
        <div class="detail-votes"><span class="votes">${discussion.votes}</span><span class="detail-votes-label">${escapeHtml(t('discussions.votes'))}</span></div>
      </article>
      <section class="replies-section" aria-labelledby="replies-title">
        <h2 class="replies-title" id="replies-title">${escapeHtml(t('discussions.repliesTitle'))} (${discussion.replies})</h2>
        <div class="reply-list">${repliesHtml}</div>
        ${replyForm}
      </section>`,
  };
}

export function renderDiscussionNew(ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'discussions.formTitle');
  return {
    title: t('discussions.formTitle'),
    html: `<h1 class="page-title">${escapeHtml(t('discussions.formTitle'))}</h1>
      <form class="form-card card" data-form="discussion">
        <div class="field">
          <label for="discussion-title">${escapeHtml(t('discussions.titleLabel'))}</label>
          <input id="discussion-title" name="title" type="text" maxlength="120" required />
        </div>
        <div class="field">
          <label for="discussion-title-en">${escapeHtml(t('discussions.titleEn'))}</label>
          <input id="discussion-title-en" name="titleEn" type="text" maxlength="120" />
        </div>
        <div class="field">
          <label for="discussion-summary">${escapeHtml(t('discussions.summary'))}</label>
          <textarea id="discussion-summary" name="summary" rows="4" maxlength="1000" required></textarea>
        </div>
        <div class="field">
          <label for="discussion-summary-en">${escapeHtml(t('discussions.summaryEn'))}</label>
          <textarea id="discussion-summary-en" name="summaryEn" rows="4" maxlength="1000"></textarea>
        </div>
        <div class="field">
          <label for="discussion-tags">${escapeHtml(t('discussions.tags'))}</label>
          <input id="discussion-tags" name="tags" type="text" maxlength="160" />
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('discussions.submit'))}</button>
          <a class="text-link" href="#/discussions">${escapeHtml(t('discussions.back'))}</a>
        </div>
      </form>`,
  };
}
