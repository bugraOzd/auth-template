/** What the API answers. Keep in step with the DTOs in `apps/api/src`. */

export interface User {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

/** `GET /api/auth/me` */
export interface Me extends User {
  hasPassword: boolean;
  linkedProviders: string[];
  permissions: string[];
}

export type Permission = 'users:read' | 'users:write' | 'roles:manage' | 'audit:read';

export interface UserDetails extends User {
  isActive: boolean;
  createdAt: string;
  roles: { id: string; name: string }[];
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface AuditEntry {
  id: string;
  userId: string | null;
  event: string;
  ip: string | null;
  userAgent: string | null;
  metadata: Record<string, string | string[]> | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
}
