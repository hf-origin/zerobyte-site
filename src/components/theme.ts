import { escapeHtml } from '../lib/html';
import type { ThemeCatalogItem } from '../shared/types';

/** 主题预览缩略图（内置主题用 CSS 类，投稿主题用配色内联绘制）。 */
export function themePreviewHtml(theme: ThemeCatalogItem): string {
  if (!theme.custom || !theme.spec) {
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
  return `<div class="theme-preview theme-preview-custom" style="background:${escapeHtml(colors.bg)};border-color:${escapeHtml(colors.border)}" aria-hidden="true">
    <span class="tp-side" style="background:${escapeHtml(colors.sidebarBg)};border-color:${escapeHtml(colors.border)};border-radius:${radius}px"></span>
    <span class="tp-main" style="background:${escapeHtml(colors.surface)};border-color:${escapeHtml(colors.border)};border-radius:${radius}px">
      <span class="tp-line" style="background:${escapeHtml(colors.accent)}"></span>
      <span class="tp-line short" style="background:${escapeHtml(colors.textMuted)}"></span>
      <span class="tp-dot" style="background:${escapeHtml(colors.accent)}"></span>
    </span>
  </div>`;
}
