import { createHash, randomBytes, randomInt } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { github } from '../../src/auth/oauth/github.provider.js';
import { google } from '../../src/auth/oauth/google.provider.js';
import type { OAuthProviderConfig } from '../../src/auth/oauth/oauth-provider.js';

export const OAUTH_KEYS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-test-secret',
  GITHUB_CLIENT_ID: 'github-id',
  GITHUB_CLIENT_SECRET: 'github-test-secret',
};

const SECRETS: Record<string, string> = {
  [OAUTH_KEYS.GOOGLE_CLIENT_ID]: OAUTH_KEYS.GOOGLE_CLIENT_SECRET,
  [OAUTH_KEYS.GITHUB_CLIENT_ID]: OAUTH_KEYS.GITHUB_CLIENT_SECRET,
};

export interface Person {
  id: number;
  email: string;
  verified: boolean;
  name: string | null;
}

export const person = (email: string, changes: Partial<Person> = {}): Person => ({
  id: randomInt(1, 2 ** 40),
  email,
  verified: true,
  name: 'Provider Name',
  ...changes,
});

type Fault = 'hang' | 'not-json' | 'error';

/**
 * Stands in for Google and GitHub. The real strategies talk to it over HTTP, and it checks what a
 * real provider checks: client secret, redirect URI, PKCE verifier, and that a code is used once.
 */
export class OAuthServer {
  private readonly server: Server = createServer((request, response) => {
    void this.handle(request, response);
  });
  private readonly codes = new Map<string, { person: Person; request: URLSearchParams }>();
  private readonly people = new Map<string, Person>();
  /** Makes one endpoint misbehave. */
  fault: { path: string; kind: Fault } | null = null;
  /** The tokens that were given out. None of them may be stored or logged. */
  readonly accessTokens: string[] = [];

  async listen(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  /** The real providers with only the URLs changed. */
  get providers(): OAuthProviderConfig[] {
    const base = `http://127.0.0.1:${String((this.server.address() as AddressInfo).port)}`;
    const endpoints = { authorizationURL: `${base}/authorize`, tokenURL: `${base}/token` };
    return [
      { ...google, endpoints: { ...endpoints, userProfileURL: `${base}/userinfo` } },
      {
        ...github,
        endpoints: {
          ...endpoints,
          userProfileURL: `${base}/user`,
          userEmailURL: `${base}/user/emails`,
        },
      },
    ];
  }

  /** What happens when a person agrees on the provider's page: the code for the callback. */
  approve(location: string, person: Person): string {
    const code = randomBytes(16).toString('hex');
    this.codes.set(code, { person, request: new URL(location).searchParams });
    return code;
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    const { fault } = this;
    if (fault && fault.path === request.url) {
      if (fault.kind === 'not-json') response.end('<html>Sorry</html>');
      if (fault.kind === 'error') send(500, { message: 'internal-provider-detail' });
      return;
    }
    if (request.url === '/token') {
      const accessToken = this.exchange(await readForm(request));
      if (accessToken) send(200, { access_token: accessToken, token_type: 'bearer' });
      else send(400, { error: 'invalid_grant', error_description: 'internal-provider-detail' });
      return;
    }
    // Only the header counts, so a token in the URL would make the tests fail.
    const person = this.people.get(request.headers.authorization?.replace('Bearer ', '') ?? '');
    if (!person) {
      send(401, {});
      return;
    }
    const { id, email, verified, name } = person;
    if (request.url === '/userinfo') {
      send(200, { sub: String(id), email, email_verified: verified, name: name ?? undefined });
    } else if (request.url === '/user') {
      // The public email of the profile has no verified flag and must not be used.
      send(200, { id, login: 'octocat', name, email: 'public-profile@example.com' });
    } else {
      send(200, [
        { email: `other-${email}`, primary: false, verified: true, visibility: null },
        { email, primary: true, verified, visibility: 'private' },
      ]);
    }
  }

  private exchange(form: URLSearchParams): string | null {
    const code = form.get('code') ?? '';
    const issued = this.codes.get(code);
    this.codes.delete(code);
    if (!issued) return null;
    const { person, request } = issued;
    const clientId = form.get('client_id') ?? '';
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    const valid =
      clientId === request.get('client_id') &&
      form.get('client_secret') === SECRETS[clientId] &&
      form.get('redirect_uri') === request.get('redirect_uri') &&
      request.get('code_challenge_method') === 'S256' &&
      challenge === request.get('code_challenge');
    if (!valid) return null;
    const accessToken = `provider-token-${randomBytes(16).toString('hex')}`;
    this.accessTokens.push(accessToken);
    this.people.set(accessToken, person);
    return accessToken;
  }
}

async function readForm(request: IncomingMessage): Promise<URLSearchParams> {
  let body = '';
  for await (const chunk of request) body += String(chunk);
  return new URLSearchParams(body);
}
