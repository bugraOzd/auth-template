import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Session } from '../session/session';
import { apiInterceptor } from './api.interceptor';

const USER = { id: '1', displayName: 'Ada', permissions: [] };
const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };

describe('apiInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: Session;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    session = TestBed.inject(Session);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const loaded = session.load();
    backend.expectOne('/api/auth/me').flush(USER);
    await loaded;
  });

  afterEach(() => {
    backend.verify();
  });

  /** Waits until a request is sent, because the steps in between are asynchronous. */
  const next = (url: string) => vi.waitFor(() => backend.expectOne(url));
  const refuse = async (url: string) => {
    (await next(url)).flush(null, UNAUTHORIZED);
  };
  const get = (url: string) => firstValueFrom(http.get(url));

  it('adds the CSRF header to requests to the API only', () => {
    void get('/api/users');
    expect(backend.expectOne('/api/users').request.headers.has('X-Requested-With')).toBe(true);
    void get('https://other.example.com/api/users');
    const other = backend.expectOne('https://other.example.com/api/users');
    expect(other.request.headers.has('X-Requested-With')).toBe(false);
  });

  it('refreshes after a 401 and sends the request again', async () => {
    const answer = get('/api/users');
    await refuse('/api/users');
    await refuse('/api/auth/me');
    (await next('/api/auth/refresh')).flush(null);
    (await next('/api/users')).flush(['user']);
    expect(await answer).toEqual(['user']);
  });

  it('retries only once', async () => {
    const answer = get('/api/users');
    await refuse('/api/users');
    await refuse('/api/auth/me');
    (await next('/api/auth/refresh')).flush(null);
    await refuse('/api/users');
    await expect(answer).rejects.toMatchObject({ status: 401 });
  });

  it('does not refresh when another tab has done it already', async () => {
    const answer = get('/api/users');
    await refuse('/api/users');
    (await next('/api/auth/me')).flush(USER);
    (await next('/api/users')).flush([]);
    expect(await answer).toEqual([]);
  });

  it('refreshes once for several requests', async () => {
    const answers = Promise.all([get('/api/users'), get('/api/roles')]);
    await refuse('/api/users');
    await refuse('/api/roles');
    await refuse('/api/auth/me');
    (await next('/api/auth/refresh')).flush(null);
    (await next('/api/users')).flush(1);
    (await next('/api/roles')).flush(2);
    expect(await answers).toEqual([1, 2]);
  });

  it('forgets the user and opens the login page when the session has ended', async () => {
    const answer = get('/api/users');
    await refuse('/api/users');
    await refuse('/api/auth/me');
    await refuse('/api/auth/refresh');
    await expect(answer).rejects.toMatchObject({ status: 401 });
    expect(session.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('keeps the user when the refresh fails for another reason', async () => {
    const answer = get('/api/users');
    await refuse('/api/users');
    (await next('/api/auth/me')).error(new ProgressEvent('error'));
    await expect(answer).rejects.toMatchObject({ status: 0 });
    expect(session.user()).toEqual(USER);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not refresh after a wrong password', async () => {
    const answer = session.login({ email: 'a@example.com', password: 'wrong' });
    await refuse('/api/auth/login');
    await expect(answer).rejects.toMatchObject({ status: 401 });
  });
});
