import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createApp, WEB_ORIGIN } from './support/app.js';
import { ApiClient, newEmail, PASSWORD, setCookies, tokensOf } from './support/client.js';
import { LogCollector } from './support/logs.js';
import { mailsTo, tokenIn } from './support/mailpit.js';
import { OAUTH_KEYS, OAuthServer, type Person, person } from './support/oauth-server.js';

const PROVIDERS = ['google', 'github'] as const;
type ProviderName = (typeof PROVIDERS)[number];

const LOGGED_IN = `${WEB_ORIGIN}/`;
const loginError = (code: string) => `${WEB_ORIGIN}/login?error=${code}`;

describe('social login', () => {
  const provider = new OAuthServer();
  const logs = new LogCollector();
  let app: INestApplication<Server>;
  let api: ApiClient;
  let prisma: PrismaService;

  beforeAll(async () => {
    await provider.listen();
    app = await createApp({ env: OAUTH_KEYS, oauthProviders: provider.providers });
    api = new ApiClient(app);
    prisma = app.get(PrismaService);
  });

  beforeEach(() => {
    // The logger is shared by all apps of a process, and some tests start another one.
    app.useLogger(logs);
  });

  afterEach(() => {
    provider.fault = null;
  });

  afterAll(async () => {
    await app.close();
    await provider.close();
  });

  const start = async (name: ProviderName) => {
    const response = await api.get(name).expect(302);
    const location = response.get('Location') ?? '';
    const state = new URL(location).searchParams.get('state') ?? '';
    const flow = setCookies(response).oauth_flow;
    return { location, state, flow, cookie: `oauth_flow=${flow?.value ?? ''}` };
  };
  const callback = (name: ProviderName, query: Record<string, string>, cookie = '') =>
    api.get(`${name}/callback?${new URLSearchParams(query).toString()}`, cookie);
  const socialLogin = async (name: ProviderName, who: Person): Promise<Response> => {
    const { location, state, cookie } = await start(name);
    return callback(name, { code: provider.approve(location, who), state }, cookie).expect(302);
  };
  const expectRefused = (response: Response, code: string) => {
    expect(response.get('Location')).toBe(loginError(code));
    expect(setCookies(response)).not.toHaveProperty('access_token');
    expect(setCookies(response)).not.toHaveProperty('refresh_token');
  };
  const findUser = (email: string) =>
    prisma.user.findUnique({ where: { email }, include: { oauthAccounts: true } });
  const audit = (email: string) =>
    prisma.auditLog.findMany({
      where: { user: { email } },
      orderBy: { createdAt: 'asc' },
      select: { event: true, metadata: true },
    });
  const events = async (email: string) => (await audit(email)).map(({ event }) => event);

  describe.each(PROVIDERS)('with %s', (name) => {
    it('creates a verified account without a password and starts a normal session', async () => {
      const email = newEmail();
      const response = await socialLogin(name, person(email));
      expect(response.get('Location')).toBe(LOGGED_IN);
      const { access, refresh } = tokensOf(response);
      const me = await api.me(access).expect(200);
      expect(me.body).toMatchObject({ email, displayName: 'Provider Name', emailVerified: true });
      expect(me.body).toMatchObject({ hasPassword: false, linkedProviders: [name] });
      await api.refresh(refresh).expect(204);
      expect((await findUser(email))?.passwordHash).toBeNull();
      expect(await audit(email)).toEqual([
        { event: 'oauth_linked', metadata: { provider: name } },
        { event: 'login_success', metadata: { provider: name } },
      ]);
    });

    it('recognizes the account by its id, also after its email changed or is unverified', async () => {
      const email = newEmail();
      const who = person(email);
      await socialLogin(name, who);
      const changed = { ...who, email: newEmail(), verified: false };
      const { access } = tokensOf(await socialLogin(name, changed));
      expect((await api.me(access).expect(200)).body).toMatchObject({ email });
      expect(await findUser(changed.email)).toBeNull();
    });

    it('links to a verified account and keeps its password and sessions', async () => {
      const { email, refresh } = await api.signUp();
      const { access } = tokensOf(await socialLogin(name, person(email.toUpperCase())));
      expect((await api.me(access)).body).toMatchObject({ email, displayName: 'Test User' });
      await api.refresh(refresh).expect(204);
      await api.login(email).expect(200);
      expect((await findUser(email))?.oauthAccounts).toMatchObject([{ provider: name }]);
    });

    it('never links or creates an account for an unverified provider email', async () => {
      const verified = await api.createVerifiedUser();
      const unverified = newEmail();
      await api.register(unverified).expect(202);
      const unknown = newEmail();

      for (const email of [verified, unverified, unknown]) {
        const response = await socialLogin(name, person(email, { verified: false }));
        // The same answer for all three, so it does not tell which address has an account.
        expectRefused(response, 'oauth_email_not_verified');
      }
      expect((await findUser(verified))?.oauthAccounts).toEqual([]);
      expect(await findUser(unverified)).toMatchObject({
        oauthAccounts: [],
        emailVerifiedAt: null,
        passwordHash: expect.any(String) as string,
      });
      expect(await findUser(unknown)).toBeNull();
    });

    it('refuses a second account of the same provider with the same email', async () => {
      const email = newEmail();
      const first = person(email);
      await socialLogin(name, first);
      expectRefused(await socialLogin(name, person(email)), 'oauth_failed');
      expect((await findUser(email))?.oauthAccounts).toMatchObject([
        { providerAccountId: String(first.id) },
      ]);
      expect((await audit(email)).at(-1)).toEqual({
        event: 'login_failure',
        metadata: { reason: 'other_account_linked', provider: name },
      });
    });

    it('refuses an inactive account, linked or not', async () => {
      const notLinked = await api.createVerifiedUser();
      const linked = person(newEmail());
      await socialLogin(name, linked);
      await prisma.user.updateMany({
        where: { email: { in: [notLinked, linked.email] } },
        data: { isActive: false },
      });
      expectRefused(await socialLogin(name, person(notLinked)), 'oauth_failed');
      expectRefused(await socialLogin(name, linked), 'oauth_failed');
      expect((await findUser(notLinked))?.oauthAccounts).toEqual([]);
    });

    it.each(['/token', name === 'github' ? '/user/emails' : '/userinfo'])(
      'survives a broken %s endpoint',
      async (path) => {
        for (const kind of ['error', 'not-json'] as const) {
          provider.fault = { path, kind };
          expectRefused(await socialLogin(name, person(newEmail())), 'oauth_failed');
        }
        provider.fault = null;
        expect((await socialLogin(name, person(newEmail()))).get('Location')).toBe(LOGGED_IN);
      },
    );
  });

  describe('taking over an unverified local account', () => {
    it('removes everything the first registrant could use', async () => {
      // Without required verification, the other person can even have a session.
      const lax = await createApp({ env: { REQUIRE_EMAIL_VERIFICATION: 'false' } });
      const email = newEmail();
      let squatter;
      let links;
      try {
        const laxApi = new ApiClient(lax);
        await laxApi.register(email).expect(202);
        squatter = tokensOf(await laxApi.login(email).expect(200));
        await laxApi.post('forgot-password', { email }).expect(202);
        const mails = await mailsTo(lax, email);
        links = {
          verify: tokenIn(
            mails.find(({ Subject }) => Subject.startsWith('Verify')),
            'verify-email',
          ),
          reset: tokenIn(
            mails.find(({ Subject }) => Subject.startsWith('Reset')),
            'reset-password',
          ),
        };
      } finally {
        await lax.close();
      }

      const { access } = tokensOf(await socialLogin('google', person(email)));
      expect((await api.me(access).expect(200)).body).toMatchObject({
        displayName: 'Provider Name',
        emailVerified: true,
      });
      await api.login(email, PASSWORD).expect(401);
      await api.refresh(squatter.refresh).expect(401);
      await api.post('verify-email', { token: links.verify }).expect(400);
      await api
        .post('reset-password', { token: links.reset, password: 'an even longer password' })
        .expect(400);
      expect(await events(email)).toEqual(
        expect.arrayContaining(['oauth_linked', 'email_verified', 'password_removed']),
      );
    });

    it('leaves no session when a password login runs at the same time', async () => {
      const lax = await createApp({
        env: { ...OAUTH_KEYS, REQUIRE_EMAIL_VERIFICATION: 'false' },
        oauthProviders: provider.providers,
      });
      try {
        const laxApi = new ApiClient(lax);
        for (let round = 0; round < 5; round++) {
          const email = newEmail();
          await laxApi.register(email).expect(202);
          const [social] = await Promise.all([
            socialLogin('github', person(email)),
            laxApi.login(email),
          ]);
          expect(social.get('Location')).toBe(LOGGED_IN);
          expect(
            await prisma.refreshToken.count({ where: { user: { email }, revokedAt: null } }),
          ).toBe(1);
        }
      } finally {
        await lax.close();
      }
    });

    it('lets the owner set a password later through the reset', async () => {
      const email = newEmail();
      await socialLogin('github', person(email));
      await api.post('forgot-password', { email }).expect(202);
      const token = tokenIn((await mailsTo(app, email)).at(-1), 'reset-password');
      await api.post('reset-password', { token, password: PASSWORD }).expect(204);
      await api.login(email).expect(200);
    });
  });

  describe('state and PKCE', () => {
    it('sends state and an S256 challenge, and keeps both in a narrow httpOnly cookie', async () => {
      const { location, state, flow } = await start('google');
      const query = Object.fromEntries(new URL(location).searchParams);
      expect(query).toMatchObject({
        response_type: 'code',
        client_id: OAUTH_KEYS.GOOGLE_CLIENT_ID,
        redirect_uri: `${WEB_ORIGIN}/api/auth/google/callback`,
        scope: 'openid email profile',
        code_challenge_method: 'S256',
      });
      expect(Buffer.from(state, 'base64url')).toHaveLength(32);
      expect(location).not.toContain(flow?.value.split('.')[1]);
      expect(flow?.attributes).toEqual(
        expect.arrayContaining([
          'Max-Age=600',
          'Path=/api/auth/google/callback',
          'HttpOnly',
          'Secure',
          'SameSite=Lax',
        ]),
      );
    });

    it('refuses a callback without the matching cookie and never asks the provider', async () => {
      const mine = await start('google');
      const other = await start('google');
      const asked = provider.accessTokens.length;
      const code = provider.approve(mine.location, person(newEmail()));
      const attempts = [
        callback('google', { code, state: mine.state }),
        callback('google', { code, state: mine.state }, other.cookie),
        callback('google', { code, state: 'x' }, mine.cookie),
        callback('google', { code }, mine.cookie),
        callback('google', { code, state: '' }, 'oauth_flow=.'),
        callback('google', { code, state: 'undefined' }, 'oauth_flow=undefined.'),
      ];
      for (const attempt of attempts) expectRefused(await attempt.expect(302), 'oauth_failed');
      expect(provider.accessTokens).toHaveLength(asked);
    });

    it('refuses a code that was issued for another login (PKCE)', async () => {
      const victim = await start('google');
      const attacker = await start('google');
      const code = provider.approve(victim.location, person(newEmail()));
      expectRefused(
        await callback('google', { code, state: attacker.state }, attacker.cookie),
        'oauth_failed',
      );
    });

    it('clears the cookie and refuses to use a callback twice', async () => {
      const { location, state, cookie } = await start('google');
      const code = provider.approve(location, person(newEmail()));
      const first = await callback('google', { code, state }, cookie).expect(302);
      expect(first.get('Location')).toBe(LOGGED_IN);
      expect(setCookies(first).oauth_flow).toMatchObject({
        value: '',
        attributes: expect.arrayContaining(['Path=/api/auth/google/callback']) as string[],
      });
      expectRefused(await callback('google', { code, state }, cookie), 'oauth_failed');
    });

    it('does not mix up simultaneous logins', async () => {
      const people = Array.from({ length: 10 }, () => person(newEmail()));
      const responses = await Promise.all(people.map((who) => socialLogin('google', who)));
      for (const [index, response] of responses.entries()) {
        const me = await api.me(tokensOf(response).access).expect(200);
        expect(me.body).toMatchObject({ email: people[index]?.email });
      }
    });

    it('creates one account when the same new person logs in twice at once', async () => {
      for (let round = 0; round < 5; round++) {
        const who = person(newEmail());
        const responses = await Promise.all([
          socialLogin('google', who),
          socialLogin('google', who),
        ]);
        for (const response of responses) expect(response.get('Location')).toBe(LOGGED_IN);
        expect((await findUser(who.email))?.oauthAccounts).toHaveLength(1);
      }
    });
  });

  describe('failures', () => {
    it('tells the login page when the user cancelled', async () => {
      const { state, cookie } = await start('github');
      const cancelled = { error: 'access_denied', error_description: 'x', state };
      const response = await callback('github', cancelled, cookie);
      expectRefused(response, 'oauth_cancelled');
      expect(setCookies(response).oauth_flow?.value).toBe('');
      expectRefused(await callback('github', { error: 'server_error', state }), 'oauth_failed');
    });

    it('gives up on a provider that does not answer', async () => {
      provider.fault = { path: '/token', kind: 'hang' };
      expectRefused(await socialLogin('google', person(newEmail())), 'oauth_failed');
      expect(logs.lines.join('\n')).toContain('Login with google failed (ProviderTimeoutError)');
    }, 15_000);

    it('answers 404 for an unknown provider and 400 for malformed requests', async () => {
      await api.get('unknown').expect(404);
      await api.get('unknown/callback?code=x').expect(404);
      await api.get('google%00').expect(400);
      await api.get('google?returnTo=https://evil.example').expect(400);
      await api.get('google/callback').expect(400);
      await api.get('google/callback?code=a&code=b').expect(400);
    });
  });

  describe('unlink', () => {
    it('removes the link of an account with a password', async () => {
      const { email, access } = await api.signUp();
      await socialLogin('google', person(email));
      await api.unlink(access, 'google').expect(204);
      expect((await findUser(email))?.oauthAccounts).toEqual([]);
      expect((await audit(email)).at(-1)).toEqual({
        event: 'oauth_unlinked',
        metadata: { provider: 'google' },
      });
      await api.unlink(access, 'google').expect(404);
      await api.login(email).expect(200);
    });

    it('refuses to remove the last way to log in', async () => {
      const email = newEmail();
      const { access } = tokensOf(await socialLogin('google', person(email)));
      await api.unlink(access, 'google').expect(409);
      await socialLogin('github', person(email));
      await api.unlink(access, 'google').expect(204);
      await api.unlink(access, 'github').expect(409);
    });

    it('does not count a provider that is turned off', async () => {
      const email = newEmail();
      const { access } = tokensOf(await socialLogin('google', person(email)));
      await socialLogin('github', person(email));
      const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = OAUTH_KEYS;
      const googleOnly = await createApp({ env: { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } });
      try {
        const client = new ApiClient(googleOnly);
        await client.unlink(access, 'google').expect(409);
        await client.unlink(access, 'github').expect(204);
      } finally {
        await googleOnly.close();
      }
    });

    it('keeps one way to log in when both links are removed at the same time', async () => {
      for (let round = 0; round < 5; round++) {
        const email = newEmail();
        const { access } = tokensOf(await socialLogin('google', person(email)));
        await socialLogin('github', person(email));
        const responses = await Promise.all([
          api.unlink(access, 'google'),
          api.unlink(access, 'github'),
        ]);
        expect(responses.map(({ status }) => status).sort()).toEqual([204, 409]);
      }
    });

    it('needs a session', async () => {
      await api.unlink('', 'google').expect(401);
    });
  });

  // Last, so that it covers the logs of all tests above.
  it('neither stores nor logs provider tokens, and logs nothing private', async () => {
    expect(provider.accessTokens.length).toBeGreaterThan(0);
    const stored = JSON.stringify([
      await prisma.auditLog.findMany(),
      await prisma.oAuthAccount.findMany(),
      await prisma.user.findMany(),
    ]);
    expect(stored).not.toContain('provider-token-');
    const output = logs.lines.join('\n');
    expect(output).toMatch(/Login with google failed \(invalid_grant\)/);
    for (const secret of [
      '@example.com',
      'provider-token-',
      'internal-provider-detail',
      OAUTH_KEYS.GOOGLE_CLIENT_SECRET,
      OAUTH_KEYS.GITHUB_CLIENT_SECRET,
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});

describe('without provider keys', () => {
  it('starts and turns the providers off', async () => {
    const app = await createApp();
    try {
      const api = new ApiClient(app);
      for (const name of PROVIDERS) {
        await api.get(name).expect(404);
        await api.get(`${name}/callback?code=x&state=y`).expect(404);
      }
      expect((await api.get('providers').expect(200)).body).toEqual({ providers: [] });
      await api.signUp();
    } finally {
      await app.close();
    }
  });

  it('turns on only the provider that has keys', async () => {
    const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = OAUTH_KEYS;
    const app = await createApp({ env: { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } });
    try {
      const api = new ApiClient(app);
      await api.get('google').expect(404);
      expect((await api.get('providers')).body).toEqual({ providers: ['github'] });
      const { host, pathname } = new URL(
        (await api.get('github').expect(302)).get('Location') ?? '',
      );
      expect(host + pathname).toBe('github.com/login/oauth/authorize');
    } finally {
      await app.close();
    }
  });
});
