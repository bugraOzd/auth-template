import { SetMetadata } from '@nestjs/common';
import type { Permission } from './permissions.js';

export const REQUIRED_PERMISSIONS = 'requiredPermissions';
export const REQUIRED_ROLES = 'requiredRoles';

type AtLeastOne<T> = [T, ...T[]];

/**
 * The user needs all of these permissions. On a class it covers every route, and a decorator on
 * a method adds to it instead of replacing it.
 */
export const RequirePermissions = (...permissions: AtLeastOne<Permission>) =>
  SetMetadata(REQUIRED_PERMISSIONS, permissions);

/**
 * The user needs one of these roles. Prefer @RequirePermissions(): roles can be changed while the
 * application runs, and only the admin role is protected from being handed out by non-admins.
 */
export const Roles = (...roles: AtLeastOne<string>) => SetMetadata(REQUIRED_ROLES, roles);
