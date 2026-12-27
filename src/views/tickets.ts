import { accountHref } from '../app/router';
import { icon } from '../components/icons';
import type { MessageKey } from '../i18n';
import { escapeHtml } from '../lib/html';
import { canAccessAdmin } from '../shared/roles';
import { TICKET_URGENT_ITEM_KEY, pointShopItemDef } from '../shared/point-shop';
import type {
  TicketCategory,
  TicketReply,
  TicketStatus,
  TicketSummary,
} from '../shared/types';
import type { ViewContext, ViewResult } from './context';
import { renderLoginRequired } from './guards';

const STATUS_KEYS: Record<TicketStatus, MessageKey> = {
  open: 'tickets.status.open',
  processing: 'tickets.status.processing',
  resolved: 'tickets.status.resolved',
  closed: 'tickets.status.closed',
};

const CATEGORY_KEYS: Record<TicketCategory, MessageKey> = {
  issue: 'tickets.category.issue',
  feature: 'tickets.category.feature',
  account: 'tickets.category.account',
  other: 'tickets.category.other',
};

const CATEGORY_OPTIONS: readonly TicketCategory[] = ['issue', 'feature', 'account', 'other'];
const STATUS_OPTIONS: readonly TicketStatus[] = ['open', 'processing', 'resolved', 'closed'];

function formatTime(value: string): string {
  return value.slice(0, 16).replace('T', ' ');
}

function statusBadge(status: TicketStatus, ctx: ViewContext): string {
  return `<span class="status-badge status-${status}">${escapeHtml(ctx.t(STATUS_KEYS[status]))}</span>`;
}

function renderTicketCard(ticket: TicketSummary, ctx: ViewContext): string {
  const { t } = ctx;
  return `<a class="ticket-card card" href="#/tickets/${encodeURIComponent(ticket.id)}">
    <div class="ticket-card-head">
      <span class="ticket-title">${escapeHtml(ticket.title)}</span>
      <span class="ticket-card-badges">
        ${ticket.urgent ? `<span class="ticket-urgent-badge">${escapeHtml(t('tickets.urgentBadge'))}</span>` : ''}
        ${statusBadge(ticket.status, ctx)}
      </span>
    </div>
    <div class="ticket-meta">
      <span class="ticket-category">${escapeHtml(t(CATEGORY_KEYS[ticket.category]))}</span>
      <span>@${escapeHtml(ticket.author)}</span>
      <span>${escapeHtml(t('tickets.repliesCount', { n: ticket.replies }))}</span>
      <span>${escapeHtml(formatTime(ticket.updatedAt))}</span>
    </div>
  </a>`;
}

export function renderTickets(ctx: ViewContext): ViewResult {
  const { currentAccount, tickets, ticketsError, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'tickets.title');
  const isManager = canAccessAdmin(currentAccount.accessRole);
  const head = `<div class="page-head">
    <h1 class="page-title">${escapeHtml(t('tickets.title'))}</h1>
    <a class="primary-link" href="#/tickets/new">${escapeHtml(t('tickets.publish'))}</a>
  </div>`;
  let body: string;
  if (ticketsError) {
    body = `<div class="ticket-status-card card"><p class="field-hint">${escapeHtml(t('tickets.unavailable'))}</p></div>`;
  } else if (tickets === null) {
    body = `<div class="ticket-status-card card"><p class="field-hint">${escapeHtml(t('tickets.loading'))}</p></div>`;
  } else if (tickets.length === 0) {
    body = `<div class="empty-state card">
      <span class="empty-icon">${icon('ticket')}</span>
      <h2 class="empty-title">${escapeHtml(t('tickets.emptyTitle'))}</h2>
      <p class="empty-hint">${escapeHtml(t('tickets.emptyHint'))}</p>
    </div>`;
  } else {
    body = `<p class="section-hint">${escapeHtml(t(isManager ? 'tickets.allHint' : 'tickets.myHint'))}</p>
      <div class="ticket-list">${tickets.map((ticket) => renderTicketCard(ticket, ctx)).join('')}</div>`;
  }
  return { title: t('tickets.title'), html: `${head}${body}` };
}

export function renderTicketNew(ctx: ViewContext): ViewResult {
  const { currentAccount, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'tickets.formTitle');
  const options = CATEGORY_OPTIONS.map(
    (category) =>
      `<option value="${category}">${escapeHtml(t(CATEGORY_KEYS[category]))}</option>`,
  ).join('');
  return {
    title: t('tickets.formTitle'),
    html: `<a class="back-link" href="#/tickets">${icon('back')}<span>${escapeHtml(t('tickets.back'))}</span></a>
      <h1 class="page-title">${escapeHtml(t('tickets.formTitle'))}</h1>
      <form class="form-card card" data-form="ticket">
        <div class="field">
          <label for="ticket-title">${escapeHtml(t('tickets.titleLabel'))}</label>
          <input id="ticket-title" name="title" type="text" maxlength="120" required />
        </div>
        <div class="field">
          <label for="ticket-category">${escapeHtml(t('tickets.categoryLabel'))}</label>
          <select id="ticket-category" name="category">${options}</select>
        </div>
        <div class="field">
          <label for="ticket-body">${escapeHtml(t('tickets.bodyLabel'))}</label>
          <textarea id="ticket-body" name="body" rows="7" maxlength="4000" required></textarea>
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('tickets.submit'))}</button>
          <a class="text-link" href="#/tickets">${escapeHtml(t('tickets.back'))}</a>
        </div>
      </form>`,
  };
}

function renderTicketReply(reply: TicketReply, ctx: ViewContext): string {
  const account = ctx.content.accounts.find((item) => item.handle === reply.author);
  const avatar = account?.avatar || reply.author.slice(0, 1).toUpperCase();
  const name = account?.name || reply.author;
  return `<article class="reply card">
    <div class="reply-author">
      <a class="reply-author-link" href="${accountHref(reply.author)}">
        <span class="reply-avatar" aria-hidden="true">${escapeHtml(avatar)}</span>
        <span>${escapeHtml(name)}</span>
        <span class="reply-handle">@${escapeHtml(reply.author)}</span>
      </a>
      <span class="reply-time">${escapeHtml(formatTime(reply.createdAt))}</span>
    </div>
    <p class="reply-body">${escapeHtml(reply.body)}</p>
  </article>`;
}

export function renderTicketDetail(ctx: ViewContext, id: string): ViewResult {
  const { currentAccount, ticket, ticketError, t } = ctx;
  if (!currentAccount) return renderLoginRequired(ctx, 'tickets.title');
  const back = `<a class="back-link" href="#/tickets">${icon('back')}<span>${escapeHtml(t('tickets.back'))}</span></a>`;
  if (ticketError) {
    return {
      title: t('tickets.title'),
      html: `${back}
        <div class="gate-card card">
          <span class="private-icon">${icon('ticket')}</span>
          <h2 class="private-title">${escapeHtml(t('tickets.notFound'))}</h2>
          <div class="gate-actions"><a class="primary-link" href="#/tickets">${escapeHtml(t('tickets.back'))}</a></div>
        </div>`,
    };
  }
  if (!ticket || ticket.id !== id) {
    return {
      title: t('tickets.title'),
      html: `${back}
        <div class="ticket-status-card card"><p class="field-hint">${escapeHtml(t('tickets.loading'))}</p></div>`,
    };
  }
  const isManager = canAccessAdmin(currentAccount.accessRole);
  const urgentItem = pointShopItemDef(TICKET_URGENT_ITEM_KEY);
  const canUrgent =
    Boolean(urgentItem) &&
    ticket.author === currentAccount.handle &&
    (ticket.status === 'open' || ticket.status === 'processing') &&
    !ticket.urgent;
  const urgentAction =
    canUrgent && urgentItem
      ? `<div class="ticket-urgent-action">
          <button type="button" class="primary-button small" data-ticket-urgent="${escapeHtml(ticket.id)}">${escapeHtml(t('tickets.urgentButton', { points: urgentItem.price }))}</button>
          <p class="field-hint">${escapeHtml(t('tickets.urgentHint'))}</p>
        </div>`
      : '';
  const statusForm = isManager
    ? `<form class="ticket-status-form" data-form="ticket-status" data-ticket-id="${escapeHtml(ticket.id)}">
        <label for="ticket-status">${escapeHtml(t('tickets.statusLabel'))}</label>
        <select id="ticket-status" name="status">${STATUS_OPTIONS.map(
          (status) =>
            `<option value="${status}"${ticket.status === status ? ' selected' : ''}>${escapeHtml(t(STATUS_KEYS[status]))}</option>`,
        ).join('')}</select>
        <button class="primary-button small" type="submit">${escapeHtml(t('tickets.statusUpdate'))}</button>
        <p class="form-error" data-form-error role="alert" hidden></p>
      </form>`
    : '';
  const repliesHtml =
    ticket.repliesList.length > 0
      ? ticket.repliesList.map((reply) => renderTicketReply(reply, ctx)).join('')
      : `<p class="reply-empty">${escapeHtml(t('tickets.noReplies'))}</p>`;
  return {
    title: ticket.title,
    html: `${back}
      <article class="ticket-detail-card card">
        <div class="ticket-detail-meta">
          ${ticket.urgent ? `<span class="ticket-urgent-badge">${escapeHtml(t('tickets.urgentBadge'))}</span>` : ''}
          ${statusBadge(ticket.status, ctx)}
          <span class="ticket-category">${escapeHtml(t(CATEGORY_KEYS[ticket.category]))}</span>
          <span>${escapeHtml(t('tickets.createdAt'))} ${escapeHtml(formatTime(ticket.createdAt))}</span>
          <span>${escapeHtml(t('tickets.updatedAt'))} ${escapeHtml(formatTime(ticket.updatedAt))}</span>
        </div>
        <h1 class="ticket-detail-title">${escapeHtml(ticket.title)}</h1>
        <div class="ticket-detail-meta">
          <span>${escapeHtml(t('tickets.author'))}</span>
          <a class="text-link" href="${accountHref(ticket.author)}">@${escapeHtml(ticket.author)}</a>
        </div>
        <p class="ticket-body">${escapeHtml(ticket.body)}</p>
        ${urgentAction}
        ${statusForm}
      </article>
      <section class="ticket-replies-section" aria-labelledby="ticket-replies-title">
        <h2 class="section-title" id="ticket-replies-title">${escapeHtml(t('tickets.replies'))} (${ticket.replies})</h2>
        <div class="reply-list">${repliesHtml}</div>
        <form class="reply-form card" data-form="ticket-reply" data-ticket-id="${escapeHtml(ticket.id)}">
          <textarea id="ticket-reply-body" name="body" rows="3" maxlength="3000" placeholder="${escapeHtml(t('tickets.replyPlaceholder'))}" aria-label="${escapeHtml(t('tickets.replySubmit'))}" required></textarea>
          <p class="form-error" data-form-error role="alert" hidden></p>
          <div class="form-actions">
            <button class="primary-button" type="submit">${escapeHtml(t('tickets.replySubmit'))}</button>
          </div>
        </form>
      </section>`,
  };
}
