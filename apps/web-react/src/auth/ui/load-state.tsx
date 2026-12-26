import { errorMessage } from '../api/error-message';
import type { ApiResult } from '../api/use-api';

/** Says that a list is loading or could not be loaded. */
export function LoadState({ result }: { result: ApiResult<unknown> }) {
  return (
    <>
      <p role="status">{result.loading ? 'Loading…' : ''}</p>
      {result.error !== undefined && (
        <>
          <p className="error" role="alert">
            {errorMessage(result.error)}
          </p>
          <button type="button" onClick={result.reload}>
            Try again
          </button>
        </>
      )}
    </>
  );
}
