import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Page as PageOf, Role, UserDetails } from '../api/models';
import { useApi } from '../api/use-api';
import { useSession } from '../session/use-session';
import { formatDate } from '../ui/format-date';
import { LoadState } from '../ui/load-state';
import { Page } from '../ui/page';
import { PAGE_SIZE, toPage } from '../ui/page-number';
import { Pager } from '../ui/pager';
import { UserEditor } from './user-editor';

export function Users() {
  const { can } = useSession();
  const [query] = useSearchParams();
  const page = toPage(query.get('page'));
  const users = useApi<PageOf<UserDetails>>(
    `/api/users?page=${String(page)}&pageSize=${String(PAGE_SIZE)}`,
  );
  const canManageRoles = can('roles:manage');
  const canEdit = canManageRoles || can('users:write');
  const roles = useApi<Role[]>(canManageRoles ? '/api/roles' : null);
  const [editing, setEditing] = useState<UserDetails | null>(null);
  const list = users.data;
  return (
    <Page title="Users">
      <LoadState result={users} />
      {list && (
        <>
          <div className="table" role="region" aria-label="Users" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Name</th>
                  <th scope="col">Status</th>
                  <th scope="col">Roles</th>
                  <th scope="col">Created</th>
                  {canEdit && <th scope="col">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {list.items.map((user) => (
                  <tr key={user.id}>
                    <th scope="row">{user.email}</th>
                    <td>{user.displayName}</td>
                    <td>
                      {user.isActive ? 'Active' : 'Inactive'}
                      {!user.emailVerified && ', email not verified'}
                    </td>
                    <td>{user.roles.map(({ name }) => name).join(', ') || '–'}</td>
                    <td>{formatDate(user.createdAt)}</td>
                    {canEdit && (
                      <td>
                        <button
                          type="button"
                          className="secondary"
                          aria-label={`Edit ${user.email}`}
                          onClick={() => {
                            setEditing(user);
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager total={list.total} />
        </>
      )}
      {editing && (
        <UserEditor
          user={editing}
          roles={roles.data ?? []}
          onSaved={users.reload}
          onClosed={() => {
            setEditing(null);
          }}
        />
      )}
    </Page>
  );
}
