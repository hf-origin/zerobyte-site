export type NavKey =
  | 'home'
  | 'announcements'
  | 'hunts'
  | 'works'
  | 'discussions'
  | 'tickets'
  | 'shop'
  | 'profile'
  | 'settings'
  | 'admin';

export type Route =
  | { name: 'home' }
  | { name: 'announcements' }
  | { name: 'hunts' }
  | { name: 'works' }
  | { name: 'work'; id: string }
  | { name: 'workPlay'; id: string }
  | { name: 'myWorks' }
  | { name: 'workEdit'; id: string }
  | { name: 'announcement'; id: string }
  | { name: 'discussions' }
  | { name: 'discussion'; id: string }
  | { name: 'tickets' }
  | { name: 'ticket'; id: string }
  | { name: 'ticketNew' }
  | { name: 'points' }
  | { name: 'profile' }
  | { name: 'account'; handle: string }
  | { name: 'settings' }
  | { name: 'shop' }
  | { name: 'themes' }
  | { name: 'themePreview'; id: string }
  | { name: 'docsWorksBridge' }
  | { name: 'docsIndex' }
  | { name: 'docsThemeAuthoring' }
  | { name: 'admin' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'newyear' }
  | { name: 'workNew' }
  | { name: 'discussionNew' }
  | { name: 'notFound' };

/**
 * 解析 location.hash。路径形如 `#/works/atlas`、`#/discussions/rsc`、`#/u/:handle`。
 * 使用哈希路由是为了让纯静态单文件在 `file://` 下也能正常前进 / 后退。
 */
export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const segments = raw
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  if (segments.length === 0) return { name: 'home' };

  const [head, id, ...rest] = segments;
  const isWorkEdit =
    head === 'works' &&
    Boolean(id) &&
    id !== 'new' &&
    id !== 'mine' &&
    rest.length === 1 &&
    rest[0] === 'edit';
  const isWorkPlay =
    head === 'works' &&
    Boolean(id) &&
    id !== 'new' &&
    id !== 'mine' &&
    rest.length === 1 &&
    rest[0] === 'play';
  const isThemePreview = head === 'themes' && id === 'preview' && rest.length === 1;
  if (rest.length > 0 && !isWorkEdit && !isWorkPlay && !isThemePreview) return { name: 'notFound' };

  switch (head) {
    case 'home':
      return id ? { name: 'notFound' } : { name: 'home' };
    case 'works':
      if (!id) return { name: 'works' };
      if (id === 'mine') return { name: 'myWorks' };
      if (id === 'new') return { name: 'workNew' };
      if (isWorkEdit) return { name: 'workEdit', id };
      if (isWorkPlay) return { name: 'workPlay', id };
      return { name: 'work', id };
    case 'discussions':
      if (!id) return { name: 'discussions' };
      return id === 'new' ? { name: 'discussionNew' } : { name: 'discussion', id };
    case 'announcements':
      return id ? { name: 'announcement', id } : { name: 'announcements' };
    case 'hunts':
      return id ? { name: 'notFound' } : { name: 'hunts' };
    case 'activities':
      return id ? { name: 'notFound' } : { name: 'hunts' };
    case 'profile':
      return id ? { name: 'notFound' } : { name: 'profile' };
    case 'points':
      return id ? { name: 'notFound' } : { name: 'points' };
    case 'u':
      return id ? { name: 'account', handle: id } : { name: 'notFound' };
    case 'settings':
      return id ? { name: 'notFound' } : { name: 'settings' };
    case 'login':
      return id ? { name: 'notFound' } : { name: 'login' };
    case 'register':
      return id ? { name: 'notFound' } : { name: 'register' };
    case 'newyear':
      return id ? { name: 'notFound' } : { name: 'newyear' };
    case 'admin':
      return id ? { name: 'notFound' } : { name: 'admin' };
    case 'shop':
      return id ? { name: 'notFound' } : { name: 'shop' };
    case 'themes':
      if (!id) return { name: 'themes' };
      if (id === 'preview' && rest.length === 1) return { name: 'themePreview', id: rest[0] };
      return { name: 'notFound' };
    case 'docs':
      if (!id) return { name: 'docsIndex' };
      if (id === 'works-bridge') return { name: 'docsWorksBridge' };
      if (id === 'theme-authoring') return { name: 'docsThemeAuthoring' };
      return { name: 'notFound' };
    case 'tickets':
      if (!id) return { name: 'tickets' };
      return id === 'new' ? { name: 'ticketNew' } : { name: 'ticket', id };
    default:
      return { name: 'notFound' };
  }
}

/** 判断是否发生了路由变化（详情页之间切换也算变化）。 */
export function routeKey(route: Route): string {
  switch (route.name) {
    case 'work':
      return `work/${route.id}`;
    case 'workPlay':
      return `work/${route.id}/play`;
    case 'workEdit':
      return `work/${route.id}/edit`;
    case 'announcement':
      return `announcement/${route.id}`;
    case 'announcements':
      return 'announcements';
    case 'hunts':
      return 'hunts';
    case 'discussion':
      return `discussion/${route.id}`;
    case 'ticket':
      return `ticket/${route.id}`;
    case 'themePreview':
      return `theme-preview/${route.id}`;
    case 'docsWorksBridge':
      return 'docs/works-bridge';
    case 'docsIndex':
      return 'docs';
    case 'docsThemeAuthoring':
      return 'docs/theme-authoring';
    case 'account':
      return `account/${route.handle}`;
    default:
      return route.name;
  }
}

export function navKeyOf(route: Route): NavKey | null {
  switch (route.name) {
    case 'home':
      return 'home';
    case 'announcements':
    case 'announcement':
      return 'announcements';
    case 'hunts':
      return 'hunts';
    case 'works':
    case 'work':
    case 'workPlay':
    case 'workNew':
    case 'myWorks':
    case 'workEdit':
      return 'works';
    case 'docsWorksBridge':
      return 'works';
    case 'docsIndex':
    case 'docsThemeAuthoring':
      return 'works';
    case 'discussions':
    case 'discussion':
    case 'discussionNew':
      return 'discussions';
    case 'tickets':
    case 'ticket':
    case 'ticketNew':
      return 'tickets';
    case 'profile':
    case 'points':
    case 'account':
      return 'profile';
    case 'settings':
      return 'settings';
    case 'shop':
    case 'themes':
      return 'shop';
    case 'admin':
      return 'admin';
    default:
      return null;
  }
}

const FOOTER_LABELS: Record<NavKey, string> = {
  home: 'HOME',
  announcements: 'ANNOUNCEMENTS',
  hunts: 'HUNTS',
  works: 'WORKS',
  discussions: 'DISCUSSION',
  tickets: 'TICKETS',
  profile: 'PROFILE',
  settings: 'SETTINGS',
  shop: 'SHOP',
  admin: 'ADMIN',
};

export function footerOf(route: Route): string {
  const nav = navKeyOf(route);
  return nav ? `${FOOTER_LABELS[nav]} / 2026` : '';
}

/** 账号公开主页的哈希地址。 */
export function accountHref(handle: string): string {
  return `#/u/${encodeURIComponent(handle)}`;
}
