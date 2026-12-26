import { Component, inject, signal } from '@angular/core';
import { FormRoot } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { apiForm } from '../forms/api-form';
import { newPasswordRules, PASSWORD_HINT } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { withNotice } from '../session/notice';
import { Session } from '../session/session';
import { AuthApi } from './auth-api';
import { injectLinkToken } from './link-token';

@Component({
  selector: 'app-reset-password',
  imports: [FormRoot, RouterLink, SubmitButton, TextField],
  template: `
    <h1>Set a new password</h1>
    @if (token(); as token) {
      <p>This logs you out on all devices.</p>
      <form [formRoot]="form">
        <app-text-field
          label="New password"
          type="password"
          autocomplete="new-password"
          [hint]="passwordHint"
          [field]="form.password"
        />
        <app-submit-button>Set password</app-submit-button>
      </form>
    } @else {
      <p class="error" role="alert">This link is not complete.</p>
    }
    <p><a routerLink="/forgot-password">Ask for a new link</a></p>
  `,
})
export class ResetPassword {
  private readonly api = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly token = injectLinkToken();
  protected readonly passwordHint = PASSWORD_HINT;

  protected readonly form = apiForm(
    signal({ password: '' }),
    (path) => {
      newPasswordRules(path.password);
    },
    async ({ password }) => {
      await this.api.resetPassword(this.token() ?? '', password);
      // The session of this browser has ended too, if it belonged to the same account.
      await this.session.recheck();
      await this.router.navigate(['/login'], withNotice('passwordReset'));
    },
  );
}
