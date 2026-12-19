import { escapeHtml } from '../lib/html';
import type { ViewContext, ViewResult } from './context';

export function renderHome({ t }: ViewContext): ViewResult {
  return {
    title: '',
    html: `<div class="statement-wrap">
      <div class="statement-panel">
        <div class="accent-line" aria-hidden="true"></div>
        <h1 class="statement">${escapeHtml(t('home.taglineLine1'))}<br />${escapeHtml(t('home.taglineLine2'))}</h1>
      </div>
    </div>`,
  };
}
