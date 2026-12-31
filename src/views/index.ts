import type { Route } from '../app/router';
import { escapeHtml } from '../lib/html';
import type { ViewContext, ViewResult } from './context';
import { renderAdmin } from './admin';
import { renderLogin, renderRegister } from './auth';
import {
  renderDiscussions,
  renderDiscussionDetail,
  renderDiscussionNew,
} from './discussions';
import { renderAnnouncementsBoard, renderAnnouncementDetail } from './announcements';
import { renderHome } from './home';
import { renderHunts } from './hunts';
import { renderAccountProfile, renderMyProfile } from './profile';
import { renderPoints } from './points';
import { renderSettings } from './settings';
import { renderShop } from './shop';
import { renderThemePreview, renderThemeSubmissions } from './themes';
import { renderTickets, renderTicketDetail, renderTicketNew } from './tickets';
import { renderWorks, renderWorkDetail, renderWorkNew, renderWorkPlay } from './works';
import { renderMyWorks, renderWorkEdit } from './my-works';
import { renderDocsIndex, renderThemeAuthoringDoc, renderWorksBridgeDoc } from './docs';
import { renderNewyear } from './newyear';

export type { ViewContext, ViewResult } from './context';

export function renderNotFound({ t }: ViewContext): ViewResult {
  return {
    title: t('notFound.title'),
    html: `<div class="not-found">
      <h1 class="page-title">${escapeHtml(t('notFound.title'))}</h1>
      <p class="not-found-hint">${escapeHtml(t('notFound.hint'))}</p>
      <a class="primary-link" href="#/home">${escapeHtml(t('notFound.home'))}</a>
    </div>`,
  };
}

/** 路由 → 视图的唯一映射点；以后加页面只需在这里加一个 case。 */
export function resolveView(route: Route, ctx: ViewContext): ViewResult {
  switch (route.name) {
    case 'home':
      return renderHome(ctx);
    case 'announcements':
      return renderAnnouncementsBoard(ctx);
    case 'hunts':
      return renderHunts(ctx);
    case 'announcement': {
      const announcement = ctx.content.announcements.find((item) => item.id === route.id);
      return announcement ? renderAnnouncementDetail(announcement, ctx) : renderNotFound(ctx);
    }
    case 'works':
      return renderWorks(ctx);
    case 'work': {
      const work = ctx.content.works.find((item) => item.id === route.id);
      return work ? renderWorkDetail(work, ctx) : renderNotFound(ctx);
    }
    case 'workPlay': {
      const work = ctx.content.works.find((item) => item.id === route.id);
      return work ? renderWorkPlay(work, ctx) : renderNotFound(ctx);
    }
    case 'myWorks':
      return renderMyWorks(ctx);
    case 'workEdit': {
      const work =
        ctx.myWorks?.find((item) => item.id === route.id) ??
        ctx.content.works.find((item) => item.id === route.id);
      return work ? renderWorkEdit(work, ctx) : renderNotFound(ctx);
    }
    case 'discussions':
      return renderDiscussions(ctx);
    case 'discussion': {
      const discussion = ctx.content.discussions.find((item) => item.id === route.id);
      return discussion ? renderDiscussionDetail(discussion, ctx) : renderNotFound(ctx);
    }
    case 'tickets':
      return renderTickets(ctx);
    case 'ticket':
      return renderTicketDetail(ctx, route.id);
    case 'ticketNew':
      return renderTicketNew(ctx);
    case 'profile':
      return renderMyProfile(ctx);
    case 'points':
      return renderPoints(ctx);
    case 'account': {
      const account = ctx.content.accounts.find((item) => item.handle === route.handle);
      return account ? renderAccountProfile(account, ctx) : renderNotFound(ctx);
    }
    case 'login':
      return renderLogin(ctx);
    case 'register':
      return renderRegister(ctx);
    case 'workNew':
      return renderWorkNew(ctx);
    case 'discussionNew':
      return renderDiscussionNew(ctx);
    case 'settings':
      return renderSettings(ctx);
    case 'shop':
      return renderShop(ctx);
    case 'themes':
      return renderThemeSubmissions(ctx);
    case 'themePreview':
      return renderThemePreview(ctx);
    case 'docsWorksBridge':
      return renderWorksBridgeDoc(ctx);
    case 'docsIndex':
      return renderDocsIndex(ctx);
    case 'docsThemeAuthoring':
      return renderThemeAuthoringDoc(ctx);
    case 'admin':
      return renderAdmin(ctx);
    case 'newyear':
      return renderNewyear(ctx);
    case 'notFound':
      return renderNotFound(ctx);
  }
}
