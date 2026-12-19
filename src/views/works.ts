import { icon } from '../components/icons';
import { escapeHtml, pick, tagLine } from '../lib/html';
import type { Work } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

function renderWorkCard(work: Work, ctx: ViewContext): string {
  const { lang } = ctx;
  return `<a class="project-card card" href="#/works/${encodeURIComponent(work.id)}">
    <span class="project-badge">${icon(work.icon)}</span>
    ${icon('arrow', 'icon arrow')}
    <h2 class="project-title">${escapeHtml(pick(work.title, lang))}</h2>
    <p class="project-desc">${escapeHtml(pick(work.summary, lang))}</p>
    <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
  </a>`;
}

export function renderWorks(ctx: ViewContext): ViewResult {
  const { content, t } = ctx;
  if (content.works.length === 0) {
    return {
      title: t('works.title'),
      html: `<h1 class="page-title">${escapeHtml(t('works.title'))}</h1>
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
    html: `<h1 class="page-title">${escapeHtml(t('works.title'))}</h1>
      <div class="works-grid">${cards}</div>`,
  };
}

export function renderWorkDetail(work: Work, ctx: ViewContext): ViewResult {
  const { lang, t } = ctx;
  return {
    title: pick(work.title, lang),
    html: `<a class="back-link" href="#/works">${icon('back')}<span>${escapeHtml(t('works.back'))}</span></a>
      <article class="detail-card card">
        <span class="project-badge">${icon(work.icon)}</span>
        <h1 class="detail-title">${escapeHtml(pick(work.title, lang))}</h1>
        <p class="detail-desc">${escapeHtml(pick(work.summary, lang))}</p>
        <div class="project-tags">${escapeHtml(tagLine(work.tags, lang))}</div>
      </article>`,
  };
}
