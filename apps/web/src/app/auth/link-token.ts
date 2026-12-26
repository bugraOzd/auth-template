import { Location } from '@angular/common';
import { inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/**
 * The token of a mail link, which comes after `#token=`. It is removed from the address bar, so
 * that it does not stay in the history or in a copied address. Null when the link has none.
 */
export function injectLinkToken(): Signal<string | null> {
  const location = inject(Location);
  const token = signal<string | null>(null);
  // Not only once: a second link that is opened in the same tab changes nothing but this part.
  inject(ActivatedRoute)
    .fragment.pipe(takeUntilDestroyed())
    .subscribe((fragment) => {
      const found = new URLSearchParams(fragment ?? '').get('token');
      if (!found) return;
      token.set(found);
      location.replaceState(location.path());
    });
  return token.asReadonly();
}
