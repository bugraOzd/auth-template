# Add a permission

A permission is a name like `invoices:read`. The code defines which ones exist, the database stores which role has which. This guide adds `invoices:read` and protects a route with it.

## 1. Name it

Add it to the list in `apps/api/src/roles/permissions.ts`:

```ts
export const PERMISSIONS = [
  'users:read',
  'users:write',
  'roles:manage',
  'audit:read',
  'invoices:read',
] as const;
```

The web app has a type with the same names, in its `api/models.ts`:

```ts
export type Permission =
  'users:read' | 'users:write' | 'roles:manage' | 'audit:read' | 'invoices:read';
```

## 2. Protect the route

```ts
@Controller('invoices')
export class InvoicesController {
  @RequirePermissions('invoices:read')
  @Get()
  @ApiOperation({ summary: 'List all invoices' })
  @Answer(HttpStatus.OK, 'All invoices', invoicesSchema)
  list() { … }
}
```

A misspelled name does not compile. A route without `@RequirePermissions()` is open to **every logged-in user**, not to nobody. `@ApiOperation()` and `@Answer()` describe the route in the API docs, and a test fails without them.

## 3. Tell the tests

The route inventory fails until the new route is listed in `apps/api/test/support/routes.ts`:

```ts
'GET /invoices': 'invoices:read',
```

Also add the route to `ADMIN_ROUTES` in `apps/api/test/access-control.e2e-spec.ts`. That tests the answers 401 and 403, and that the permission is enough.

## 4. Add it to the database

The seed adds new permissions and gives them to the `admin` role. It leaves all other roles alone.

- With Docker Compose: `docker compose restart api`. The seed is part of every start.
- Without: `pnpm build && pnpm db:seed`.
- In production: the `migrate` step, see [deployment](deployment.md).

To give it to other roles, use the page "Roles" in the web app or `PUT /api/roles/:id/permissions`.

## 5. Use it in the web app

A guard refuses the page, and the link to it is only shown to users with the permission. Both only decide what to show. The API decides what is allowed.

### Angular

```ts
{ path: 'invoices', canActivate: [requirePermission('invoices:read')], … }
```

```html
<a *appHasPermission="'invoices:read'" routerLink="/invoices">Invoices</a>
```

### React

```tsx
{
  path: '/invoices',
  element: (
    <RequirePermission permission="invoices:read">
      <Invoices />
    </RequirePermission>
  ),
}
```

```tsx
<HasPermission permission="invoices:read">
  <NavLink to="/invoices">Invoices</NavLink>
</HasPermission>
```

## Removing or renaming one

The seed never deletes anything. Remove the name from the code, then delete its row from the table `Permission` in a migration. For a new name, update the row in a migration instead, so that roles keep it.
