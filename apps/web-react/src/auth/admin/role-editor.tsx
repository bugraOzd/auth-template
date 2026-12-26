import { useRef } from 'react';
import { api } from '../api/client';
import type { Role } from '../api/models';
import { CheckboxGroup } from '../forms/checkbox-group';
import { Form } from '../forms/form';
import { maxLength, requiredText, type Rule } from '../forms/rules';
import { TextField } from '../forms/text-field';
import { useApiForm } from '../forms/use-api-form';
import { session } from '../session/session';
import { Dialog } from '../ui/dialog';

interface Props {
  /** Null for a new role */
  role: Role | null;
  permissions: readonly string[];
  onSaved: () => void;
  onClosed: () => void;
}

const nameRule: Rule = (value) =>
  requiredText('Enter a name.', 50)(value) ??
  (/^[a-z][a-z0-9_-]*$/.test(value)
    ? undefined
    : 'Start with a lowercase letter. Then use lowercase letters, digits, - or _.');

/** Creates a role, or changes the permissions of an existing one. */
export function RoleEditor({ role, permissions, onSaved, onClosed }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useApiForm<{ name: string; description: string; permissions: readonly string[] }>({
    initial: { name: '', description: '', permissions: role?.permissions ?? [] },
    rules: role ? {} : { name: nameRule, description: maxLength(200) },
    save: async (values) => {
      if (role) {
        await api.put(`/api/roles/${role.id}/permissions`, { permissions: values.permissions });
      } else {
        const description = values.description.trim() || undefined;
        await api.post('/api/roles', { ...values, description });
      }
      onSaved();
      dialog.current?.close();
      // The own permissions may have changed.
      await session.load();
    },
  });
  return (
    <Dialog ref={dialog} heading={role ? `Edit role ${role.name}` : 'New role'} onClosed={onClosed}>
      <Form
        form={form}
        submit="Save"
        after={
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        }
      >
        {!role && (
          <>
            <TextField
              label="Name"
              hint="Lowercase letters, digits, - and _. It cannot be changed later."
              field={form.field('name')}
            />
            <TextField label="Description (optional)" field={form.field('description')} />
          </>
        )}
        <CheckboxGroup
          legend="Permissions"
          options={permissions.map((key) => ({ value: key, label: key }))}
          field={form.field('permissions')}
        />
      </Form>
    </Dialog>
  );
}
