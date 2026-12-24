import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith } from 'rxjs';

const STATUS_TEXT = {
  checking: 'Checking the API…',
  up: 'The API is running.',
  down: 'The API is not reachable.',
};

/** Phase 0 placeholder that shows the web app can reach the API. The auth pages replace it. */
@Component({
  selector: 'app-home',
  template: `
    <h1>AuthTemplate</h1>
    <p role="status">{{ statusText[apiStatus()] }}</p>
  `,
})
export class Home {
  protected readonly statusText = STATUS_TEXT;
  protected readonly apiStatus = toSignal(
    inject(HttpClient)
      .get('/api/health')
      .pipe(
        map(() => 'up' as const),
        catchError(() => of('down' as const)),
        startWith('checking' as const),
      ),
    { requireSync: true },
  );
}
