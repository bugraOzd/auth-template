import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import { FormField, FormRoot, hidden, maxLength, pattern } from '@angular/forms/signals';
import { firstValueFrom, type Observable } from 'rxjs';
import type { Role } from '../api/models';
import { apiForm } from '../forms/api-form';
import { CheckboxGroup } from '../forms/checkbox-group';
import { requiredText } from '../forms/rules';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';
import { Session } from '../session/session';
import { Dialog } from '../ui/dialog';

interface Values {
  name: string;
  description: string;
  permissions: readonly string[];
}

/** Creates a role, or changes the permissions of an existing one. */
@Component({
  selector: 'app-role-editor',
  imports: [CheckboxGroup, Dialog, FormField, FormRoot, SubmitButton, TextField],
  template: `
    <app-dialog
      [heading]="role() ? 'Edit role ' + role()?.name : 'New role'"
      (closed)="closed.emit()"
    >
      <form [formRoot]="form">
        @if (!role()) {
          <app-text-field
            label="Name"
            hint="Lowercase letters, digits, - and _. It cannot be changed later."
            [field]="form.name"
          />
          <app-text-field label="Description (optional)" [field]="form.description" />
        }
        <app-checkbox-group
          legend="Permissions"
          [options]="options()"
          [formField]="form.permissions"
        />
        <app-submit-button>Save</app-submit-button>
        <button type="button" class="secondary" (click)="dialog().close()">Cancel</button>
      </form>
    </app-dialog>
  `,
})
export class RoleEditor {
  /** Null for a new role. */
  readonly role = input.required<Role | null>();
  readonly permissions = input.required<readonly string[]>();
  readonly saved = output();
  readonly closed = output();

  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  protected readonly dialog = viewChild.required(Dialog);
  protected readonly options = computed(() =>
    this.permissions().map((key) => ({ value: key, label: key })),
  );

  protected readonly form = apiForm(
    linkedSignal<Values>(() => ({
      name: '',
      description: '',
      permissions: this.role()?.permissions ?? [],
    })),
    (path) => {
      hidden(path.name, { when: () => this.role() !== null });
      requiredText(path.name, 'Enter a name.');
      maxLength(path.name, 50, { message: 'Use at most 50 characters.' });
      pattern(path.name, /^[a-z][a-z0-9_-]*$/, {
        message: 'Start with a lowercase letter. Then use lowercase letters, digits, - or _.',
      });
      maxLength(path.description, 200, { message: 'Use at most 200 characters.' });
    },
    async (values) => {
      await firstValueFrom(this.request(values));
      this.saved.emit();
      this.dialog().close();
      // The own permissions may have changed.
      await this.session.load();
    },
  );

  private request({ name, description, permissions }: Values): Observable<unknown> {
    const role = this.role();
    if (role) return this.http.put(`/api/roles/${role.id}/permissions`, { permissions });
    return this.http.post('/api/roles', {
      name,
      description: description.trim() || undefined,
      permissions,
    });
  }
}
