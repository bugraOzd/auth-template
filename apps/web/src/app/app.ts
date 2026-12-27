import { Component, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { errorMessage } from './api/error-message';
import { HasPermission } from './session/has-permission';
import { Session } from './session/session';
import { APP_NAME } from './ui/app-name';
import { ColorSchemeSetting } from './ui/color-scheme-setting';

@Component({
  selector: 'app-root',
  imports: [HasPermission, ColorSchemeSetting, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    @if (session.unavailable()) {
      <main>
        <h1>{{ appName }}</h1>
        <p class="error" role="alert">The server cannot be reached.</p>
        <button type="button" [attr.aria-disabled]="trying() ? true : null" (click)="tryAgain()">
          {{ trying() ? 'Trying…' : 'Try again' }}
        </button>
      </main>
    } @else {
      <a class="skip" href="#main" (click)="skipToContent($event)">Skip to content</a>
      <header>
        <a routerLink="/" class="brand">
          <img src="theme/logo.svg" alt="" />
          {{ appName }}
        </a>
        @if (session.user()) {
          <nav aria-label="Main">
            <a routerLink="/profile" routerLinkActive ariaCurrentWhenActive="page">Profile</a>
            <a
              *appHasPermission="'users:read'"
              routerLink="/admin/users"
              routerLinkActive
              ariaCurrentWhenActive="page"
              >Users</a
            >
            <a
              *appHasPermission="'roles:manage'"
              routerLink="/admin/roles"
              routerLinkActive
              ariaCurrentWhenActive="page"
              >Roles</a
            >
            <a
              *appHasPermission="'audit:read'"
              routerLink="/admin/audit"
              routerLinkActive
              ariaCurrentWhenActive="page"
              >Audit log</a
            >
            <button type="button" class="secondary" (click)="logout()">Log out</button>
          </nav>
        }
      </header>
      <div role="alert">
        @if (logoutError()) {
          <p class="error banner">You are still logged in. {{ logoutError() }}</p>
        }
      </div>
      <main #main id="main" tabindex="-1"><router-outlet /></main>
      <footer><app-color-scheme-setting /></footer>
    }
  `,
})
export class App {
  protected readonly appName = APP_NAME;
  protected readonly session = inject(Session);
  protected readonly logoutError = signal('');
  protected readonly trying = signal(false);
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');

  constructor() {
    // Without this, keyboard and screen reader users stay at the link they followed. A change
    // behind the "?", such as another page of a list, keeps the focus.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        map(({ urlAfterRedirects }) => urlAfterRedirects.split(/[?#]/)[0]),
        pairwise(),
        filter(([before, after]) => before !== after),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.main()?.nativeElement.focus();
      });
  }

  protected skipToContent(event: Event): void {
    // The link alone would change the address.
    event.preventDefault();
    this.main()?.nativeElement.focus();
  }

  protected async logout(): Promise<void> {
    this.logoutError.set('');
    try {
      await this.session.logout();
    } catch (error) {
      this.logoutError.set(errorMessage(error));
    }
  }

  /** The guard of the page has waited, so the page opens as soon as the API answers. */
  protected async tryAgain(): Promise<void> {
    if (this.trying()) return;
    this.trying.set(true);
    await this.session.start();
    this.trying.set(false);
  }
}
