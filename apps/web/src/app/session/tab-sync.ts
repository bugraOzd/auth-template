import { Location } from '@angular/common';
import { effect, inject } from '@angular/core';
import { type ActivatedRouteSnapshot, Router } from '@angular/router';
import { Session } from './session';

/**
 * All tabs share the cookies. When someone logs in or out in one tab, the others would go on to
 * show the previous user while they act as the new one, so they ask the API again. They do not
 * reload: that would lose the work on pages that need no login.
 */
export function syncTabs(): void {
  const session = inject(Session);
  const router = inject(Router);
  const location = inject(Location);
  const channel = new BroadcastChannel('auth-user');
  /** What this tab has told the others, or heard from them. They need no echo of it. */
  let announced: unknown;
  effect(() => {
    const userId = session.userId();
    if (userId === undefined || userId === announced) return;
    announced = userId;
    channel.postMessage(userId);
  });
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    announced = data;
    if (data === session.userId()) return;
    void session.recheck();
    void reopenGuardedPage(router, location);
  };
}

/**
 * The router asks the guards only when a page opens. So this closes the page, with everything that
 * it shows of the previous user, and opens its address again. The guards wait for the API.
 */
async function reopenGuardedPage(router: Router, location: Location): Promise<void> {
  // Pages that guards have put in place of another one. Only the browser has the address of that.
  const isStandIn = ['/forbidden', '/checking'].includes(router.url);
  if (!isStandIn && !isGuarded(router.routerState.snapshot.root)) return;
  const url = location.path(true);
  await router.navigateByUrl('/checking', { skipLocationChange: true });
  await router.navigateByUrl(url, { replaceUrl: true });
}

function isGuarded(route: ActivatedRouteSnapshot): boolean {
  return Boolean(route.routeConfig?.canActivate) || route.children.some(isGuarded);
}
