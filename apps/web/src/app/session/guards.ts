import { inject } from '@angular/core';
import { type CanActivateFn, RedirectCommand, Router, type UrlTree } from '@angular/router';
import type { Permission } from '../api/models';
import { Session } from './session';

/*
 * These guards only decide which page to show. The API checks every request on its own.
 */

/** For pages that need a login. Comes back to the page afterwards. */
export const authGuard: CanActivateFn = async (_route, { url }) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.whenKnown();
  return session.user() ? true : loginPage(router, url);
};

function loginPage(router: Router, url: string): UrlTree {
  const queryParams = url === '/' ? {} : { returnUrl: url };
  return router.createUrlTree(['/login'], { queryParams });
}

/** For pages that make no sense while logged in. */
export const guestGuard: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  await session.whenKnown();
  return !session.user() || router.createUrlTree(['/']);
};

export const requirePermission =
  (permission: Permission): CanActivateFn =>
  async (_route, { url }) => {
    const session = inject(Session);
    const router = inject(Router);
    await session.whenKnown();
    if (!session.user()) return loginPage(router, url);
    if (session.can(permission)) return true;
    // Keeps the address, so that the user sees which page was refused.
    return new RedirectCommand(router.createUrlTree(['/forbidden']), {
      skipLocationChange: true,
    });
  };

/** Only a path inside this app. Anything else in the URL could lead to another site. */
export function safeReturnUrl(url: string | undefined): string {
  return url && /^\/(?![/\\])/.test(url) ? url : '/';
}
