import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { fakeApi, logInAs, open, UNAUTHORIZED, userWith } from '../testing';
import { RequireLogin } from './guards';
import { session } from './session';
import { startSession } from './start';
import { useSession } from './use-session';

const ADA = userWith([]);
const BOB = { ...ADA, id: '2', displayName: 'Bob' };

function Mine() {
  return <h1>Data of {useSession().user?.displayName}</h1>;
}
const routes = [
  { path: '/open', element: <input aria-label="Draft" /> },
  {
    path: '/mine',
    element: (
      <RequireLogin>
        <Mine />
        <input aria-label="Draft" />
      </RequireLogin>
    ),
  },
];
const providers = { 'GET /api/auth/providers': { status: 200, body: { providers: [] } } };
const me = (user: typeof ADA) => ({ 'GET /api/auth/me': { status: 200, body: user } });
const guest = {
  ...providers,
  'GET /api/auth/me': UNAUTHORIZED,
  'POST /api/auth/refresh': UNAUTHORIZED,
};
const draft = () => screen.getByLabelText<HTMLInputElement>('Draft');
const write = () => fireEvent.change(draft(), { target: { value: 'not saved' } });

describe('a login or logout in another tab', () => {
  let otherTab: BroadcastChannel;
  let heard: unknown[];

  beforeAll(async () => {
    fakeApi(guest);
    startSession();
    await waitFor(() => {
      expect(session.getState().user).toBeNull();
    });
  });

  beforeEach(() => {
    otherTab = new BroadcastChannel('auth-user');
    heard = [];
    otherTab.onmessage = ({ data }: MessageEvent<unknown>) => heard.push(data);
  });
  afterEach(() => {
    otherTab.close();
  });

  /** What this tab says about itself has to arrive first, or it would count as the answer. */
  const openAs = async (user: typeof ADA | null, url: string) => {
    await act(() => logInAs(user));
    await new Promise((resolve) => setTimeout(resolve, 20));
    heard = [];
    return open(url, routes);
  };

  it('keeps the work on a page that needs no login', async () => {
    await openAs(null, '/open');
    write();
    fakeApi(me(ADA));
    otherTab.postMessage(ADA.id);
    await waitFor(() => {
      expect(session.getState().user?.displayName).toBe('Ada');
    });
    expect(draft().value).toBe('not saved');
    // An echo would make other tabs forget their user for a moment.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(heard).toEqual([]);
  });

  it('hides the data of the previous user before the API answers', async () => {
    await openAs(ADA, '/mine');
    write();
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    otherTab.postMessage(BOB.id);
    await waitFor(() => {
      expect(screen.queryByText('Data of Ada')).toBeNull();
    });
    act(() => {
      answer(Response.json(BOB));
    });
    await screen.findByText('Data of Bob');
    expect(draft().value).toBe('');
  });

  it('asks for a login after a logout, and leads back after the next login', async () => {
    const { address } = await openAs(ADA, '/mine');
    fakeApi(guest);
    otherTab.postMessage(null);
    await waitFor(() => {
      expect(address()).toBe('/login?returnUrl=%2Fmine');
    });
    expect(screen.queryByText(/Your session has ended/)).toBeNull();
    fakeApi(me(BOB));
    otherTab.postMessage(BOB.id);
    await screen.findByText('Data of Bob');
    expect(address()).toBe('/mine');
  });

  it('shows nobody while the API cannot be reached, and tries again without a reload', async () => {
    await openAs(ADA, '/mine');
    fakeApi({ 'GET /api/auth/me': ['offline', { status: 200, body: BOB }] });
    otherTab.postMessage(BOB.id);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await screen.findByText('Data of Bob');
  });

  it('counts only the last answer when two changes follow each other', async () => {
    await openAs(ADA, '/mine');
    const answers: ((response: Response) => void)[] = [];
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => answers.push(resolve)));
    const first = session.recheck();
    const second = session.recheck();
    await act(async () => {
      answers[1]?.(Response.json(BOB));
      await second;
      answers[0]?.(Response.json(ADA));
      await first;
    });
    expect(session.getState().user?.displayName).toBe('Bob');
  });
});
