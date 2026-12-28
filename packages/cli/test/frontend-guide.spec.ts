import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Runs the client that docs/connect-a-frontend.md tells people to copy. A second refresh with the
 * same token ends the session, so a mistake in it would log people out.
 */
const guide = readFileSync(new URL('../../../docs/connect-a-frontend.md', import.meta.url), 'utf8');

interface Client {
  request: (method: string, path: string, body?: object) => Promise<unknown>;
}

interface Answer {
  status: number;
  body?: unknown;
}
const OK: Answer = { status: 200, body: { id: '1' } };
const DONE: Answer = { status: 204 };
const UNAUTHORIZED: Answer = { status: 401, body: { message: 'Unauthorized' } };

const ME = 'GET /api/auth/me';
const REFRESH = 'POST /api/auth/refresh';

let directory: string;
let client: Client;
let sent: { route: string; headers: Headers; body: unknown }[];
let locks: string[];

/** Answers each route with its list, and goes on with the last one. */
function answer(answers: Record<string, Answer[] | 'offline'>): void {
  vi.stubGlobal('fetch', (path: string, { method = 'GET', headers, body }: RequestInit) => {
    const route = `${method} ${path}`;
    sent.push({ route, headers: new Headers(headers), body });
    const list = answers[route];
    if (!list) throw new Error(`Unexpected ${route}`);
    if (list === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    const next = (list.length > 1 ? list.shift() : list[0]) ?? OK;
    const text = next.body === undefined ? null : JSON.stringify(next.body);
    return Promise.resolve(new Response(text, { status: next.status }));
  });
}

const routes = () => sent.map(({ route }) => route);

beforeEach(async () => {
  const code = /```ts\n(\/\/ auth-client\.ts\n.+?)```/s.exec(guide)?.[1];
  if (!code) throw new Error('The guide has no auth-client.ts');
  // A new folder for each test, because the module remembers a running refresh.
  directory = await mkdtemp(join(tmpdir(), 'guide-'));
  const file = join(directory, 'auth-client.ts');
  await writeFile(file, code);
  client = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as Client;
  sent = [];
  locks = [];
  vi.stubGlobal('navigator', {
    locks: {
      request: (name: string, task: () => Promise<unknown>) => {
        locks.push(name);
        return task();
      },
    },
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(directory, { recursive: true });
});

describe('the client in the guide for other frontends', () => {
  it('sends the header against CSRF, and JSON', async () => {
    answer({ 'POST /api/notes': [OK] });
    expect(await client.request('POST', '/api/notes', { text: 'Hi' })).toEqual({ id: '1' });
    expect(sent[0]?.headers.get('X-Requested-With')).toBeTruthy();
    expect(sent[0]?.headers.get('Content-Type')).toBe('application/json');
    expect(sent[0]?.body).toBe('{"text":"Hi"}');
  });

  it('refreshes after a 401 and sends the request again, once', async () => {
    answer({ 'GET /api/notes': [UNAUTHORIZED, OK], [ME]: [UNAUTHORIZED], [REFRESH]: [DONE] });
    expect(await client.request('GET', '/api/notes')).toEqual({ id: '1' });
    expect(routes()).toEqual(['GET /api/notes', ME, REFRESH, 'GET /api/notes']);

    sent = [];
    answer({ 'GET /api/notes': [UNAUTHORIZED], [ME]: [UNAUTHORIZED], [REFRESH]: [DONE] });
    await expect(client.request('GET', '/api/notes')).rejects.toMatchObject({ status: 401 });
    expect(sent).toHaveLength(4);
  });

  it('refreshes once for several requests, and never at the same time as another tab', async () => {
    answer({
      'GET /api/notes': [UNAUTHORIZED, OK],
      'GET /api/users': [UNAUTHORIZED, OK],
      [ME]: [UNAUTHORIZED],
      [REFRESH]: [DONE],
    });
    await Promise.all([client.request('GET', '/api/notes'), client.request('GET', '/api/users')]);
    expect(routes().filter((route) => route === REFRESH)).toHaveLength(1);
    expect(locks).toEqual(['auth-session']);
  });

  it('does not refresh when another tab has done it', async () => {
    answer({ 'GET /api/notes': [UNAUTHORIZED, OK], [ME]: [OK] });
    await client.request('GET', '/api/notes');
    expect(routes()).not.toContain(REFRESH);
  });

  it('changes the password while no tab refreshes, because that replaces the token too', async () => {
    answer({ 'POST /api/auth/change-password': [DONE] });
    await client.request('POST', '/api/auth/change-password', {});
    expect(locks).toEqual(['auth-session']);
  });

  it('does not refresh after a wrong password', async () => {
    answer({ 'POST /api/auth/login': [UNAUTHORIZED] });
    const login = client.request('POST', '/api/auth/login', {});
    await expect(login).rejects.toMatchObject({ status: 401, messages: ['Unauthorized'] });
    expect(sent).toHaveLength(1);
  });

  it('does not take a lost connection for the end of the session', async () => {
    answer({ 'GET /api/notes': [UNAUTHORIZED], [ME]: 'offline' });
    await expect(client.request('GET', '/api/notes')).rejects.toMatchObject({ status: 0 });
  });
});
