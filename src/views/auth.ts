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
          <button class="secondary-button" type="submit" data-quick-login="true">${escapeHtml(t('auth.quickLogin'))}</button>
          <a class="text-link" href="#/register">${escapeHtml(t('auth.toRegister'))}</a>
        </div>
        <p class="field-hint">${escapeHtml(t('auth.quickLoginHint'))}</p>
      </form>`,
  };
}

export function renderRegister({ t }: ViewContext): ViewResult {
  return {
    title: t('auth.registerTitle'),
    html: `<h1 class="page-title">${escapeHtml(t('auth.registerTitle'))}</h1>
      <h2 class="section-title auth-method-title">${escapeHtml(t('auth.emailRegisterTitle'))}</h2>
      <p class="section-hint">${escapeHtml(t('auth.emailRegisterHint'))}</p>
      <form class="form-card card" data-form="register">
        <div class="field">
          <label for="register-email">${escapeHtml(t('auth.email'))}</label>
          <input id="register-email" name="email" type="email" autocomplete="email" required />
        </div>
        <div class="field">
          <label for="register-email-handle">${escapeHtml(t('auth.handle'))}</label>
          <input id="register-email-handle" name="handle" type="text" autocomplete="username" pattern="[a-z0-9_\\-]{3,20}" maxlength="20" required />
          <p class="field-hint">${escapeHtml(t('auth.handleHint'))}</p>
        </div>
        <div class="field">
          <label for="register-email-name">${escapeHtml(t('auth.name'))}</label>
          <input id="register-email-name" name="name" type="text" autocomplete="nickname" maxlength="40" required />
        </div>
        <div class="field">
          <label for="register-email-password">${escapeHtml(t('auth.password'))}</label>
          <input id="register-email-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
          <p class="field-hint">${escapeHtml(t('auth.passwordHint'))}</p>
        </div>
        <p class="form-error" data-form-error role="alert" hidden></p>
        <div class="form-actions">
          <button class="primary-button" type="submit">${escapeHtml(t('auth.registerSubmit'))}</button>
          <a class="text-link" href="#/login">${escapeHtml(t('auth.toLogin'))}</a>
        </div>
      </form>

      <h2 class="section-title auth-method-title">${escapeHtml(t('auth.inviteRegisterTitle'))}</h2>
      <p class="section-hint">${escapeHtml(t('auth.inviteRegisterHint'))}</p>
      <form class="form-card card" data-form="register-invite">
        <div class="field">
          <label for="register-invite">${escapeHtml(t('auth.inviteCode'))}</label>
          <input id="register-invite" name="inviteCode" type="text" autocomplete="off" placeholder="JL-XXXX-XXXX" required />
          <p class="field-hint">${escapeHtml(t('auth.inviteCodeHint'))}</p>
        </div>
        <div class="field">
          <label for="register-invite-handle">${escapeHtml(t('auth.handle'))}</label>
          <input id="register-invite-handle" name="handle" type="text" autocomplete="username" pattern="[a-z0-9_\\-]{3,20}" maxlength="20" required />
          <p class="field-hint">${escapeHtml(t('auth.handleHint'))}</p>
        </div>
        <div class="field">
          <label for="register-invite-name">${escapeHtml(t('auth.name'))}</label>
          <input id="register-invite-name" name="name" type="text" autocomplete="nickname" maxlength="40" required />
        </div>
        <div class="field">
          <label for="register-invite-password">${escapeHtml(t('auth.password'))}</label>
          <input id="register-invite-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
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
