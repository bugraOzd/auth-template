import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useRoutes } from 'react-router';
import {
  APP_NAME,
  authRoutes,
  errorMessage,
  HasPermission,
  NotFound,
  RequireLogin,
  session,
  useSession,
} from './auth';
import { ColorSchemeSetting } from './color-scheme-setting';
import { Home } from './home';

const routes = [
  {
    path: '/',
    element: (
      <RequireLogin>
        <Home />
      </RequireLogin>
    ),
  },
  ...authRoutes,
  { path: '*', element: <NotFound /> },
];

export function App() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const page = useRoutes(routes);
  const main = useRef<HTMLElement>(null);
  const [logoutError, setLogoutError] = useState('');

  // Without this, keyboard and screen reader users stay at the link they followed. A change behind
  // the "?", such as another page of a list, keeps the focus.
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    main.current?.focus();
  }, [pathname]);

  const skipToContent = (event: MouseEvent) => {
    // The link alone would change the address.
    event.preventDefault();
    main.current?.focus();
  };

  const logout = async () => {
    setLogoutError('');
    try {
      await session.logout();
      await navigate('/login');
    } catch (error) {
      setLogoutError(errorMessage(error));
    }
  };

  return (
    <>
      <a className="skip" href="#main" onClick={skipToContent}>
        Skip to content
      </a>
      <header>
        <Link to="/" className="brand">
          <img src="/theme/logo.svg" alt="" />
          {APP_NAME}
        </Link>
        {user && (
          <nav aria-label="Main">
            <NavLink to="/profile">Profile</NavLink>
            <HasPermission permission="users:read">
              <NavLink to="/admin/users">Users</NavLink>
            </HasPermission>
            <HasPermission permission="roles:manage">
              <NavLink to="/admin/roles">Roles</NavLink>
            </HasPermission>
            <HasPermission permission="audit:read">
              <NavLink to="/admin/audit">Audit log</NavLink>
            </HasPermission>
            <button type="button" onClick={() => void logout()}>
              Log out
            </button>
          </nav>
        )}
      </header>
      <div role="alert">
        {logoutError && <p className="banner">You are still logged in. {logoutError}</p>}
      </div>
      <main ref={main} id="main" tabIndex={-1}>
        {page}
      </main>
      <footer>
        <ColorSchemeSetting />
      </footer>
    </>
  );
}
