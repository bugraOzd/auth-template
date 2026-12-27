import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, Subject } from 'rxjs';
import { isUnauthorized } from '../api/error-message';
import type { Me, Permission } from '../api/models';
import { SKIP_REFRESH } from '../api/session-refresher';
import { withNotice } from './notice';

/** Who is logged in, as far as the web app knows. The API decides again on every request. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** Undefined while it is not known, for example until the API has answered. */
  private readonly state = signal<Me | null | undefined>(undefined);
  readonly user = computed(() => this.state() ?? null);
  readonly userId = computed(() => {
    const user = this.state();
    return user === undefined ? undefined : (user?.id ?? null);
  });
  /** True when the API could not be asked, so nothing is known about the user. */
  readonly unavailable = signal(false);
  /** Emits when the API has answered. */
  private readonly answered = new Subject<void>();
  /** The last question to the API about the user. */
  private loading: Promise<void> | null = null;

  can(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  /** For the guards, so that they do not take an unknown user for a guest. */
  async whenKnown(): Promise<void> {
    while (this.userId() === undefined) await firstValueFrom(this.answered);
  }

  /** For the start of the app, and to try again. Never rejects: the app must start in any case. */
  async start(): Promise<void> {
    try {
      await this.load();
    } catch {
      this.unavailable.set(true);
    }
  }

  /**
   * Asks the API who is logged in. If it is asked again before it has answered, only the last answer
   * counts, because someone may have logged in or out in between.
   */
  load(): Promise<void> {
    const loading: Promise<void> = this.ask().then(
      (user) => {
        if (this.loading !== loading) return this.loading ?? undefined;
        this.state.set(user);
        this.unavailable.set(false);
        this.answered.next();
        return undefined;
      },
      (error: unknown) => {
        if (this.loading !== loading) return this.loading ?? undefined;
        throw error;
      },
    );
    this.loading = loading;
    return loading;
  }

  /**
   * For when the session may be gone or belong to someone else. Forgets the user until the API has
   * answered. Never rejects.
   */
  async recheck(): Promise<void> {
    this.state.set(undefined);
    this.unavailable.set(false);
    await this.start();
  }

  async login(credentials: { email: string; password: string }): Promise<void> {
    const context = new HttpContext().set(SKIP_REFRESH, true);
    await firstValueFrom(this.http.post('/api/auth/login', credentials, { context }));
    await this.load();
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', null));
    this.loading = null;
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

  private async ask(): Promise<Me | null> {
    try {
      return await firstValueFrom(this.http.get<Me>('/api/auth/me'));
    } catch (error) {
      if (!isUnauthorized(error)) throw error;
      return null;
    }
  }
}
