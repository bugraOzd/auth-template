import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { Permission } from '../api/models';
import { routes } from '../app.routes';
import { Session } from '../session/session';

const ALL: Permission[] = ['users:read', 'users:write', 'roles:manage', 'audit:read'];

describe.each<{ url: string; permission: Permission; heading: string }>([
  { url: '/admin/users', permission: 'users:read', heading: 'Users' },
  { url: '/admin/roles', permission: 'roles:manage', heading: 'Roles' },
  { url: '/admin/audit', permission: 'audit:read', heading: 'Audit log' },
])('$url', ({ url, permission, heading }) => {
  const openWith = async (permissions: Permission[]) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const loaded = TestBed.inject(Session).load();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/auth/me')
      .flush({ id: '1', displayName: 'Ada', linkedProviders: [], permissions });
    await loaded;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return harness.routeNativeElement?.querySelector('h1')?.textContent;
  };

  it('opens with the permission', async () => {
    expect(await openWith([permission])).toBe(heading);
  });

  it('is refused with all other permissions', async () => {
    expect(await openWith(ALL.filter((other) => other !== permission))).toBe('No access');
  });
});
