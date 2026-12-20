import { escapeHtml } from '../lib/html';
import { accountHref } from '../app/router';
import { getActiveThemeLogo } from '../app/store';
import type { NavKey } from '../app/router';
import type { MessageKey, Translate } from '../i18n';
import { canAccessAdmin } from '../shared/roles';
import type { Account, IconName } from '../shared/types';
import { fullLogoHtml, markLogoHtml } from './brand';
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
  { key: 'tickets', href: '#/tickets', iconName: 'ticket', labelKey: 'nav.tickets' },
  { key: 'shop', href: '#/shop', iconName: 'store', labelKey: 'nav.shop' },
  { key: 'profile', href: '#/profile', iconName: 'card', labelKey: 'nav.profile' },
  { key: 'settings', href: '#/settings', iconName: 'gear', labelKey: 'nav.settings' },
  { key: 'admin', href: '#/admin', iconName: 'shield', labelKey: 'nav.admin' },
];

export interface ShellOptions {
  t: Translate;
  currentAccount: Account | null;
  active: NavKey | null;
  footer: string;
  viewHtml: string;
  entering: boolean;
}

export function renderShell({
  t,
  currentAccount,
  active,
  footer,
  viewHtml,
  entering,
}: ShellOptions): string {
  const visibleItems = NAV_ITEMS.filter(
    (item) => item.key !== 'admin' || (currentAccount ? canAccessAdmin(currentAccount.accessRole) : false),
  );
  const navHtml = visibleItems.map((item) => {
    const isActive = item.key === active;
    const className = isActive ? 'menu-item active' : 'menu-item';
    const current = isActive ? ' aria-current="page"' : '';
    return `<a class="${className}" href="${item.href}"${current}>${icon(item.iconName)}<span>${escapeHtml(t(item.labelKey))}</span></a>`;
  }).join('');

  const accountHtml = currentAccount
    ? `<div class="side-account">
        <a class="side-user" href="${accountHref(currentAccount.handle)}">
          <span class="side-avatar" aria-hidden="true">${escapeHtml(currentAccount.avatar)}</span>
          <span class="side-user-text">
            <span class="side-name">${escapeHtml(currentAccount.name)}</span>
            <span class="side-handle">@${escapeHtml(currentAccount.handle)}</span>
          </span>
        </a>
        <button type="button" class="side-logout" data-action="logout">${escapeHtml(t('nav.logout'))}</button>
      </div>`
    : `<div class="side-account-actions">
        <a href="#/login">${escapeHtml(t('nav.login'))}</a>
        <span aria-hidden="true">·</span>
        <a href="#/register">${escapeHtml(t('nav.register'))}</a>
      </div>`;

  const customLogo = getActiveThemeLogo();
  const brandHtml = customLogo
    ? `<span class="brand-full"><img class="brand-custom-logo" src="${escapeHtml(customLogo)}" alt="" /></span>
       <span class="brand-mark"><img class="brand-custom-logo" src="${escapeHtml(customLogo)}" alt="" /></span>`
    : `<span class="brand-full">${fullLogoHtml}</span>
       <span class="brand-mark">${markLogoHtml}</span>`;

  return `${iconSprite()}
  <div class="app">
    <aside class="sidebar">
      <a class="brand" href="#/home" aria-label="惊澜 JING LAN">
        ${brandHtml}
      </a>
      <nav class="menu" aria-label="${escapeHtml(t('nav.aria'))}">${navHtml}</nav>
      <div class="side-bottom">
        ${accountHtml}
        ${footer ? `<div class="side-foot">${escapeHtml(footer)}</div>` : ''}
      </div>
    </aside>
    <main class="main" id="main">
      <section class="page${entering ? ' is-entering' : ''}">${viewHtml}</section>
    </main>
  </div>`;
}
