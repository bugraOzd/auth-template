import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, defer, from, lastValueFrom, switchMap, throwError } from 'rxjs';
import { Session } from '../session/session';
import { isUnauthorized } from './error-message';
import {
  REPLACES_SESSION,
  SessionRefresher,
  SKIP_REFRESH,
  withSessionLock,
} from './session-refresher';

/**
 * Adds the header that the API requires against CSRF. After a 401 it refreshes the session and
 * sends the request once more. The browser handles the cookies, so no token is seen here.
 */
export const apiInterceptor: HttpInterceptorFn = (original, next) => {
  if (!original.url.startsWith('/api/')) return next(original);

  const refresher = inject(SessionRefresher);
  const session = inject(Session);
  const request = original.clone({ setHeaders: { 'X-Requested-With': 'XMLHttpRequest' } });
  const send = () =>
    request.context.get(REPLACES_SESSION)
      ? defer(() => withSessionLock(() => lastValueFrom(next(request))))
      : next(request);
  if (request.context.get(SKIP_REFRESH)) return send();

  return send().pipe(
    catchError((error: unknown) => {
      if (!isUnauthorized(error)) return throwError(() => error);
      return from(refresher.refresh()).pipe(
        switchMap((refreshed) => {
          if (refreshed) return send();
          session.ended();
          return throwError(() => error);
        }),
      );
    }),
  );
};
