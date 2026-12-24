import type { Server } from 'node:http';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, WEB_ORIGIN } from './support/app.js';
import { ApiClient, newEmail, PASSWORD } from './support/client.js';

/** Stands for a route whose author forgot to think about authentication. */
@Controller('undecorated')
class UndecoratedController {
  @Get()
  read(): string {
    return 'reached';
  }
}

describe('request protection', () => {
  let app: INestApplication<Server>;
  let api: ApiClient;

  beforeAll(async () => {
    app = await createApp({ controllers: [UndecoratedController] });
    api = new ApiClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('denies a route without @Public() unless there is a session', async () => {
    const { access } = await api.signUp();
    const read = () => request(app.getHttpServer()).get('/api/undecorated');
    await read().expect(401);
    await read().set('Cookie', `access_token=${access}`).expect(200, 'reached');
  });

  it.each([
    'register',
    'login',
    'refresh',
    'logout',
    'verify-email',
    'resend-verification',
    'forgot-password',
    'reset-password',
    'change-password',
  ])('rejects POST %s without the X-Requested-With header', async (path) => {
    await request(app.getHttpServer())
      .post(`/api/auth/${path}`)
      .send({ email: newEmail(), password: PASSWORD })
      .expect(403);
  });

  it('rejects unlinking a provider without the X-Requested-With header', async () => {
    await request(app.getHttpServer()).delete('/api/auth/google').expect(403);
  });

  it('allows only the web origin through CORS', async () => {
    const preflight = (origin: string) =>
      request(app.getHttpServer())
        .options('/api/auth/login')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');
    for (const origin of [WEB_ORIGIN, 'https://evil.example']) {
      const { headers } = await preflight(origin);
      expect(headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
      expect(headers['access-control-allow-credentials']).toBe('true');
    }
  });

  it('sends the helmet headers and hides the framework', async () => {
    const { headers } = await request(app.getHttpServer()).get('/api/health');
    expect(headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'content-security-policy': expect.stringContaining("default-src 'self'") as string,
    });
    expect(headers).not.toHaveProperty('x-powered-by');
  });
});

describe('rate limit', () => {
  let app: INestApplication<Server>;
  let api: ApiClient;

  beforeAll(async () => {
    app = await createApp({ rateLimit: true });
    api = new ApiClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    'login',
    'register',
    'verify-email',
    'resend-verification',
    'forgot-password',
    'reset-password',
  ])('blocks the 11th %s within a minute', async (path) => {
    // Rejected bodies count too, and keep this test free of password hashing.
    for (let attempt = 0; attempt < 10; attempt++) await api.post(path, {}).expect(400);
    await api.post(path, {}).expect(429);
  });

  it('blocks the 11th password change within a minute, with or without a session', async () => {
    for (let attempt = 0; attempt < 10; attempt++) await api.post('change-password').expect(401);
    await api.post('change-password').expect(429);
  });

  it.each(['google', 'google/callback?code=x'])('blocks the 11th GET %s', async (path) => {
    // The provider is off here. The limit is checked before that.
    for (let attempt = 0; attempt < 10; attempt++) await api.get(path).expect(404);
    await api.get(path).expect(429);
  });

  it('gives other routes a higher limit', async () => {
    for (let attempt = 0; attempt < 11; attempt++) await api.post('logout').expect(204);
  });
});
