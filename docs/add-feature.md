# Add a feature

This guide adds notes that only their owner can see: a table, three routes, tests and a page. The code below was added to a project made by the CLI, where lint, type checks, unit, API and browser tests and the build passed.

If only some users may use a route, read [Add a permission](add-permission.md) as well.

## 1. Add the table

In `apps/api/prisma/schema.prisma`, add the model, and `notes Note[]` to the model `User`:

```prisma
model Note {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @db.Uuid
  text      String
  createdAt DateTime @default(now()) @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}
```

With the database running, create and apply the migration, then update the client:

```bash
pnpm db:migrate --name notes
pnpm db:generate
```

`pnpm db:migrate` needs a terminal when it has to ask something, for example before adding a unique index. Without one, it stops with "the environment is non-interactive". Then write the migration to a file, read it, and apply it. Use the current time as the start of the folder's name:

```bash
pnpm --filter ./apps/api exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script --output prisma/migrations/20270131120000_notes/migration.sql
pnpm db:deploy
```

If Prisma offers to reset the database, stop. That deletes all data in it.

## 2. Add the routes

A feature is a folder in `apps/api/src`. `notes/notes.dto.ts` describes what goes in and out:

```ts
import { z } from 'zod';
import { idSchema } from '../common/id.dto.js';

export const saveNoteSchema = z.strictObject({ text: z.string().trim().min(1).max(1000) });
export type SaveNoteDto = z.infer<typeof saveNoteSchema>;

export const noteResponseSchema = z.strictObject({ id: idSchema, text: z.string() });
export type NoteResponse = z.infer<typeof noteResponseSchema>;
```

`notes/notes.service.ts`:

```ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { type Page, type PageQuery, toRange } from '../common/page.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { NoteResponse, SaveNoteDto } from './notes.dto.js';

const FIELDS = { id: true, text: true };

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, query: PageQuery): Promise<Page<NoteResponse>> {
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.note.findMany({
        ...toRange(query),
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: FIELDS,
      }),
      this.prisma.note.count({ where }),
    ]);
    return { items, total };
  }

  create(userId: string, { text }: SaveNoteDto): Promise<NoteResponse> {
    return this.prisma.note.create({ data: { userId, text }, select: FIELDS });
  }

  async update(userId: string, id: string, { text }: SaveNoteDto): Promise<NoteResponse> {
    // The user is part of the condition, so the note of someone else is "not found".
    const [note] = await this.prisma.note.updateManyAndReturn({
      where: { id, userId },
      data: { text },
      select: FIELDS,
    });
    if (!note) throw new NotFoundException();
    return note;
  }
}
```

**Every query contains the ID of the user.** The guards only check that someone is logged in. Without `userId` in the condition, everyone could change every note by its ID. Name the fields in `select`, so that a field that is added to the table later is not sent by accident.

`notes/notes.controller.ts`:

```ts
import { Body, Controller, Get, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOperation } from '@nestjs/swagger';
import type { Session } from '../auth/access-token.service.js';
import { CurrentSession } from '../auth/auth.decorators.js';
import { idSchema } from '../common/id.dto.js';
import { type Page, type PageQuery, pageQuerySchema, pageSchema } from '../common/page.dto.js';
import { validated } from '../common/zod-validation.pipe.js';
import { Answer } from '../docs/answer.decorator.js';
import {
  type NoteResponse,
  noteResponseSchema,
  type SaveNoteDto,
  saveNoteSchema,
} from './notes.dto.js';
import { NotesService } from './notes.service.js';

@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  @ApiOperation({ summary: 'List your notes, newest first' })
  @Answer(HttpStatus.OK, 'One page of notes', pageSchema(noteResponseSchema))
  list(
    @CurrentSession() { userId }: Session,
    @Query(validated(pageQuerySchema)) query: PageQuery,
  ): Promise<Page<NoteResponse>> {
    return this.notes.list(userId, query);
  }

  @Post()
  @ApiOperation({ summary: 'Write a note' })
  @Answer(HttpStatus.CREATED, 'The new note', noteResponseSchema)
  create(
    @CurrentSession() { userId }: Session,
    @Body(validated(saveNoteSchema)) body: SaveNoteDto,
  ): Promise<NoteResponse> {
    return this.notes.create(userId, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change one of your notes' })
  @Answer(HttpStatus.OK, 'The changed note', noteResponseSchema)
  @ApiNotFoundResponse({ description: 'You have no such note' })
  update(
    @CurrentSession() { userId }: Session,
    @Param('id', validated(idSchema)) id: string,
    @Body(validated(saveNoteSchema)) body: SaveNoteDto,
  ): Promise<NoteResponse> {
    return this.notes.update(userId, id, body);
  }
}
```

The user ID comes from the session, never from the request. `@ApiOperation()` and `@Answer()` describe the route in the API docs, and a test fails without them.

`notes/notes.module.ts`:

```ts
import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';

@Module({ controllers: [NotesController], providers: [NotesService] })
export class NotesModule {}
```

Add `NotesModule` to the `imports` in `apps/api/src/app.module.ts`.

## 3. Test it

A test fails until every route is listed with who can reach it, in `apps/api/test/support/routes.ts`:

```ts
'GET /notes': 'session',
'POST /notes': 'session',
'PATCH /notes/:id': 'session',
```

`apps/api/test/notes.e2e-spec.ts` checks the rest, above all that nobody can reach the notes of someone else:

```ts
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, it } from 'vitest';
import type { NoteResponse } from '../src/notes/notes.dto.js';
import { createApp } from './support/app.js';
import { ApiClient } from './support/client.js';

describe('notes', () => {
  let app: INestApplication<Server>;
  let api: ApiClient;

  beforeAll(async () => {
    app = await createApp();
    api = new ApiClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('need a session', async () => {
    await api.send('get', 'notes').expect(401);
    await api.send('post', 'notes', undefined, { text: 'Buy milk' }).expect(401);
  });

  it('can only be seen and changed by their owner', async () => {
    const [owner, other] = [await api.signUp(), await api.signUp()];
    const created = await api.send('post', 'notes', owner, { text: 'Buy milk' }).expect(201);
    const note = created.body as NoteResponse;

    await api.send('get', 'notes', owner).expect(200, { items: [note], total: 1 });
    await api.send('get', 'notes', other).expect(200, { items: [], total: 0 });
    await api.send('patch', `notes/${note.id}`, other, { text: 'Mine' }).expect(404);
    await api.send('patch', `notes/${note.id}`, owner, { text: 'Buy tea' }).expect(200);
  });

  it('refuse unknown fields', async () => {
    const user = await api.signUp();
    await api.send('post', 'notes', user, { text: 'Hi', userId: 'someone' }).expect(400);
  });
});
```

## 4. Add the page

The page has a form and a list. What the API refuses is shown at the field. Cookies, the CSRF header and a new session after a 401 need no code here. The list shows the first 20 notes. For more, send `?page=2`.

### Angular

In `apps/web/src/app/api/models.ts`:

```ts
export interface Note {
  id: string;
  text: string;
}
```

`apps/web/src/app/notes/notes.ts`:

```ts
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../api/error-message';
import type { Note } from '../api/models';
import { apiForm } from '../forms/api-form';
import { SubmitButton } from '../forms/submit-button';
import { TextField } from '../forms/text-field';

@Component({
  selector: 'app-notes',
  imports: [FormRoot, SubmitButton, TextField],
  template: `
    <h1>Notes</h1>
    <form [formRoot]="form">
      <app-text-field label="New note" [field]="form.text" />
      <app-submit-button>Save</app-submit-button>
    </form>
    @if (notes.hasValue()) {
      <ul>
        @for (note of notes.value().items; track note.id) {
          <li>{{ note.text }}</li>
        } @empty {
          <li>No notes yet.</li>
        }
      </ul>
    } @else if (notes.error()) {
      <p class="error" role="alert">{{ message(notes.error()) }}</p>
    }
  `,
})
export class Notes {
  private readonly http = inject(HttpClient);
  protected readonly message = errorMessage;
  protected readonly notes = httpResource<{ items: Note[] }>(() => '/api/notes');

  protected readonly form = apiForm(
    signal({ text: '' }),
    (path) => {
      required(path.text, { message: 'Write something.' });
    },
    async (value) => {
      await firstValueFrom(this.http.post('/api/notes', value));
      this.form().reset({ text: '' });
      this.notes.reload();
    },
  );
}
```

In `apps/web/src/app/app.routes.ts`, before `forbidden`:

```ts
{
  path: 'notes',
  title: 'Notes',
  canActivate: [authGuard],
  loadComponent: () => import('./notes/notes').then((m) => m.Notes),
},
```

Then add a link to it, for example in `apps/web/src/app/home/home.ts`.

### React

`apps/web-react/src/notes.tsx`:

```tsx
import { api, errorMessage, Form, Page, required, TextField, useApi, useApiForm } from './auth';

interface Note {
  id: string;
  text: string;
}

export function Notes() {
  const notes = useApi<{ items: Note[] }>('/api/notes');
  const form = useApiForm({
    initial: { text: '' },
    rules: { text: required('Write something.') },
    save: async (values, reset) => {
      await api.post('/api/notes', values);
      reset();
      notes.reload();
    },
  });
  return (
    <Page title="Notes">
      <Form form={form} submit="Save">
        <TextField label="New note" field={form.field('text')} />
      </Form>
      {notes.error !== undefined && (
        <p className="error" role="alert">
          {errorMessage(notes.error)}
        </p>
      )}
      <ul>
        {notes.data?.items.map((note) => (
          <li key={note.id}>{note.text}</li>
        ))}
        {notes.data?.items.length === 0 && <li>No notes yet.</li>}
      </ul>
    </Page>
  );
}
```

In `apps/web-react/src/app.tsx`, add it to `routes`:

```tsx
{
  path: '/notes',
  element: (
    <RequireLogin>
      <Notes />
    </RequireLogin>
  ),
},
```

Then add a link to it, for example in `apps/web-react/src/home.tsx`.
