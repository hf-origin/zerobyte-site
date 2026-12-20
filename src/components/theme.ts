import type { ThemeItem } from '../shared/themes';

/** 主题预览缩略图（纯 CSS 绘制，用于设置页与商店）。 */
export function themePreviewHtml(theme: ThemeItem): string {
  return `<div class="theme-preview theme-preview-${theme.id}" aria-hidden="true">
    <span class="tp-side"></span>
    <span class="tp-main">
      <span class="tp-line"></span>
      <span class="tp-line short"></span>
      <span class="tp-dot"></span>
    </span>
  </div>`;
}
