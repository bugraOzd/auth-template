import { Component, inject, signal } from '@angular/core';
import { FormRoot, maxLength } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { apiForm } from '../forms/api-form';
import { emailRules, newPasswordRules, PASSWORD_HINT, requiredText } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { AuthApi } from './auth-api';
import { ResendVerification } from './resend-verification';
import { SocialLogin } from './social-login';

@Component({
  selector: 'app-register',
  imports: [FormRoot, ResendVerification, RouterLink, SocialLogin, SubmitButton, TextField],
  template: `
    @if (registeredEmail(); as email) {
      <h1>Check your email</h1>
      <!-- The same for a new and a taken address, like the answer of the API. -->
      <p role="status">We sent a mail to {{ email }}. Follow it to finish.</p>
      <h2>No mail?</h2>
      <p>Look in your spam folder, or ask for a new link.</p>
      <app-resend-verification [email]="email" />
      <p><a routerLink="/login">Back to login</a></p>
    } @else {
      <h1>Create an account</h1>
      <form [formRoot]="form">
        <app-text-field label="Name" autocomplete="name" [field]="form.displayName" />
        <app-text-field label="Email" type="email" autocomplete="username" [field]="form.email" />
        <app-text-field
          label="Password"
          type="password"
          autocomplete="new-password"
          [hint]="passwordHint"
          [field]="form.password"
        />
        <app-submit-button>Create account</app-submit-button>
      </form>
      <app-social-login />
      <p>Already have an account? <a routerLink="/login">Log in</a></p>
    }
  `,
})
export class Register {
  private readonly api = inject(AuthApi);
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly registeredEmail = signal<string | null>(null);

  protected readonly form = apiForm(
    signal({ displayName: '', email: '', password: '' }),
    (path) => {
      requiredText(path.displayName, 'Enter your name.');
      maxLength(path.displayName, 100, { message: 'Use at most 100 characters.' });
      emailRules(path.email);
      newPasswordRules(path.password);
    },
    async (value) => {
      await this.api.register(value);
      this.registeredEmail.set(value.email);
    },
  );
}
