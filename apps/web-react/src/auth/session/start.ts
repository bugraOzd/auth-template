import { session } from './session';

/** Call it once, before the app is drawn. The guards wait for the answer. */
export function startSession(): void {
  syncTabs();
  void session.start();
}

/**
 * All tabs share the cookies. When someone logs in or out in one tab, the others would go on to
 * show the previous user while they act as the new one, so they ask the API again. They do not reload:
 * that would lose the work on pages that need no login.
 */
function syncTabs(): void {
  const channel = new BroadcastChannel('auth-user');
  /** Undefined while it is not known, null for a guest. */
  const currentId = () => {
    const { user } = session.getState();
    return user === undefined ? undefined : (user?.id ?? null);
  };
  /** What this tab has told the others, or heard from them. They need no echo of it. */
  let announced: unknown;
  session.subscribe(() => {
    const userId = currentId();
    if (userId === undefined || userId === announced) return;
    announced = userId;
    channel.postMessage(userId);
  });
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    announced = data;
    if (data !== currentId()) void session.recheck();
  };
}
