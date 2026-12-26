import { inject } from '@angular/core';
import { type CanActivateFn, RedirectCommand, Router } from '@angular/router';
import type { Permission } from '../api/models';
import { Session } from './session';

/*
 * These guards only decide which page to show. The API checks every request on its own.
 */

/** For pages that need a login. Comes back to the page afterwards. */
export const authGuard: CanActivateFn = (_route, { url }) => {
  if (inject(Session).user()) return true;
  const queryParams = url === '/' ? {} : { returnUrl: url };
  return inject(Router).createUrlTree(['/login'], { queryParams });
};

/** For pages that make no sense while logged in. */
export const guestGuard: CanActivateFn = () =>
  !inject(Session).user() || inject(Router).createUrlTree(['/']);

export const requirePermission =
  (permission: Permission): CanActivateFn =>
  (route, state) => {
    const session = inject(Session);
    if (!session.user()) return authGuard(route, state);
    if (session.can(permission)) return true;
    // Keeps the address, so that the user sees which page was refused.
    return new RedirectCommand(inject(Router).createUrlTree(['/forbidden']), {
      skipLocationChange: true,
    });
  };

/** Only a path inside this app. Anything else in the URL could lead to another site. */
export function safeReturnUrl(url: string | undefined): string {
  return url && /^\/(?![/\\])/.test(url) ? url : '/';
}
