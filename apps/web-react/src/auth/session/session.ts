import { isUnauthorized } from '../api/api-error';
import { api, onSessionEnded } from '../api/client';
import type { Me } from '../api/models';

export interface SessionState {
  /** Null for a guest. Undefined while it is not known, for example until the API has answered. */
  user: Me | null | undefined;
  /** True when the API could not be asked, so nothing is known about the user. */
  unavailable: boolean;
  /** Why there is no user any more. The login page resets it. */
  endedBy: 'logout' | 'expiry' | null;
}

/** Who is logged in, as far as the web app knows. The API decides again on every request. */
class Session {
  private state: SessionState = { user: undefined, unavailable: false, endedBy: null };
  private readonly listeners = new Set<() => void>();
  /** The last question to the API about the user. */
  private loading: Promise<void> | null = null;

  readonly getState = (): SessionState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** For the start of the app, and to try again. Never rejects: the app must start in any case. */
  async start(): Promise<void> {
    try {
      await this.load();
    } catch {
      this.update({ unavailable: true });
    }
  }

  /**
   * Asks the API who is logged in. If it is asked again before it has answered, only the last answer
   * counts, because someone may have logged in or out in between.
   */
  load(): Promise<void> {
    const loading: Promise<void> = this.ask().then(
      (change) => {
        if (this.loading !== loading) return this.loading ?? undefined;
        this.update({ ...change, unavailable: false });
        return undefined;
      },
      (error: unknown) => {
        if (this.loading !== loading) return this.loading ?? undefined;
        throw error;
      },
    );
    this.loading = loading;
    return loading;
  }

  /**
   * For when the session may be gone or belong to someone else. Forgets the user at once, so that no
   * page shows the previous one until the API has answered. Never rejects.
   */
  async recheck(): Promise<void> {
    this.update({ user: undefined, unavailable: false, endedBy: null });
    await this.start();
  }

  async login(credentials: { email: string; password: string }): Promise<void> {
    await api.post('/api/auth/login', credentials, { skipRefresh: true });
    await this.load();
  }

  async logout(): Promise<void> {
    await api.post('/api/auth/logout');
    this.loading = null;
    this.update({ user: null, endedBy: 'logout' });
  }

  /** The API refused to refresh the session. The guard of the open page asks for a login. */
  ended(): void {
    if (this.state.user) this.update({ user: null, endedBy: 'expiry' });
  }

  forgetEnd(): void {
    if (this.state.endedBy) this.update({ endedBy: null });
  }

  private async ask(): Promise<Partial<SessionState>> {
    try {
      return { user: await api.get<Me>('/api/auth/me'), endedBy: null };
    } catch (error) {
      if (!isUnauthorized(error)) throw error;
      return { user: null };
    }
  }

  private update(change: Partial<SessionState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}

export const session = new Session();
onSessionEnded(() => {
  session.ended();
});
