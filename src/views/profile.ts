import { icon } from '../components/icons';
import { roleLabelKey } from '../i18n';
import { escapeHtml, pick } from '../lib/html';
import { pointShopBadgeDef } from '../shared/point-shop';
import type { Account, IconName } from '../shared/types';
import type { ViewContext, ViewResult } from './context';

interface StatItem {
  iconName: IconName;
  value: string;
  label: string;
}

/** 某个账号的公开主页（`#/u/:handle`，或已登录时的 `#/profile`）。 */
export function renderAccountProfile(account: Account, ctx: ViewContext): ViewResult {
  const { content, settings, lang, t } = ctx;
  const heading = `<h1 class="page-title">${escapeHtml(t('profile.title'))}</h1>`;

  // 本地隐私开关只影响自己的主页；查看别人主页时始终展示公开资料。
  const isOwnProfile = ctx.currentAccount?.handle === account.handle;
  if (isOwnProfile && settings.visibility === 'private') {
    return {
      title: account.name,
      html: `${heading}
        <div class="private-card card">
          <span class="private-icon">${icon('lock')}</span>
          <h2 class="private-title">${escapeHtml(t('profile.privateTitle'))}</h2>
          <p class="private-hint">${escapeHtml(t('profile.privateHint'))}</p>
        </div>`,
    };
  }

  const authoredWorks = content.works.filter((work) => work.author === account.handle);
  const authoredDiscussions = content.discussions.filter(
    (discussion) => discussion.author === account.handle,
  );
  const stats: StatItem[] = [
    { iconName: 'code', value: String(authoredWorks.length), label: t('profile.stats.works') },
    {
      iconName: 'comments',
      value: String(authoredDiscussions.length),
      label: t('profile.stats.questions'),
    },
    {
      iconName: 'star',
      value: String(authoredDiscussions.reduce((sum, item) => sum + item.votes, 0)),
      label: t('profile.stats.likes'),
    },
  ];
  const statsHtml = stats
    .map(
      (stat) => `<div class="stat">
        ${icon(stat.iconName, 'icon stat-icon')}
        <div class="stat-value">${escapeHtml(stat.value)}</div>
        <div class="stat-label">${escapeHtml(stat.label)}</div>
      </div>`,
    )
    .join('');

  const linksHtml = account.links
    .map((link) =>
      link.href
        ? `<a class="profile-link" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`
        : `<span class="profile-link">${escapeHtml(link.label)}</span>`,
    )
    .join('<span class="link-sep" aria-hidden="true">·</span>');
  const bioText = pick(account.bio, lang);
  const roleText = pick(account.role, lang);
  const badgesHtml = (account.badges ?? [])
    .map((id) => {
      const badge = pointShopBadgeDef(id);
      if (!badge) return '';
      return `<span class="profile-badge">${escapeHtml(pick(badge.name, lang))}</span>`;
    })
    .join('');
  const findMeHtml =
    account.links.length > 0
      ? `<section class="find-me" aria-labelledby="find-me-title">
          <h2 class="links-title" id="find-me-title">${escapeHtml(t('profile.findMe'))}</h2>
          <div class="links-body">${linksHtml}</div>
        </section>`
      : '';

  return {
    title: account.name,
    html: `${heading}
      <article class="profile-card card">
        <div class="avatar" aria-hidden="true">${escapeHtml(account.avatar)}</div>
        <div class="profile-body">
          <h2 class="profile-name">${escapeHtml(account.name)}<span class="role-badge">${escapeHtml(t(roleLabelKey(account.accessRole)))}</span></h2>
          ${roleText ? `<p class="profile-role">${escapeHtml(roleText)}</p>` : ''}
          ${bioText ? `<p class="profile-bio">${escapeHtml(bioText)}</p>` : ''}
          ${badgesHtml ? `<div class="profile-badges"><span class="profile-badges-label">${escapeHtml(t('profile.badgesTitle'))}</span>${badgesHtml}</div>` : ''}
        </div>
      </article>
      <div class="stats">${statsHtml}</div>
      ${findMeHtml}`,
  };
}

/** `#/profile`：当前登录账号的主页入口；没有登录态时显示提示页，不展示任何账号资料。 */
export function renderMyProfile(ctx: ViewContext): ViewResult {
  if (ctx.currentAccount) {
    const account =
      ctx.content.accounts.find((item) => item.handle === ctx.currentAccount?.handle) ??
      ctx.currentAccount;
    return renderAccountProfile(account, ctx);
  }
  const { t } = ctx;
  return {
    title: t('profile.title'),
    html: `<h1 class="page-title">${escapeHtml(t('profile.title'))}</h1>
      <div class="private-card card">
        <span class="private-icon">${icon('card')}</span>
        <h2 class="private-title">${escapeHtml(t('profile.guestTitle'))}</h2>
        <p class="private-hint">${escapeHtml(t('profile.guestHint'))}</p>
      </div>`,
  };
}
