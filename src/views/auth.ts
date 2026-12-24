import { escapeHtml } from '../lib/html';
import type { ViewContext, ViewResult } from './context';

export function renderLogin({ t }: ViewContext): ViewResult {
  return {
    title: t('auth.loginTitle'),
    html: `<h1 class="page-title">${escapeHtml(t('auth.loginTitle'))}</h1>
      <form class="form-card card" data-form="login">
        <div class="field">
          <label for="login-identifier">${escapeHtml(t('auth.loginIdentifier'))}</label>
          <input id="login-identifier" name="identifier" type="text" autocomplete="username" required />
          <p class="field-hint">${escapeHtml(t('auth.loginIdentifierHint'))}</p>
        </div>
        <div class="field">
          <label for="login-password">${escapeHtml(t('auth.password'))}</label>
          <input id="login-password" name="password" type="password" autocomplete="current-password" minlength="8" required />
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('auth.loginSubmit'))}</button>
          <a class="text-link" href="#/register">${escapeHtml(t('auth.toRegister'))}</a>
        </div>
      </form>`,
  };
}

export function renderRegister({ t }: ViewContext): ViewResult {
  return {
    title: t('auth.registerTitle'),
    html: `<h1 class="page-title">${escapeHtml(t('auth.registerTitle'))}</h1>
      <form class="form-card card" data-form="register">
        <div class="field">
          <label for="register-invite">${escapeHtml(t('auth.inviteCode'))}</label>
          <input id="register-invite" name="inviteCode" type="text" autocomplete="off" placeholder="JL-XXXX-XXXX" required />
          <p class="field-hint">${escapeHtml(t('auth.inviteCodeHint'))}</p>
        </div>
        <div class="field">
          <label for="register-handle">${escapeHtml(t('auth.handle'))}</label>
          <input id="register-handle" name="handle" type="text" autocomplete="username" pattern="[a-z0-9_\\-]{3,20}" maxlength="20" required />
          <p class="field-hint">${escapeHtml(t('auth.handleHint'))}</p>
        </div>
        <div class="field">
          <label for="register-name">${escapeHtml(t('auth.name'))}</label>
          <input id="register-name" name="name" type="text" autocomplete="nickname" maxlength="40" required />
        </div>
        <div class="field">
          <label for="register-password">${escapeHtml(t('auth.password'))}</label>
          <input id="register-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
          <p class="field-hint">${escapeHtml(t('auth.passwordHint'))}</p>
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('auth.registerSubmit'))}</button>
          <a class="text-link" href="#/login">${escapeHtml(t('auth.toLogin'))}</a>
        </div>
      </form>`,
  };
}
