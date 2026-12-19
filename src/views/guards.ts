import { icon } from '../components/icons';
import { escapeHtml } from '../lib/html';
import type { MessageKey } from '../i18n';
import type { ViewContext, ViewResult } from './context';

/** 需要登录的页面在未登录时显示的提示页。 */
export function renderLoginRequired(ctx: ViewContext, titleKey: MessageKey): ViewResult {
  return {
    title: ctx.t(titleKey),
    html: `<h1 class="page-title">${escapeHtml(ctx.t(titleKey))}</h1>
      <div class="gate-card card">
        <span class="private-icon">${icon('lock')}</span>
        <h2 class="private-title">${escapeHtml(ctx.t('auth.needLogin'))}</h2>
        <p class="private-hint">${escapeHtml(ctx.t('auth.needLoginHint'))}</p>
        <div class="gate-actions">
          <a class="primary-link" href="#/login">${escapeHtml(ctx.t('nav.login'))}</a>
          <a class="text-link" href="#/register">${escapeHtml(ctx.t('auth.toRegister'))}</a>
        </div>
      </div>`,
  };
}

/** 已登录但权限组不够时的提示页。 */
export function renderPermissionDenied(
  ctx: ViewContext,
  titleKey: MessageKey,
  titleMessageKey: MessageKey,
  hintMessageKey: MessageKey,
): ViewResult {
  return {
    title: ctx.t(titleKey),
    html: `<h1 class="page-title">${escapeHtml(ctx.t(titleKey))}</h1>
      <div class="gate-card card">
        <span class="private-icon">${icon('lock')}</span>
        <h2 class="private-title">${escapeHtml(ctx.t(titleMessageKey))}</h2>
        <p class="private-hint">${escapeHtml(ctx.t(hintMessageKey))}</p>
      </div>`,
  };
}
