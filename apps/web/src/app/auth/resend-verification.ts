import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormRoot } from '@angular/forms/signals';
import { apiForm } from '../forms/api-form';
import { emailRules } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { AuthApi } from './auth-api';

@Component({
  selector: 'app-resend-verification',
  imports: [FormRoot, SubmitButton, TextField],
  template: `
    <form [formRoot]="form">
      <app-text-field label="Email" type="email" autocomplete="email" [field]="form.email" />
      <app-submit-button>Send a new link</app-submit-button>
    </form>
    <p role="status">
      @if (sent()) {
        If this address has an unverified account, a mail is on its way. You can ask for another one
        after a minute.
      }
    </p>
  `,
})
export class ResendVerification {
  /** Fills in the address, if it is known. */
  readonly email = input('');

  private readonly api = inject(AuthApi);
  protected readonly sent = signal(false);
  protected readonly form = apiForm(
    linkedSignal(() => ({ email: this.email() })),
    (path) => {
      emailRules(path.email);
    },
    async ({ email }) => {
      this.sent.set(false);
      await this.api.resendVerification(email);
      this.sent.set(true);
    },
  );
}
