import { Link } from 'react-router';
import { usePageTitle, useSession } from './auth';

/** The first page after the login. Replace it with your application. */
export function Home() {
  usePageTitle('Home');
  const { user } = useSession();
  return (
    <div className="home">
      <h1>Welcome, {user?.displayName}</h1>
      <p>You are logged in as {user?.email}. Your application starts here.</p>
      <p>
        <Link to="/profile">Go to your profile</Link>
      </p>
    </div>
  );
}
