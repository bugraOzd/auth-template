import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { requirePermission, safeReturnUrl } from './guards';
import { HasPermission } from './has-permission';
import { Session } from './session';

@Component({
  imports: [HasPermission],
  template: `<p *appHasPermission="'users:read'">secret</p>`,
})
class Host {}

@Component({ template: '<h1>Protected</h1>' })
class Protected {}

const protectedRoute = {
  path: 'protected',
  canActivate: [requirePermission('users:read')],
  component: Protected,
};

describe('route guards', () => {
  let session: Session;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([protectedRoute, ...routes]),
      ],
    });
    session = TestBed.inject(Session);
  });

  const loadUser = async (permissions: string[] | null) => {
    const loaded = session.load();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/auth/me');
    if (permissions)
      request.flush({ id: '1', displayName: 'Ada', linkedProviders: [], permissions });
    else request.flush(null, { status: 401, statusText: 'Unauthorized' });
    await loaded;
  };
  const open = async (url: string) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const heading = harness.routeNativeElement?.querySelector('h1')?.textContent;
    return { url: TestBed.inject(Router).url, heading };
  };

  it.each(['/profile', '/protected?page=2'])(
    'sends a guest from %s to the login page',
    async (url) => {
      await loadUser(null);
      const returnUrl = encodeURIComponent(url);
      expect((await open(url)).url).toBe(`/login?returnUrl=${returnUrl}`);
    },
  );

  it('refuses a page without the permission', async () => {
    await loadUser(['audit:read']);
    expect((await open('/protected')).heading).toBe('No access');
  });

  it('opens a page with the permission', async () => {
    await loadUser(['users:read']);
    expect((await open('/protected')).heading).toBe('Protected');
  });

  it.each(['/login', '/register'])('sends a logged-in user away from %s', async (url) => {
    await loadUser([]);
    expect((await open(url)).url).toBe('/');
  });

  it('shows elements only while the user has the permission', async () => {
    await loadUser([]);
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const text = () => (fixture.nativeElement as HTMLElement).textContent;
    expect(text()).toBe('');
    await loadUser(['users:read']);
    await fixture.whenStable();
    expect(text()).toBe('secret');
    await loadUser(null);
    await fixture.whenStable();
    expect(text()).toBe('');
  });
});

describe('safeReturnUrl', () => {
  it.each(['/profile', '/profile?page=2'])('accepts %s', (url) => {
    expect(safeReturnUrl(url)).toBe(url);
  });

  it.each([undefined, '', '//evil.example', '/\\evil.example', 'https://evil.example', 'profile'])(
    'replaces %s',
    (url) => {
      expect(safeReturnUrl(url)).toBe('/');
    },
  );
});
