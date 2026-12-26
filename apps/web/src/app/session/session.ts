import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { isUnauthorized } from '../api/error-message';
import type { Me, Permission } from '../api/models';
import { SKIP_REFRESH } from '../api/session-refresher';
import { withNotice } from './notice';

/** Who is logged in, as far as the web app knows. The API decides again on every request. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** Undefined until the API has answered for the first time. */
  private readonly state = signal<Me | null | undefined>(undefined);
  readonly user = computed(() => this.state() ?? null);
  readonly userId = computed(() => {
    const user = this.state();
    return user === undefined ? undefined : (user?.id ?? null);
  });
  /** True when the first question to the API failed, so nothing is known about the user. */
  readonly unavailable = signal(false);

  can(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  /** For the start of the app. Never rejects, because the app must start in any case. */
  async start(): Promise<void> {
    try {
      await this.load();
    } catch {
      this.unavailable.set(true);
    }
  }

  /** Asks the API who is logged in. */
  async load(): Promise<void> {
    try {
      this.state.set(await firstValueFrom(this.http.get<Me>('/api/auth/me')));
    } catch (error) {
      if (!isUnauthorized(error)) throw error;
      this.state.set(null);
    }
  }

  /** Like `load`, but expects that the session may be gone. */
  async recheck(): Promise<void> {
    this.state.set(null);
    await this.load();
  }

  async login(credentials: { email: string; password: string }): Promise<void> {
    const context = new HttpContext().set(SKIP_REFRESH, true);
    await firstValueFrom(this.http.post('/api/auth/login', credentials, { context }));
    await this.load();
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', null));
    this.state.set(null);
    await this.router.navigateByUrl('/login');
  }

  /** The API refused to refresh the session. */
  ended(): void {
    if (!this.user()) return;
    this.state.set(null);
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url },
      ...withNotice('sessionEnded'),
    });
  }
}
