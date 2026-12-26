import { Component, inject, signal } from '@angular/core';
import { FormRoot, required } from '@angular/forms/signals';
import { AuthApi } from '../auth/auth-api';
import { apiForm } from '../forms/api-form';
import { newPasswordRules, PASSWORD_HINT } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';

const EMPTY = { currentPassword: '', newPassword: '' };

@Component({
  selector: 'app-change-password',
  imports: [FormRoot, SubmitButton, TextField],
  template: `
    <form [formRoot]="form">
      <app-text-field
        label="Current password"
        type="password"
        autocomplete="current-password"
        [field]="form.currentPassword"
      />
      <app-text-field
        label="New password"
        type="password"
        autocomplete="new-password"
        [hint]="passwordHint"
        [field]="form.newPassword"
      />
      <app-submit-button>Change password</app-submit-button>
    </form>
    <p role="status">
      @if (changed()) {
        Your password was changed, and your other sessions were logged out.
      }
    </p>
  `,
})
export class ChangePassword {
  private readonly api = inject(AuthApi);
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly changed = signal(false);

  protected readonly form = apiForm(
    signal(EMPTY),
    (path) => {
      required(path.currentPassword, { message: 'Enter your current password.' });
      newPasswordRules(path.newPassword);
    },
    async (value) => {
      this.changed.set(false);
      await this.api.changePassword(value);
      this.changed.set(true);
      this.form().reset(EMPTY);
    },
  );
}
