import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { REPLACES_SESSION } from '../api/session-refresher';

/** The account routes. Logging in and out is part of `Session`. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  register(body: { email: string; password: string; displayName: string }): Promise<unknown> {
    return this.post('register', body);
  }

  verifyEmail(token: string): Promise<unknown> {
    return this.post('verify-email', { token });
  }

  resendVerification(email: string): Promise<unknown> {
    return this.post('resend-verification', { email });
  }

  forgotPassword(email: string): Promise<unknown> {
    return this.post('forgot-password', { email });
  }

  resetPassword(token: string, password: string): Promise<unknown> {
    return this.post('reset-password', { token, password });
  }

  changePassword(body: { currentPassword: string; newPassword: string }): Promise<unknown> {
    return this.post('change-password', body, new HttpContext().set(REPLACES_SESSION, true));
  }

  unlink(provider: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`/api/auth/${encodeURIComponent(provider)}`));
  }

  private post(path: string, body: object, context?: HttpContext): Promise<unknown> {
    return firstValueFrom(this.http.post(`/api/auth/${path}`, body, { context }));
  }
}
