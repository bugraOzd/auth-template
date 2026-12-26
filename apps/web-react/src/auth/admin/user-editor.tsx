import { useRef } from 'react';
import { api } from '../api/client';
import type { Role, UserDetails } from '../api/models';
import { CheckboxGroup } from '../forms/checkbox-group';
import { Form } from '../forms/form';
import { requiredText } from '../forms/rules';
import { TextField } from '../forms/text-field';
import { useApiForm } from '../forms/use-api-form';
import { session } from '../session/session';
import { useSession } from '../session/use-session';
import { Dialog } from '../ui/dialog';

/** Every user has it, so it cannot be given or taken away. */
const DEFAULT_ROLE = 'user';

const haveSameItems = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item) => b.includes(item));

interface Values {
  displayName: string;
  isActive: boolean;
  roleIds: readonly string[];
}

interface Props {
  user: UserDetails;
  roles: readonly Role[];
  /** Something was saved. */
  onSaved: () => void;
  onClosed: () => void;
}

export function UserEditor({ user, roles, onSaved, onClosed }: Props) {
  const { can } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  /** What the API has now. The two parts are saved one after the other, and one can fail. */
  const current = useRef(user);
  const form = useApiForm<Values>({
    initial: {
      displayName: user.displayName,
      isActive: user.isActive,
      roleIds: user.roles.map(({ id }) => id),
    },
    rules: { displayName: requiredText('Enter a name.', 100) },
    save: async ({ displayName, isActive, roleIds }) => {
      const before = current.current;
      if (displayName !== before.displayName || isActive !== before.isActive) {
        const body = { displayName, isActive };
        current.current = await api.patch<UserDetails>(`/api/users/${user.id}`, body);
        onSaved();
      }
      const roleIdsBefore = before.roles.map(({ id }) => id);
      if (!haveSameItems(roleIds, roleIdsBefore)) {
        current.current = await api.put<UserDetails>(`/api/users/${user.id}/roles`, { roleIds });
        onSaved();
      }
      dialog.current?.close();
      // The own name or permissions may have changed.
      if (user.id === session.getState().user?.id) await session.load();
    },
  });
  const active = form.field('isActive');

  return (
    <Dialog ref={dialog} heading={`Edit ${user.email}`} onClosed={onClosed}>
      <Form
        form={form}
        submit="Save"
        after={
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        }
      >
        {can('users:write') && (
          <>
            <TextField label="Name" field={form.field('displayName')} />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={active.value}
                onChange={(event) => {
                  active.onChange(event.target.checked);
                }}
              />
              Active
            </label>
            <p className="hint">An inactive user is logged out at once and cannot log in.</p>
          </>
        )}
        {can('roles:manage') && (
          <CheckboxGroup
            legend="Roles"
            hint={user.emailVerified ? undefined : 'Roles can be added once the email is verified.'}
            options={roles
              .filter(({ name }) => name !== DEFAULT_ROLE)
              .map(({ id, name }) => ({ value: id, label: name }))}
            field={form.field('roleIds')}
          />
        )}
      </Form>
    </Dialog>
  );
}
