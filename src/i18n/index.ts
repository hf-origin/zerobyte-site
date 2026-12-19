import type { Lang } from '../shared/types';

const zh = {
  'nav.aria': '主导航',
  'nav.home': '首页',
  'nav.works': '作品',
  'nav.discussions': '讨论',
  'nav.profile': '主页',
  'nav.settings': '设置',
  'home.taglineLine1': '于零寂处蓄势，',
  'home.taglineLine2': '于无声处惊澜',
  'works.title': '作品',
  'works.back': '返回作品',
  'works.emptyTitle': '还没有发布作品',
  'works.emptyHint': '发布作品后，它们会出现在这里。',
  'discussions.title': '讨论',
  'discussions.back': '返回讨论',
  'discussions.votes': '票',
  'discussions.replies': '{n} 回复',
  'discussions.emptyTitle': '还没有讨论',
  'discussions.emptyHint': '发起讨论后，内容会出现在这里。',
  'profile.title': '主页',
  'profile.stats.works': '作品',
  'profile.stats.questions': '提问',
  'profile.stats.likes': '获赞',
  'profile.findMe': '找到我',
  'profile.privateTitle': '资料已设为私密',
  'profile.privateHint': '在「设置 → 隐私」中改为公开后，这里会重新显示资料。',
  'profile.guestTitle': '尚未登录',
  'profile.guestHint': '登录后，这里会显示当前账号的主页。',
  'settings.title': '设置',
  'settings.appearance': '外观',
  'settings.appearance.light': '浅色',
  'settings.appearance.dark': '深色',
  'settings.language': '语言',
  'settings.language.zh': '中文',
  'settings.language.en': 'English',
  'settings.notifications': '通知',
  'settings.notifications.on': '开启',
  'settings.notifications.off': '关闭',
  'settings.privacy': '隐私',
  'settings.privacy.public': '公开',
  'settings.privacy.private': '私密',
  'toast.updated': '设置已保存',
  'notFound.title': '页面不存在',
  'notFound.hint': '这个地址没有对应的页面。',
  'notFound.home': '回到首页',
  'error.load': '内容加载失败，请刷新后重试。',
} as const;

export type MessageKey = keyof typeof zh;

const en: Record<MessageKey, string> = {
  'nav.aria': 'Main navigation',
  'nav.home': 'Home',
  'nav.works': 'Works',
  'nav.discussions': 'Discussions',
  'nav.profile': 'Profile',
  'nav.settings': 'Settings',
  'home.taglineLine1': 'Gather strength in stillness,',
  'home.taglineLine2': 'make waves in silence',
  'works.title': 'Works',
  'works.back': 'Back to works',
  'works.emptyTitle': 'No works published yet',
  'works.emptyHint': 'Published works will appear here.',
  'discussions.title': 'Discussions',
  'discussions.back': 'Back to discussions',
  'discussions.votes': 'votes',
  'discussions.replies': '{n} replies',
  'discussions.emptyTitle': 'No discussions yet',
  'discussions.emptyHint': 'Discussions will appear here once they start.',
  'profile.title': 'Profile',
  'profile.stats.works': 'Works',
  'profile.stats.questions': 'Questions',
  'profile.stats.likes': 'Likes',
  'profile.findMe': 'Find me',
  'profile.privateTitle': 'Profile is private',
  'profile.privateHint': 'Set Privacy to Public in Settings to show your profile again.',
  'profile.guestTitle': 'Not signed in',
  'profile.guestHint': 'Sign in to see your own profile here.',
  'settings.title': 'Settings',
  'settings.appearance': 'Appearance',
  'settings.appearance.light': 'Light',
  'settings.appearance.dark': 'Dark',
  'settings.language': 'Language',
  'settings.language.zh': '中文',
  'settings.language.en': 'English',
  'settings.notifications': 'Notifications',
  'settings.notifications.on': 'On',
  'settings.notifications.off': 'Off',
  'settings.privacy': 'Privacy',
  'settings.privacy.public': 'Public',
  'settings.privacy.private': 'Private',
  'toast.updated': 'Settings saved',
  'notFound.title': 'Page not found',
  'notFound.hint': 'There is no page at this address.',
  'notFound.home': 'Back to home',
  'error.load': 'Failed to load content. Refresh and try again.',
};

export const messages: Record<Lang, Record<MessageKey, string>> = { zh, en };

export type TranslateParams = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: TranslateParams) => string;

export function translate(lang: Lang, key: MessageKey, params?: TranslateParams): string {
  const template = messages[lang][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function createTranslator(lang: Lang): Translate {
  return (key, params) => translate(lang, key, params);
}
