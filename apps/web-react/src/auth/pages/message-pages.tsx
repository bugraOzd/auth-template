import { Link } from 'react-router';
import { Page } from '../ui/page';

export function NotFound() {
  return (
    <Page title="Page not found">
      <p>
        <Link to="/">Go to the start page</Link>
      </p>
    </Page>
  );
}

export function Forbidden() {
  return (
    <Page title="No access">
      <p>Your account does not have the permission for this page.</p>
      <p>
        <Link to="/">Go to the start page</Link>
      </p>
    </Page>
  );
}

/** Instead of a page that needs to know who is logged in, when that is unknown. */
export function Unavailable() {
  return (
    <Page title="Not available">
      <p className="error" role="alert">
        The server cannot be reached.
      </p>
      <button
        type="button"
        onClick={() => {
          location.reload();
        }}
      >
        Try again
      </button>
    </Page>
  );
}
