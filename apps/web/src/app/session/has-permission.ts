import {
  computed,
  Directive,
  effect,
  inject,
  input,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import type { Permission } from '../api/models';
import { Session } from './session';

/**
 * Shows an element only to users with a permission: `<a *appHasPermission="'users:read'">`. This
 * keeps the page tidy and protects nothing. The API has to check the permission as well.
 */
@Directive({ selector: '[appHasPermission]' })
export class HasPermission {
  readonly appHasPermission = input.required<Permission>();

  constructor() {
    const session = inject(Session);
    const template = inject<TemplateRef<unknown>>(TemplateRef);
    const container = inject(ViewContainerRef);
    const allowed = computed(() => session.can(this.appHasPermission()));
    effect(() => {
      container.clear();
      if (allowed()) container.createEmbeddedView(template);
    });
  }
}
