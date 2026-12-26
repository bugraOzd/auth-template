import { Link, useSearchParams } from 'react-router';
import { PAGE_SIZE, toPage } from './page-number';

/** Links to the other pages of a list. The page is in the URL, so "back" works. */
export function Pager({ total }: { total: number }) {
  const [query] = useSearchParams();
  const page = toPage(query.get('page'));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 && <Link to={`?page=${String(page - 1)}`}>Previous</Link>}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages && <Link to={`?page=${String(page + 1)}`}>Next</Link>}
    </nav>
  );
}
