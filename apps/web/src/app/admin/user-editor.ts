import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import { FormField, FormRoot, maxLength } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import type { Role, UserDetails } from '../api/models';
import { apiForm } from '../forms/api-form';
import { CheckboxGroup } from '../forms/checkbox-group';
import { requiredText } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { Session } from '../session/session';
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

@Component({
  selector: 'app-user-editor',
  imports: [CheckboxGroup, Dialog, FormField, FormRoot, SubmitButton, TextField],
  template: `
    <app-dialog [heading]="'Edit ' + user().email" (closed)="closed.emit()">
      <form [formRoot]="form">
        @if (canWrite()) {
          <app-text-field label="Name" [field]="form.displayName" />
          <label class="checkbox">
            <input type="checkbox" [formField]="form.isActive" />
            Active
          </label>
          <p class="hint">An inactive user is logged out at once and cannot log in.</p>
        }
        @if (canManageRoles()) {
          <app-checkbox-group
            legend="Roles"
            [hint]="user().emailVerified ? '' : 'Roles can be added once the email is verified.'"
            [options]="roleOptions()"
            [formField]="form.roleIds"
          />
        }
        <app-submit-button>Save</app-submit-button>
        <button type="button" class="secondary" (click)="dialog().close()">Cancel</button>
      </form>
    </app-dialog>
  `,
})
export class UserEditor {
  readonly user = input.required<UserDetails>();
  readonly roles = input.required<readonly Role[]>();
  /** Something was saved. */
  readonly saved = output();
  readonly closed = output();

  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  protected readonly dialog = viewChild.required(Dialog);
  protected readonly canWrite = computed(() => this.session.can('users:write'));
  protected readonly canManageRoles = computed(() => this.session.can('roles:manage'));
  protected readonly roleOptions = computed(() =>
    this.roles()
      .filter(({ name }) => name !== DEFAULT_ROLE)
      .map(({ id, name }) => ({ value: id, label: name })),
  );

  /** What the API has now. The two parts are saved one after the other, and one can fail. */
  private readonly current = linkedSignal(() => this.user());
  protected readonly form = apiForm(
    linkedSignal<Values>(() => {
      const { displayName, isActive, roles } = this.user();
      return { displayName, isActive, roleIds: roles.map(({ id }) => id) };
    }),
    (path) => {
      requiredText(path.displayName, 'Enter a name.');
      maxLength(path.displayName, 100, { message: 'Use at most 100 characters.' });
    },
    (values) => this.save(values),
  );

  private async save({ displayName, isActive, roleIds }: Values): Promise<void> {
    const url = `/api/users/${this.user().id}`;
    const before = this.current();
    if (displayName !== before.displayName || isActive !== before.isActive) {
      const body = { displayName, isActive };
      this.current.set(await firstValueFrom(this.http.patch<UserDetails>(url, body)));
      this.saved.emit();
    }
    const roleIdsBefore = before.roles.map(({ id }) => id);
    if (!haveSameItems(roleIds, roleIdsBefore)) {
      this.current.set(
        await firstValueFrom(this.http.put<UserDetails>(`${url}/roles`, { roleIds })),
      );
      this.saved.emit();
    }
    this.dialog().close();
    // The own name or permissions may have changed.
    if (this.user().id === this.session.userId()) await this.session.load();
  }
}
