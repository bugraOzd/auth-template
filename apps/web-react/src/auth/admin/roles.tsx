import { useState } from 'react';
import type { Role } from '../api/models';
import { useApi } from '../api/use-api';
import { LoadState } from '../ui/load-state';
import { Page } from '../ui/page';
import { RoleEditor } from './role-editor';

const ADMIN_ROLE = 'admin';

export function Roles() {
  const roles = useApi<Role[]>('/api/roles');
  const [editing, setEditing] = useState<{ role: Role | null } | null>(null);
  const list = roles.data;
  // The admin role always has every permission, so together they are all there are.
  const permissions = [...new Set(list?.flatMap((role) => role.permissions))].sort();
  return (
    <Page title="Roles">
      <LoadState result={roles} />
      {list && (
        <>
          <p>
            <button
              type="button"
              onClick={() => {
                setEditing({ role: null });
              }}
            >
              New role
            </button>
          </p>
          <div className="table" role="region" aria-label="Roles" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Description</th>
                  <th scope="col">Permissions</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((role) => (
                  <tr key={role.id}>
                    <th scope="row">{role.name}</th>
                    <td>{role.description ?? '–'}</td>
                    <td>{role.permissions.join(', ') || '–'}</td>
                    <td>
                      {role.name === ADMIN_ROLE ? (
                        'Cannot be changed'
                      ) : (
                        <button
                          type="button"
                          className="secondary"
                          aria-label={`Edit role ${role.name}`}
                          onClick={() => {
                            setEditing({ role });
                          }}
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editing && (
        <RoleEditor
          role={editing.role}
          permissions={permissions}
          onSaved={roles.reload}
          onClosed={() => {
            setEditing(null);
          }}
        />
      )}
    </Page>
  );
}
