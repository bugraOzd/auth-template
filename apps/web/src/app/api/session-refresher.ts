import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import { isUnauthorized } from './error-message';

/** For requests whose 401 does not mean that the access token has expired. */
export const SKIP_REFRESH = new HttpContextToken(() => false);

/** For requests besides the refresh itself whose answer replaces the refresh token. */
export const REPLACES_SESSION = new HttpContextToken(() => false);

/**
 * Runs one task at a time across all tabs. The API takes a refresh token that arrives twice for a
 * stolen one and ends the session, so two tabs must never send the same one.
 */
export function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  // Browsers offer locks only on https and localhost. Without them, tabs are not coordinated.
  if (!('locks' in navigator)) return task();
  return navigator.locks.request('auth-session', task);
}

@Injectable({ providedIn: 'root' })
export class SessionRefresher {
  private readonly http = inject(HttpClient);
  private running: Promise<boolean> | null = null;

  /**
   * Makes sure that the access token is valid. Resolves to false when the session has ended, and
   * rejects when that is unknown, for example because the server cannot be reached.
   */
  refresh(): Promise<boolean> {
    this.running ??= withSessionLock(() => this.run()).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<boolean> {
    const context = new HttpContext().set(SKIP_REFRESH, true);
    // Another tab may have refreshed while this one waited. The cookies cannot be read to find out.
    if (await isAccepted(this.http.get('/api/auth/me', { context }))) return true;
    return isAccepted(this.http.post('/api/auth/refresh', null, { context }));
  }
}

async function isAccepted(request: Observable<unknown>): Promise<boolean> {
  try {
    await firstValueFrom(request);
    return true;
  } catch (error) {
    if (isUnauthorized(error)) return false;
    throw error;
  }
}
