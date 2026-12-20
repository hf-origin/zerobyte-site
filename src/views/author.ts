import { accountHref } from '../app/router';
import { escapeHtml } from '../lib/html';
import type { ViewContext } from './context';

export function authorName(handle: string, ctx: ViewContext): string {
  return ctx.content.accounts.find((account) => account.handle === handle)?.name ?? handle;
}

/** 详情页里的作者行：作者名称与 @handle 均可进入公开主页。 */
export function renderAuthorLine(handle: string, ctx: ViewContext): string {
  return `<p class="detail-author">
    <span class="detail-author-label">${escapeHtml(ctx.t('common.author'))}</span>
    <a class="author-link" href="${accountHref(handle)}">${escapeHtml(authorName(handle, ctx))}</a>
    <span class="author-handle">@${escapeHtml(handle)}</span>
  </p>`;
}

/** 卡片里的作者 @handle 链接。 */
export function renderHandleLink(handle: string): string {
  return `<a class="author-link" href="${accountHref(handle)}">@${escapeHtml(handle)}</a>`;
}
