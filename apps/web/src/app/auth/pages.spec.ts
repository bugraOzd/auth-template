import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { Session } from '../session/session';

describe('account pages', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const loaded = TestBed.inject(Session).load();
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    await loaded;
    harness = await RouterTestingHarness.create();
  });

  const page = () => {
    if (!harness.routeNativeElement) throw new Error('No page is open');
    return harness.routeNativeElement;
  };
  const open = async (url: string, providers: string[] = []) => {
    await harness.navigateByUrl(url);
    TestBed.tick();
    for (const request of http.match('/api/auth/providers')) request.flush({ providers });
    await harness.fixture.whenStable();
  };
  const input = (label: string) => {
    const found = [...page().querySelectorAll('label')].find((l) => l.textContent === label);
    return found?.control as HTMLInputElement;
  };
  const fill = (label: string, value: string) => {
    input(label).value = value;
    input(label).dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    page()
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
  };
  const errorOf = (label: string) => {
    const ids = input(label).getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map((id) => page().querySelector(`#${id}.error`)?.textContent ?? '').join('');
  };

  it('shows only the providers that are turned on', async () => {
    await open('/login', ['some-provider']);
    const links = [...page().querySelectorAll('app-social-login a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/api/auth/some-provider']);
  });

  it('does not show unknown text from the address', async () => {
    await open('/login?error=Call%20this%20number');
    expect(page().textContent).toContain('The login did not work.');
    expect(page().textContent).not.toContain('Call this number');
  });

  it('checks a registration before it is sent and connects the errors to the fields', async () => {
    await open('/register');
    fill('Name', '   ');
    fill('Email', 'ada');
    fill('Password', 'too short');
    await submit();
    expect(errorOf('Name')).toBe('Enter your name.');
    expect(errorOf('Email')).toContain('Enter an email address');
    expect(errorOf('Password')).toBe('Use at least 10 characters.');
    expect(input('Password').getAttribute('aria-invalid')).toBe('true');
    http.expectNone('/api/auth/register');
  });

  it('does not let the browser shorten a password that is too long', async () => {
    await open('/register');
    expect(input('Password').maxLength).toBe(-1);
    fill('Password', 'x'.repeat(129));
    await submit();
    expect(errorOf('Password')).toBe('Use at most 128 characters.');
  });

  it('shows what the API refuses at the field it is about', async () => {
    await open('/register');
    fill('Name', 'Ada');
    fill('Email', 'ada@example.com');
    fill('Password', 'password1234');
    await submit();
    const message = ['password: This password is too common'];
    http
      .expectOne('/api/auth/register')
      .flush({ message }, { status: 400, statusText: 'Bad Request' });
    await vi.waitFor(() => {
      expect(errorOf('Password')).toBe('This password is too common');
    });
    expect(errorOf('Email')).toBe('');
  });

  it('explains a rate limit', async () => {
    await open('/forgot-password');
    fill('Email', 'ada@example.com');
    await submit();
    http
      .expectOne('/api/auth/forgot-password')
      .flush(null, { status: 429, statusText: 'Too Many Requests' });
    await vi.waitFor(() => {
      expect(page().querySelector('[role=alert]')?.textContent).toContain('Wait a minute');
    });
  });

  it('verifies only after a click and removes the token from the address', async () => {
    await open('/verify-email#token=abc');
    expect(TestBed.inject(Location).path(true)).toBe('/verify-email');
    http.expectNone('/api/auth/verify-email');
    page().querySelector('button')?.click();
    const request = http.expectOne('/api/auth/verify-email');
    expect(request.request.body).toEqual({ token: 'abc' });
    request.flush(null);
    await vi.waitFor(() => {
      expect(TestBed.inject(Router).url).toBe('/login');
    });
  });

  it.each(['/verify-email', '/reset-password'])('explains %s without a token', async (url) => {
    await open(url);
    expect(page().querySelector('[role=alert]')?.textContent).toBe('This link is not complete.');
  });
});
