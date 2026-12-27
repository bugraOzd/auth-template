import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { authGuard, requirePermission } from './guards';
import { Session } from './session';
import { syncTabs } from './tab-sync';

@Component({ template: '<input />' })
class Open {}

@Component({ template: '<h1>Data of {{ name }}</h1>' })
class Mine {
  /** Read once, like a list that was loaded for one user. */
  protected readonly name = inject(Session).user()?.displayName;
}

const ADA = { id: '1', displayName: 'Ada', linkedProviders: [], permissions: ['users:read'] };
const BOB = { ...ADA, id: '2', displayName: 'Bob', permissions: [] };

describe('a login or logout in another tab', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let otherTab: BroadcastChannel;
  let heard: unknown[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'open', component: Open },
          { path: 'mine', component: Mine, canActivate: [authGuard] },
          { path: 'secret', component: Mine, canActivate: [requirePermission('users:read')] },
          ...routes,
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    otherTab.close();
  });

  const page = () => harness.routeNativeElement;
  const heading = () => page()?.querySelector('h1')?.textContent;
  const answer = async (user: typeof ADA | null) => {
    await vi.waitFor(() => {
      const request = http.expectOne('/api/auth/me');
      if (user) request.flush(user);
      else request.flush(null, { status: 401, statusText: 'Unauthorized' });
    });
  };
  const openAs = async (user: typeof ADA | null, url: string) => {
    const loaded = TestBed.inject(Session).load();
    await answer(user);
    await loaded;
    TestBed.runInInjectionContext(syncTabs);
    TestBed.tick();
    await harness.navigateByUrl(url);
    // What this tab says about itself has to arrive before the other tab exists.
    await new Promise((resolve) => setTimeout(resolve, 20));
    otherTab = new BroadcastChannel('auth-user');
    heard = [];
    otherTab.onmessage = ({ data }: MessageEvent<unknown>) => heard.push(data);
  };

  it('keeps the work on a page that needs no login', async () => {
    await openAs(null, '/open');
    const input = page()?.querySelector('input');
    otherTab.postMessage(ADA.id);
    await answer(ADA);
    await vi.waitFor(() => {
      expect(TestBed.inject(Session).user()?.displayName).toBe('Ada');
    });
    await harness.fixture.whenStable();
    expect(input).toBeTruthy();
    expect(page()?.querySelector('input')).toBe(input);
    // An echo would make other tabs forget their user for a moment.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(heard).toEqual([]);
  });

  it('hides the data of the previous user before the API answers', async () => {
    await openAs(ADA, '/mine');
    expect(heading()).toBe('Data of Ada');
    otherTab.postMessage(BOB.id);
    await vi.waitFor(() => {
      expect(heading()).toBeUndefined();
    });
    expect(TestBed.inject(Location).path()).toBe('/mine');
    await answer(BOB);
    await vi.waitFor(() => {
      expect(heading()).toBe('Data of Bob');
    });
  });

  it('asks for a login after a logout', async () => {
    await openAs(ADA, '/mine');
    otherTab.postMessage(null);
    await answer(null);
    await vi.waitFor(() => {
      expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fmine');
    });
  });

  it('checks the permissions of the new user, also for a page that was refused', async () => {
    await openAs(ADA, '/secret');
    otherTab.postMessage(BOB.id);
    await answer(BOB);
    await vi.waitFor(() => {
      expect(heading()).toBe('No access');
    });
    otherTab.postMessage(ADA.id);
    await answer(ADA);
    await vi.waitFor(() => {
      expect(heading()).toBe('Data of Ada');
    });
    expect(TestBed.inject(Location).path()).toBe('/secret');
  });

  it('shows nobody while the API cannot be reached, and opens the page after another try', async () => {
    await openAs(ADA, '/mine');
    const session = TestBed.inject(Session);
    otherTab.postMessage(BOB.id);
    await vi.waitFor(() => {
      http.expectOne('/api/auth/me').error(new ProgressEvent('error'));
    });
    await vi.waitFor(() => {
      expect(session.unavailable()).toBe(true);
    });
    expect(heading()).toBeUndefined();
    void session.start();
    await answer(BOB);
    await vi.waitFor(() => {
      expect(heading()).toBe('Data of Bob');
    });
    expect(session.unavailable()).toBe(false);
  });

  it('counts only the last answer when two changes follow each other', async () => {
    await openAs(ADA, '/open');
    const session = TestBed.inject(Session);
    const both = Promise.all([session.recheck(), session.recheck()]);
    const [first, second] = http.match('/api/auth/me');
    second.flush(BOB);
    first.flush(ADA);
    await both;
    expect(session.user()?.displayName).toBe('Bob');
  });
});
