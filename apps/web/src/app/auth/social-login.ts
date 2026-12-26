import { Component } from '@angular/core';
import { injectProviders, providerLabel } from './providers';

/** One link for each provider. A normal link, because the API answers with a redirect. */
@Component({
  selector: 'app-social-login',
  template: `
    @if (providers().length > 0) {
      <p class="divider">or</p>
      <ul class="plain">
        @for (provider of providers(); track provider) {
          <li>
            <a class="button secondary" [href]="'/api/auth/' + provider">
              Continue with {{ label(provider) }}
            </a>
          </li>
        }
      </ul>
    }
  `,
})
export class SocialLogin {
  protected readonly providers = injectProviders();
  protected readonly label = providerLabel;
}
