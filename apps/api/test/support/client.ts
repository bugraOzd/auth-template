import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { BackgroundTasks } from '../../src/common/background-tasks.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import request, { type Response } from 'supertest';

export const PASSWORD = 'correct horse battery';

export const newEmail = () => `user-${randomUUID()}@example.com`;

export interface Cookie {
  value: string;
  attributes: string[];
}

/** The cookies a response sets, by name. */
export function setCookies(response: Response): Record<string, Cookie | undefined> {
  const headers = (response.get('Set-Cookie') ?? []).map((header) => header.split('; '));
  return Object.fromEntries(
    headers.map(([pair = '', ...attributes]) => {
      const separator = pair.indexOf('=');
      return [pair.slice(0, separator), { value: pair.slice(separator + 1), attributes }];
    }),
  );
}

export interface Tokens {
  access: string;
  refresh: string;
}

export function tokensOf(response: Response): Tokens {
  const { access_token: access, refresh_token: refresh } = setCookies(response);
  if (!access?.value || !refresh?.value) throw new Error('The response set no session cookies');
  return { access: access.value, refresh: refresh.value };
}

/** Calls the API like the web app does. Cookies are passed by hand, so tests can replay them. */
export class ApiClient {
  constructor(private readonly app: INestApplication<Server>) {}

  post(path: string, body?: object, cookie = '') {
    return request(this.app.getHttpServer())
      .post(`/api/auth/${path}`)
      .set('X-Requested-With', 'test')
      .set('Cookie', cookie)
      .send(body);
  }

  register(email: string, password = PASSWORD) {
    return this.post('register', { email, password, displayName: 'Test User' });
  }

  get(path: string, cookie = '') {
    return request(this.app.getHttpServer()).get(`/api/auth/${path}`).set('Cookie', cookie);
  }

  unlink(accessToken: string, provider: string) {
    return request(this.app.getHttpServer())
      .delete(`/api/auth/${provider}`)
      .set('X-Requested-With', 'test')
      .set('Cookie', `access_token=${accessToken}`);
  }

  login(email: string, password = PASSWORD) {
    return this.post('login', { email, password });
  }

  refresh(token: string) {
    return this.post('refresh', undefined, `refresh_token=${token}`);
  }

  logout(accessToken: string) {
    return this.post('logout', undefined, `access_token=${accessToken}`);
  }

  me(accessToken: string) {
    return request(this.app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', `access_token=${accessToken}`);
  }

  changePassword(accessToken: string, currentPassword: string, newPassword: string) {
    const body = { currentPassword, newPassword };
    return this.post('change-password', body, `access_token=${accessToken}`);
  }

  /** Registers a user and marks the email as verified without using the mail. */
  async createVerifiedUser(email = newEmail()): Promise<string> {
    await this.register(email).expect(202);
    // Otherwise the registration mail could be decided on after the update below.
    await this.app.get(BackgroundTasks).drain();
    await this.app
      .get(PrismaService)
      .user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
    return email;
  }

  /** Creates a verified user and logs in. */
  async signUp(): Promise<Tokens & { email: string }> {
    const email = await this.createVerifiedUser();
    return { email, ...tokensOf(await this.login(email).expect(200)) };
  }
}
