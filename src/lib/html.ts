import type { Lang, Localized } from '../shared/types';

/** 所有动态文本进入模板前都要过这里。 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function pick(value: Localized, lang: Lang): string {
  return value[lang];
}

/** 标签行：`TypeScript · React · 开源`（返回纯文本，渲染时再转义）。 */
export function tagLine(tags: Localized[], lang: Lang): string {
  return tags.map((tag) => pick(tag, lang)).join(' · ');
}
