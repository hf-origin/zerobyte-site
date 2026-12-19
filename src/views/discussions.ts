import { icon } from '../components/icons';
import { escapeHtml, pick } from '../lib/html';
import type { Discussion } from '../shared/types';
import type { Translate } from '../i18n';
import type { Lang } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

/** `#前端 · 12 回复 · 2 小时前`（返回纯文本，渲染时统一转义）。 */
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

export function renderDiscussions(ctx: ViewContext): ViewResult {
  const { content, t } = ctx;
  if (content.discussions.length === 0) {
    return {
      title: t('discussions.title'),
      html: `<h1 class="page-title">${escapeHtml(t('discussions.title'))}</h1>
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
    html: `<h1 class="page-title">${escapeHtml(t('discussions.title'))}</h1>
      <div class="thread-list">${threads}</div>`,
  };
}

export function renderDiscussionDetail(discussion: Discussion, ctx: ViewContext): ViewResult {
  const { lang, t } = ctx;
  return {
    title: pick(discussion.title, lang),
    html: `<a class="back-link" href="#/discussions">${icon('back')}<span>${escapeHtml(t('discussions.back'))}</span></a>
      <article class="detail-card card">
        <div class="thread-meta">${escapeHtml(metaLine(discussion, lang, t))}</div>
        <h1 class="detail-title">${escapeHtml(pick(discussion.title, lang))}</h1>
        <p class="detail-desc">${escapeHtml(pick(discussion.summary, lang))}</p>
        <div class="detail-votes"><span class="votes">${discussion.votes}</span><span class="detail-votes-label">${escapeHtml(t('discussions.votes'))}</span></div>
      </article>`,
  };
}
