import { escapeHtml } from '../lib/html';
import { NEWYEAR_WISH_MAX_LENGTH } from '../shared/newyear';
import type { ViewContext, ViewResult } from './context';

function formatWishTime(value: string): string {
  return value.slice(0, 16).replace('T', ' ');
}

function renderWishes(ctx: ViewContext, state: NonNullable<ViewContext['newyear']>): string {
  const { currentAccount, t } = ctx;
  const form = currentAccount
    ? `<form class="newyear-wish-form" data-form="newyear-wish">
        <label for="newyear-wish-body">${escapeHtml(t('newyear.wishLabel'))}</label>
        <textarea id="newyear-wish-body" name="body" rows="3" maxlength="${NEWYEAR_WISH_MAX_LENGTH}" placeholder="${escapeHtml(t('newyear.wishPlaceholder'))}" required>${escapeHtml(state.myWish?.body ?? '')}</textarea>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t(state.myWish ? 'newyear.wishUpdate' : 'newyear.wishSubmit'))}</button>
          <span class="field-hint">${escapeHtml(t(state.myWish ? 'newyear.wishEditHint' : 'newyear.wishOneHint'))}</span>
        </div>
      </form>`
    : `<div class="newyear-wish-login">
        <p>${escapeHtml(t('newyear.wishLogin'))}</p>
        <p class="field-hint">${escapeHtml(t('newyear.wishLoginHint'))}</p>
        <div class="newyear-wish-login-actions">
          <a class="primary-button small" href="#/login">${escapeHtml(t('nav.login'))}</a>
          <a class="text-link" href="#/register">${escapeHtml(t('nav.register'))}</a>
        </div>
      </div>`;
  const list = state.wishes.length
    ? `<div class="newyear-wish-list">${state.wishes
        .map(
          (wish) => `<article class="newyear-wish${currentAccount?.handle === wish.author ? ' is-mine' : ''}">
            <div class="newyear-wish-meta">
              <a class="text-link" href="#/u/${encodeURIComponent(wish.author)}">${escapeHtml(wish.name)}</a>
              <span class="newyear-wish-handle">@${escapeHtml(wish.author)}</span>
              <time>${escapeHtml(formatWishTime(wish.updatedAt))}</time>
            </div>
            <p class="newyear-wish-text">${escapeHtml(wish.body)}</p>
          </article>`,
        )
        .join('')}</div>`
    : `<p class="newyear-wish-empty">${escapeHtml(t('newyear.wishEmpty'))}</p>`;
  return `${form}${list}`;
}

export function renderNewyear(ctx: ViewContext): ViewResult {
  const { newyear, newyearError, t } = ctx;
  let wishesBody: string;
  if (newyearError && !newyear) {
    wishesBody = `<p class="newyear-wish-empty">${escapeHtml(t('newyear.unavailable'))}</p>`;
  } else if (!newyear) {
    wishesBody = `<p class="newyear-wish-empty">${escapeHtml(t('newyear.loading'))}</p>`;
  } else {
    wishesBody = renderWishes(ctx, newyear);
  }
  return {
    title: t('newyear.title'),
    html: `<div class="newyear-page" data-newyear-page data-phase="before">
      <canvas class="newyear-fireworks" data-newyear-fireworks aria-hidden="true"></canvas>
      <section class="newyear-hero">
        <p class="newyear-eyebrow">2026 → 2027</p>
        <h1 class="newyear-title">${escapeHtml(t('newyear.title'))}</h1>
        <p class="newyear-sub">${escapeHtml(t('newyear.subtitle'))}</p>
        <div class="newyear-phase newyear-phase-before">
          <p class="newyear-countdown-label">${escapeHtml(t('newyear.countdownLabel'))}</p>
          <div class="newyear-countdown" data-newyear-countdown>
            <div class="newyear-time"><strong data-newyear-days>00</strong><span>${escapeHtml(t('newyear.unitDays'))}</span></div>
            <div class="newyear-time"><strong data-newyear-hours>00</strong><span>${escapeHtml(t('newyear.unitHours'))}</span></div>
            <div class="newyear-time"><strong data-newyear-minutes>00</strong><span>${escapeHtml(t('newyear.unitMinutes'))}</span></div>
            <div class="newyear-time"><strong data-newyear-seconds>00</strong><span>${escapeHtml(t('newyear.unitSeconds'))}</span></div>
          </div>
          <p class="newyear-hint">${escapeHtml(t('newyear.countdownHint'))}</p>
        </div>
        <div class="newyear-phase newyear-phase-after">
          <p class="newyear-celebrate">${escapeHtml(t('newyear.celebrate'))}</p>
          <p class="newyear-hint">${escapeHtml(t('newyear.afterHint'))}</p>
        </div>
        <div class="newyear-phase newyear-phase-ended">
          <p class="newyear-celebrate">${escapeHtml(t('newyear.endedTitle'))}</p>
          <p class="newyear-hint">${escapeHtml(t('newyear.endedHint'))}</p>
        </div>
        <div class="newyear-actions">
          <a class="primary-button" href="#/activities">${escapeHtml(t('newyear.activityLink'))}</a>
          <a class="text-link" href="#/themes/preview/newyear2027">${escapeHtml(t('newyear.themeLink'))}</a>
        </div>
      </section>
      <section class="newyear-wishes card" aria-labelledby="newyear-wishes-title">
        <div class="newyear-wishes-head">
          <div>
            <h2 class="section-title" id="newyear-wishes-title">${escapeHtml(t('newyear.wishTitle'))}</h2>
            <p class="section-hint">${escapeHtml(t('newyear.wishHint'))}</p>
          </div>
          ${newyear ? `<span class="newyear-wish-count">${escapeHtml(t('newyear.wishCount', { count: newyear.total }))}</span>` : ''}
        </div>
        ${wishesBody}
      </section>
    </div>`,
  };
}
