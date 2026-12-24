import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';

describe('Home', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const status = () => harness.routeNativeElement?.parentElement?.querySelector('[role=status]');

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/');
  });

  afterEach(() => {
    http.verify();
  });

  it('reports that the API is running', async () => {
    expect(status()?.textContent).toContain('Checking');
    http.expectOne('/api/health').flush({ status: 'ok' });
    await harness.fixture.whenStable();
    expect(status()?.textContent).toContain('is running');
  });

  it('reports that the API is not reachable', async () => {
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    await harness.fixture.whenStable();
    expect(status()?.textContent).toContain('not reachable');
  });
});
