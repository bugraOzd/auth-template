import { Component, computed, inject, input, signal } from '@angular/core';
import { FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { isUnauthorized } from '../api/error-message';
import { apiForm } from '../forms/api-form';
import { emailRules } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { safeReturnUrl } from '../session/guards';
import { injectNotice } from '../session/notice';
import { Session } from '../session/session';
import { SocialLogin } from './social-login';

/** The codes that the API adds to the address after a social login that did not work. */
const SOCIAL_ERRORS: Record<string, string | undefined> = {
  oauth_cancelled: 'The login was cancelled.',
  oauth_email_not_verified:
    'The provider has not verified your email address. Verify it there first, or log in with a password.',
};

@Component({
  selector: 'app-login',
  imports: [FormRoot, RouterLink, SocialLogin, SubmitButton, TextField],
  template: `
    <h1>Log in</h1>
    @if (notice) {
      <p class="notice" role="status">{{ notice }}</p>
    }
    @if (socialError()) {
      <p class="error" role="alert">{{ socialError() }}</p>
    }
    <form [formRoot]="form">
      <app-text-field label="Email" type="email" autocomplete="username" [field]="form.email" />
      <app-text-field
        label="Password"
        type="password"
        autocomplete="current-password"
        [field]="form.password"
      />
      <app-submit-button>Log in</app-submit-button>
    </form>
    @if (refused()) {
      <p class="hint">
        If you have not verified your email address yet, use the link in the latest mail from us.
      </p>
    }
    <app-social-login />
    <p><a routerLink="/forgot-password">Forgot your password?</a></p>
    <p>No account yet? <a routerLink="/register">Create one</a></p>
  `,
})
export class Login {
  /** Both come from the address. */
  readonly returnUrl = input<string>();
  readonly error = input<string>();

  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly notice = injectNotice();
  protected readonly refused = signal(false);
  protected readonly socialError = computed(() => {
    const code = this.error();
    return code && (SOCIAL_ERRORS[code] ?? 'The login did not work. Try again.');
  });

  protected readonly form = apiForm(
    signal({ email: '', password: '' }),
    (path) => {
      emailRules(path.email);
      required(path.password, { message: 'Enter your password.' });
    },
    (value) => this.login(value),
  );

  private async login(value: { email: string; password: string }): Promise<void> {
    this.refused.set(false);
    try {
      await this.session.login(value);
    } catch (error) {
      this.refused.set(isUnauthorized(error));
      throw error;
    }
    await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
  }
}
