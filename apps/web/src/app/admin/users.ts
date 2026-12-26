import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import type { Page, Role, UserDetails } from '../api/models';
import { Session } from '../session/session';
import { latestValue } from '../ui/latest-value';
import { LoadState } from '../ui/load-state';
import { PAGE_SIZE, Pager, toPage } from '../ui/pager';
import { UserEditor } from './user-editor';

@Component({
  selector: 'app-users',
  imports: [DatePipe, LoadState, Pager, UserEditor],
  template: `
    <h1>Users</h1>
    <app-load-state [resource]="users" />
    @if (list(); as list) {
      <div class="table" role="region" aria-label="Users" tabindex="0">
        <table>
          <thead>
            <tr>
              <th scope="col">Email</th>
              <th scope="col">Name</th>
              <th scope="col">Status</th>
              <th scope="col">Roles</th>
              <th scope="col">Created</th>
              @if (canEdit()) {
                <th scope="col">Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (user of list.items; track user.id) {
              <tr>
                <th scope="row">{{ user.email }}</th>
                <td>{{ user.displayName }}</td>
                <td>
                  {{ user.isActive ? 'Active' : 'Inactive'
                  }}{{ user.emailVerified ? '' : ', email not verified' }}
                </td>
                <td>{{ roleNames(user) }}</td>
                <td>{{ user.createdAt | date: 'yyyy-MM-dd' }}</td>
                @if (canEdit()) {
                  <td>
                    <button
                      type="button"
                      class="secondary"
                      [attr.aria-label]="'Edit ' + user.email"
                      (click)="editing.set(user)"
                    >
                      Edit
                    </button>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()" [total]="list.total" />
    }
    @if (editing(); as user) {
      <app-user-editor
        [user]="user"
        [roles]="roles()"
        (saved)="users.reload()"
        (closed)="editing.set(null)"
      />
    }
  `,
})
export class Users {
  /** From the address. */
  readonly page = input(1, { transform: toPage });

  private readonly session = inject(Session);
  protected readonly users = httpResource<Page<UserDetails>>(() => ({
    url: '/api/users',
    params: { page: this.page(), pageSize: PAGE_SIZE },
  }));
  protected readonly list = latestValue(this.users);
  protected readonly editing = signal<UserDetails | null>(null);

  private readonly canManageRoles = computed(() => this.session.can('roles:manage'));
  protected readonly canEdit = computed(
    () => this.canManageRoles() || this.session.can('users:write'),
  );
  private readonly rolesResource = httpResource<Role[]>(() =>
    this.canManageRoles() ? '/api/roles' : undefined,
  );
  protected readonly roles = computed(() =>
    this.rolesResource.hasValue() ? this.rolesResource.value() : [],
  );

  protected roleNames({ roles }: UserDetails): string {
    return roles.map(({ name }) => name).join(', ') || '–';
  }
}
