import { escapeHtml } from '../lib/html';
import type { NavKey } from '../app/router';
import type { MessageKey, Translate } from '../i18n';
import type { IconName } from '../shared/types';
import { icon, iconSprite } from './icons';

interface NavItem {
  key: NavKey;
  href: string;
  iconName: IconName;
  labelKey: MessageKey;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'home', href: '#/home', iconName: 'home', labelKey: 'nav.home' },
  { key: 'works', href: '#/works', iconName: 'folder', labelKey: 'nav.works' },
  { key: 'discussions', href: '#/discussions', iconName: 'comments', labelKey: 'nav.discussions' },
  { key: 'profile', href: '#/profile', iconName: 'card', labelKey: 'nav.profile' },
  { key: 'settings', href: '#/settings', iconName: 'gear', labelKey: 'nav.settings' },
];

export interface ShellOptions {
  t: Translate;
  active: NavKey | null;
  footer: string;
  viewHtml: string;
  entering: boolean;
}

export function renderShell({ t, active, footer, viewHtml, entering }: ShellOptions): string {
  const navHtml = NAV_ITEMS.map((item) => {
    const isActive = item.key === active;
    const className = isActive ? 'menu-item active' : 'menu-item';
    const current = isActive ? ' aria-current="page"' : '';
    return `<a class="${className}" href="${item.href}"${current}>${icon(item.iconName)}<span>${escapeHtml(t(item.labelKey))}</span></a>`;
  }).join('');

  return `${iconSprite()}
  <div class="app">
    <aside class="sidebar">
      <nav class="menu" aria-label="${escapeHtml(t('nav.aria'))}">${navHtml}</nav>
      ${footer ? `<div class="side-foot">${escapeHtml(footer)}</div>` : ''}
    </aside>
    <main class="main" id="main">
      <section class="page${entering ? ' is-entering' : ''}">${viewHtml}</section>
    </main>
  </div>`;
}
