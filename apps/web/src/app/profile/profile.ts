import { Component, computed, inject, signal } from '@angular/core';
import { errorMessage } from '../api/error-message';
import { AuthApi } from '../auth/auth-api';
import { injectProviders, providerLabel } from '../auth/providers';
import { Session } from '../session/session';
import { ChangePassword } from './change-password';

@Component({
  selector: 'app-profile',
  imports: [ChangePassword],
  template: `
    <h1>Your profile</h1>
    @if (user(); as user) {
      <dl>
        <dt>Name</dt>
        <dd>{{ user.displayName }}</dd>
        <dt>Email</dt>
        <dd>{{ user.email }}{{ user.emailVerified ? '' : ' (not verified)' }}</dd>
      </dl>

      <h2>Password</h2>
      @if (user.hasPassword) {
        <app-change-password />
      } @else {
        <p>
          Your account has no password. To set one, get a link by mail. Using it logs you out on all
          devices.
        </p>
        <button type="button" (click)="sendPasswordLink(user.email)">Send link</button>
        <p role="status">{{ linkSent() ? 'A mail is on its way.' : '' }}</p>
      }

      @if (providers().length > 0) {
        <h2>Linked accounts</h2>
        <ul class="plain rows">
          @for (provider of providers(); track provider) {
            <li>
              {{ label(provider) }}
              @if (user.linkedProviders.includes(provider)) {
                <button type="button" class="secondary" (click)="unlink(provider)">
                  Unlink {{ label(provider) }}
                </button>
              } @else {
                <span class="hint">Not linked</span>
              }
            </li>
          }
        </ul>
        <p class="hint">
          To link an account, log out and log in with it. It must use the same email address.
        </p>
      }
      <div role="alert">
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    }
  `,
})
export class Profile {
  private readonly api = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly enabledProviders = injectProviders();

  protected readonly user = this.session.user;
  protected readonly label = providerLabel;
  protected readonly linkSent = signal(false);
  protected readonly error = signal('');
  /** Also linked ones that are turned off, so that they can be unlinked. */
  protected readonly providers = computed(() => [
    ...new Set([...this.enabledProviders(), ...(this.user()?.linkedProviders ?? [])]),
  ]);

  protected async sendPasswordLink(email: string): Promise<void> {
    await this.run(async () => {
      await this.api.forgotPassword(email);
      this.linkSent.set(true);
    });
  }

  protected async unlink(provider: string): Promise<void> {
    await this.run(async () => {
      await this.api.unlink(provider);
      await this.session.load();
    });
  }

  private async run(task: () => Promise<void>): Promise<void> {
    this.error.set('');
    try {
      await task();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
