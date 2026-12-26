import { Component, inject, signal } from '@angular/core';
import { FormRoot } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { apiForm } from '../forms/api-form';
import { emailRules } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { AuthApi } from './auth-api';

@Component({
  selector: 'app-forgot-password',
  imports: [FormRoot, RouterLink, SubmitButton, TextField],
  template: `
    <h1>Forgot your password?</h1>
    <p>Enter your email address and we send you a link to set a new one.</p>
    <form [formRoot]="form">
      <app-text-field label="Email" type="email" autocomplete="username" [field]="form.email" />
      <app-submit-button>Send link</app-submit-button>
    </form>
    <p role="status">
      @if (sent()) {
        If this address has an account, a mail is on its way. The link works for 30 minutes. You can
        ask for another one after a minute.
      }
    </p>
    <p><a routerLink="/login">Back to login</a></p>
  `,
})
export class ForgotPassword {
  private readonly api = inject(AuthApi);
  protected readonly sent = signal(false);
  protected readonly form = apiForm(
    signal({ email: '' }),
    (path) => {
      emailRules(path.email);
    },
    async ({ email }) => {
      this.sent.set(false);
      await this.api.forgotPassword(email);
      this.sent.set(true);
    },
  );
}
