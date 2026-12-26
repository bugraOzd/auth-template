import { HttpErrorResponse } from '@angular/common/http';

export const isUnauthorized = (error: unknown): boolean =>
  error instanceof HttpErrorResponse && error.status === 401;

/** The messages in an answer of the API. Validation errors are a list, others a single text. */
export function apiMessages(error: unknown): string[] {
  if (!(error instanceof HttpErrorResponse)) return [];
  const body = error.error as { message?: unknown } | null;
  return [body?.message].flat().filter((message) => typeof message === 'string');
}

/** What to tell the user about a failed request. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Something went wrong.';
  if (error.status === 0) return 'The server cannot be reached. Check your connection.';
  if (error.status === 429) return 'Too many attempts. Wait a minute, then try again.';
  if (error.status >= 500) return 'The server has a problem. Try again later.';
  if (error.status === 401 && !error.url?.endsWith('/api/auth/login')) {
    return 'Your session has ended. Log in again.';
  }
  return apiMessages(error).join(' ') || 'Something went wrong.';
}
