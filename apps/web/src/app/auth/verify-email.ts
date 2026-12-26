import { Component, inject, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../api/error-message';
import { withNotice } from '../session/notice';
import { Session } from '../session/session';
import { AuthApi } from './auth-api';
import { injectLinkToken } from './link-token';
import { ResendVerification } from './resend-verification';

/**
 * Asks for a click instead of verifying at once. Some mail scanners open every link, and would
 * otherwise verify an address whose owner has not agreed to it.
 */
@Component({
  selector: 'app-verify-email',
  imports: [ResendVerification, RouterLink],
  template: `
    <h1>Verify your email address</h1>
    @if (token() && !error()) {
      <p>Continue only if you created this account yourself.</p>
      <button type="button" [attr.aria-disabled]="busy() ? true : null" (click)="verify()">
        Verify email address
      </button>
    } @else {
      <p class="error" role="alert">{{ error() || 'This link is not complete.' }}</p>
      <p>Links work once and for 24 hours. You can ask for a new one.</p>
      <app-resend-verification />
      <p><a routerLink="/login">Back to login</a></p>
    }
  `,
})
export class VerifyEmail {
  private readonly api = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly token = injectLinkToken();
  protected readonly busy = signal(false);
  /** Empty again when another link is opened. */
  protected readonly error = linkedSignal({ source: this.token, computation: () => '' });

  protected async verify(): Promise<void> {
    const token = this.token();
    if (!token || this.busy()) return;
    this.busy.set(true);
    try {
      await this.api.verifyEmail(token);
    } catch (error) {
      this.error.set(errorMessage(error));
      return;
    } finally {
      this.busy.set(false);
    }
    if (this.session.user()) {
      await this.session.load();
      await this.router.navigateByUrl('/');
    } else {
      await this.router.navigate(['/login'], withNotice('emailVerified'));
    }
  }
}
