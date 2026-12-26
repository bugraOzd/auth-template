import { httpResource } from '@angular/common/http';
import { Component, computed, signal } from '@angular/core';
import type { Role } from '../api/models';
import { latestValue } from '../ui/latest-value';
import { LoadState } from '../ui/load-state';
import { RoleEditor } from './role-editor';

const ADMIN_ROLE = 'admin';

@Component({
  selector: 'app-roles',
  imports: [LoadState, RoleEditor],
  template: `
    <h1>Roles</h1>
    <app-load-state [resource]="roles" />
    @if (list(); as list) {
      <p><button type="button" (click)="editing.set({ role: null })">New role</button></p>
      <div class="table" role="region" aria-label="Roles" tabindex="0">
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
            @for (role of list; track role.id) {
              <tr>
                <th scope="row">{{ role.name }}</th>
                <td>{{ role.description ?? '–' }}</td>
                <td>{{ role.permissions.join(', ') || '–' }}</td>
                <td>
                  @if (role.name === adminRole) {
                    Cannot be changed
                  } @else {
                    <button
                      type="button"
                      class="secondary"
                      [attr.aria-label]="'Edit role ' + role.name"
                      (click)="editing.set({ role })"
                    >
                      Edit
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    @if (editing(); as editing) {
      <app-role-editor
        [role]="editing.role"
        [permissions]="permissions()"
        (saved)="roles.reload()"
        (closed)="close()"
      />
    }
  `,
})
export class Roles {
  protected readonly adminRole = ADMIN_ROLE;
  protected readonly roles = httpResource<Role[]>(() => '/api/roles');
  protected readonly list = latestValue(this.roles);
  /** The admin role always has every permission, so together they are all there are. */
  protected readonly permissions = computed(() =>
    [...new Set(this.list()?.flatMap(({ permissions }) => permissions))].sort(),
  );
  protected readonly editing = signal<{ role: Role | null } | null>(null);

  protected close(): void {
    this.editing.set(null);
  }
}
