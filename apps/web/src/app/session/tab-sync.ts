import { effect, inject } from '@angular/core';
import { Session } from './session';

/**
 * All tabs share the cookies. When someone logs in or out in one tab, the others would go on to
 * show the previous user while they act as the new one, so they load again.
 */
export function syncTabs(): void {
  const session = inject(Session);
  const channel = new BroadcastChannel('auth-user');
  effect(() => {
    const userId = session.userId();
    if (userId !== undefined) channel.postMessage(userId);
  });
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    const userId = session.userId();
    if (userId !== undefined && data !== userId) location.reload();
  };
}
