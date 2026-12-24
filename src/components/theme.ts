import { escapeHtml } from '../lib/html';
import type { ThemeCatalogItem } from '../shared/types';

/** 主题自身的标志（URL 或内联 SVG 转 data URI），只用于主题卡片/预览，不替换网站 logo。 */
export function themeMarkSrc(theme: ThemeCatalogItem): string | null {
  const logo = theme.spec?.logo;
  if (!logo) return null;
  return logo.type === 'url'
    ? logo.value
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo.value)}`;
}

export function themeMarkHtml(theme: ThemeCatalogItem, className = 'theme-mark'): string {
  const src = themeMarkSrc(theme);
  return src ? `<img class="${className}" src="${escapeHtml(src)}" alt="" />` : '';
}

/** 主题预览缩略图（无完整规格的内置主题用 CSS 类，带规格的主题用配色内联绘制）。 */
export function themePreviewHtml(theme: ThemeCatalogItem): string {
  if (!theme.spec) {
    return `<div class="theme-preview theme-preview-${theme.id}" aria-hidden="true">
      <span class="tp-side"></span>
      <span class="tp-main">
        <span class="tp-line"></span>
        <span class="tp-line short"></span>
        <span class="tp-dot"></span>
      </span>
    </div>`;
  }
  const colors = theme.spec.light;
  const radius = Math.max(2, Math.min(12, theme.spec.radius / 2));
  return `<div class="theme-preview theme-preview-custom" style="background:${escapeHtml(colors.bg)};border-color:${escapeHtml(colors.border)}">
    ${themeMarkHtml(theme, 'theme-mark theme-preview-mark')}
    <span class="tp-side" style="background:${escapeHtml(colors.sidebarBg)};border-color:${escapeHtml(colors.border)};border-radius:${radius}px"></span>
    <span class="tp-main" style="background:${escapeHtml(colors.surface)};border-color:${escapeHtml(colors.border)};border-radius:${radius}px">
      <span class="tp-line" style="background:${escapeHtml(colors.accent)}"></span>
      <span class="tp-line short" style="background:${escapeHtml(colors.textMuted)}"></span>
      <span class="tp-dot" style="background:${escapeHtml(colors.accent)}"></span>
    </span>
  </div>`;
}
