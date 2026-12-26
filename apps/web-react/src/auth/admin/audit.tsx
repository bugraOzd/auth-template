import { useSearchParams } from 'react-router';
import type { AuditEntry, Page as PageOf } from '../api/models';
import { useApi } from '../api/use-api';
import { formatTime } from '../ui/format-date';
import { LoadState } from '../ui/load-state';
import { Page } from '../ui/page';
import { PAGE_SIZE, toPage } from '../ui/page-number';
import { Pager } from '../ui/pager';

const text = (value: string | string[]) =>
  Array.isArray(value) ? value.join(', ') || 'none' : value;

export function Audit() {
  const [query] = useSearchParams();
  const page = toPage(query.get('page'));
  const entries = useApi<PageOf<AuditEntry>>(
    `/api/audit?page=${String(page)}&pageSize=${String(PAGE_SIZE)}`,
  );
  const list = entries.data;
  return (
    <Page title="Audit log">
      <LoadState result={entries} />
      {list && (
        <>
          <div className="table" role="region" aria-label="Audit log" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Time (local)</th>
                  <th scope="col">Event</th>
                  <th scope="col">User ID</th>
                  <th scope="col">Details</th>
                  <th scope="col">IP</th>
                  <th scope="col">Browser</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatTime(entry.createdAt)}</td>
                    <td>{entry.event}</td>
                    <td className="small">{entry.userId ?? '–'}</td>
                    <td className="small">
                      {Object.entries(entry.metadata ?? {}).map(([key, value]) => (
                        <div key={key}>
                          {key}: {text(value)}
                        </div>
                      ))}
                    </td>
                    <td>{entry.ip ?? '–'}</td>
                    <td className="small">{entry.userAgent ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager total={list.total} />
        </>
      )}
    </Page>
  );
}
