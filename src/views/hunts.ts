import { escapeHtml, pick } from '../lib/html';
import { huntPageLabel } from '../shared/hunts';
import type { Hunt, HuntTarget } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

export function huntTargetHtml(target: HuntTarget, className = 'hunt-target-content'): string {
  if (target.contentType === 'svg') {
    return `<span class="${className} hunt-target-svg">${target.content}</span>`;
  }
  return `<span class="${className} hunt-target-text">${escapeHtml(target.content)}</span>`;
}

function renderReward(hunt: Hunt, ctx: ViewContext): string {
  const { themes, lang, t } = ctx;
  if (hunt.rewardType === 'theme') {
    const theme = themes.find((item) => item.id === hunt.rewardThemeId);
    const name = theme ? pick(theme.name, lang) : hunt.rewardThemeId ?? '';
    return t('hunts.rewardTheme', { name });
  }
  return t('hunts.rewardPoints', { points: hunt.rewardPoints });
}

export function renderHunts(ctx: ViewContext): ViewResult {
  const { currentAccount, hunts, huntsError, t } = ctx;
  const head = `<div class="page-head">
      <h1 class="page-title">${escapeHtml(t('hunts.title'))}</h1>
    </div>`;
  if (huntsError && !hunts) {
    return {
      title: t('hunts.title'),
      html: `${head}<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.unavailable'))}</p></div>`,
    };
  }

  const list = hunts ?? [];
  const cards = list
    .map((hunt) => {
      const found = new Set(hunt.foundTargetIds);
      const total = hunt.targets.length;
      const foundCount = hunt.targets.filter((target) => found.has(target.id)).length;
      const targetHtml = hunt.targets
        .map((target) => {
          const isFound = found.has(target.id);
          return `<div class="hunt-target${isFound ? ' is-found' : ''}">
            ${huntTargetHtml(target)}
            <span class="hunt-target-state">${escapeHtml(t(isFound ? 'hunts.found' : 'hunts.notFound'))}</span>
          </div>`;
        })
        .join('');
      const rewardBadge = `<span class="hunt-reward">${escapeHtml(renderReward(hunt, ctx))}</span>`;
      const completedBadge = hunt.completed
        ? `<span class="hunt-completed">${escapeHtml(t('hunts.completed'))}</span>`
        : '';
      const endsText = hunt.endsAt
        ? `<span class="hunt-meta">${escapeHtml(t('hunts.endsAt', { time: `${hunt.endsAt.slice(0, 16).replace('T', ' ')} UTC` }))}</span>`
        : '';
      const body = currentAccount
        ? `<p class="hunt-desc">${escapeHtml(hunt.description || t('hunts.defaultDescription'))}</p>
          <p class="section-hint">${escapeHtml(t('hunts.findHint'))}</p>
          <div class="hunt-progress">
            <span class="hunt-progress-label">${escapeHtml(t('hunts.progress', { found: foundCount, total }))}</span>
            <span class="hunt-progress-bar" aria-hidden="true"><span style="width:${total > 0 ? Math.round((foundCount / total) * 100) : 0}%"></span></span>
          </div>
          <div class="hunt-targets">${targetHtml}</div>
          ${hunt.completed ? `<p class="hunt-completed-hint">${escapeHtml(t('hunts.completedHint'))}</p>` : ''}`
        : `<p class="hunt-desc">${escapeHtml(hunt.description || t('hunts.defaultDescription'))}</p>
          <p class="section-hint">${escapeHtml(t('hunts.guestHint', { total }))}</p>
          <div class="hunt-guest-actions">
            <a class="primary-link small" href="#/login">${escapeHtml(t('nav.login'))}</a>
            <a class="text-link" href="#/register">${escapeHtml(t('nav.register'))}</a>
          </div>`;
      return `<article class="hunt-card card">
        <div class="hunt-card-head">
          <h2 class="hunt-title">${escapeHtml(hunt.title)}</h2>
          <div class="hunt-badges">
            ${rewardBadge}
            ${completedBadge}
          </div>
        </div>
        <div class="hunt-meta-row">
          <span class="hunt-meta">${escapeHtml(t('hunts.targetCount', { count: total }))}</span>
          <span class="hunt-meta">@${escapeHtml(hunt.createdBy)} · ${escapeHtml(hunt.createdAt.slice(0, 10))}</span>
          ${endsText}
        </div>
        ${body}
      </article>`;
    })
    .join('');

  return {
    title: t('hunts.title'),
    html: `${head}
      <p class="section-hint">${escapeHtml(t('hunts.pageHint'))}</p>
      ${cards ? `<div class="hunt-list">${cards}</div>` : `<div class="admin-list card"><p class="admin-empty">${escapeHtml(t('hunts.empty'))}</p></div>`}`,
  };
}

export function huntPlacementDisplay(placement: string, ctx: ViewContext): string {
  return huntPageLabel(placement, ctx.lang);
}
