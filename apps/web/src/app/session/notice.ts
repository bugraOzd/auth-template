import { inject } from '@angular/core';
import { type NavigationExtras, Router } from '@angular/router';

/** Texts that one page can ask the login page to show. */
const NOTICES = {
  sessionEnded: 'Your session has ended. Log in again.',
  passwordReset: 'Your password was changed. Log in with the new one.',
  emailVerified: 'Your email address is verified. You can log in now.',
};
type Notice = keyof typeof NOTICES;

/** Kept out of the URL, so that nobody can send a link that shows a notice. */
export const withNotice = (notice: Notice): Pick<NavigationExtras, 'state'> => ({
  state: { notice },
});

/** The notice of the navigation that opens the current component. Call it while it is created. */
export function injectNotice(): string | null {
  const notice: unknown = inject(Router).currentNavigation()?.extras.state?.['notice'];
  return typeof notice === 'string' && Object.hasOwn(NOTICES, notice)
    ? NOTICES[notice as Notice]
    : null;
}
