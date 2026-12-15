# Document stores

A document store keeps JSON documents, each under an id, in the shape the store declares. Use
one for data that you read and write whole, by its id: a user's preferences, a draft form, a
poll with its options, and the files of your project. This page shows how to declare a store,
read and write its documents in a process, keep files in it, and read them from an app.

## Before you begin

- A project to work in: see the [Quickstart](../../get-started/quickstart.md).
- When to choose a store rather than a table: see [Tables and document stores](README.md).

## Declare a store

Create a file in the `documents/` folder, one file per store. `cn generate document preferences`
writes a starting point in `documents/preferences.document.ts`.

```ts
// documents/preferences.document.ts
import { d, defineDocument, type InferDocument } from '@codenotch/orm';

export const Preferences = defineDocument({
    name: 'preferences',
    shape: {
        Theme: d.enum(['light', 'dark']),
        Language: d.string(),
        Favorites: d.array(d.uuid()),
        Notifications: d.object({ Email: d.boolean(), Push: d.boolean() }),
        LastSeenAt: d.datetime().nullable(),
    },
});

export type IPreferences = InferDocument<typeof Preferences>;
```

| Option | What it does |
| --- | --- |
| `name` | The store's exact name: letters, digits and `_`, not starting with a digit |
| `shape` | The keys of every document, each built with `d` |
| `accessPolicy` | Who besides your own processes may read the store. See [Who can read a store](#who-can-read-a-store) |
| `signals: true` | The store announces every change of a document. See [React to data changes](change-signals.md) |
| `audit: true` | Every write is recorded in the runtime's audit trail: who, which document, when, never the values |
| `retention: { days: 30 }` | A document is deleted once 30 days have passed since its last write. `days` is a whole number, 1 or more. See [How long rows live](tables.md#how-long-rows-live) |

Export the document type, as the last line does: the CLI uses it to type `ctx.docs.preferences`
in your processes and `cn.docs.preferences` in your apps.

## The shape

| Builder | A value that is | Type in TypeScript |
| --- | --- | --- |
| `d.string()` | Any text | `string` |
| `d.email()` | An email address | `string` |
| `d.uuid()` | A UUID | `string` |
| `d.date()` | An ISO date, `'2026-10-22'` | `string` |
| `d.datetime()` | An ISO date and time with `Z` or an offset, `'2026-10-22T09:30:00Z'` | `string` |
| `d.int()` | A JSON number without a fractional part | `number` |
| `d.number()` | A JSON number | `number` |
| `d.boolean()` | `true` or `false` | `boolean` |
| `d.enum([...])` | One of the listed texts | the union of the texts |
| `d.object({ … })` | A nested object, with its own keys | an object type |
| `d.array(item)` | A list whose every element is built by `item` | an array type |
| `d.json()` | Any JSON value, not checked | `unknown` |

Each builder takes one option, `.nullable()`. The rules of a shape:

- Every key is required, unless it is `.nullable()`. A nullable key accepts `null`, and may also
  be missing.
- Objects are closed: a key the shape does not declare is refused, at the root and in every
  nested object. `d.json()` is the only open part.
- There is no decimal: a JSON number cannot keep an amount exact. Store money as a `d.string()`,
  such as `'40.00'`.
- A shape has no key, no unique value, no default and no relation. To point at another record,
  store its id.
- `Id`, `CreatedAt` and `UpdatedAt` are reserved at the root: never declare them.
- Shapes are built with `d`, tables with `p`: the two do not mix.

`cn validate` and `cn project compile` check every declaration before anything is deployed. A
store whose name is not written in place or is declared twice, whatever the case, a reserved
key, a builder that is not one of `d`, or a shape they cannot read from your sources fails the
compile, with the file and the line.

## Read and write in a process

```ts
// processes/save-preferences.process.ts
import { process } from '@codenotch/process';
import { Preferences } from '../documents/preferences.document';

export const savePreferences = process({
    id: 'SavePreferences',
    auth: { scope: 'external' },
    run: async (ctx, input: { theme: 'light' | 'dark'; favorite?: string }): Promise<void> => {
        const preferences = ctx.doc(Preferences);
        const current = await preferences.read(ctx.user.id);

        if (current === null) {
            await preferences.write(ctx.user.id, {
                Theme: input.theme,
                Language: 'en',
                Favorites: [],
                Notifications: { Email: true, Push: false },
                LastSeenAt: null,
            });
        } else {
            await preferences.write(ctx.user.id, { Theme: input.theme });
        }

        if (input.favorite !== undefined) {
            await preferences.patch(ctx.user.id, [{ op: 'add', path: '/Favorites/-', value: input.favorite }]);
        }
    },
});
```

| Method | What it does |
| --- | --- |
| `read(id)` | The document, with the id it is stored under as `Id`, or `null` |
| `require(id)` | The same, or throws a `NotFoundError` |
| `write(id, data, options?)` | Creates the document, or merges `data` into it at the top level |
| `patch(id, ops, options?)` | Applies JSON Patch operations: `add`, `remove`, `replace`, `move`, `copy` and `test`, at any depth |
| `delete(id, options?)` | Deletes the document |

- An id is any text, and it is lower-cased: `Poll-1` and `poll-1` are the same document.
- `write` merges at the top level: a nested object you pass replaces the stored one whole, so
  pass it complete. `patch` reaches inside objects and arrays.
- `null` stores a `null` under the key. To remove a key, use a `patch` with `remove`.
- `ctx.docs.preferences` reaches the same store by its name, typed by the generated types.
  `ctx.doc('preferences')` reaches it untyped.
- Each write is a step of the run, and it stays when the run fails later. Pass
  `{ undoOnFailure: true }` as `options` to have it undone if the run fails. See [Handle errors
  and compensate](../processes/errors.md#undo-a-write-when-the-run-fails).

## What a write must fit

The runtime checks every write against the shape, on the document the write produces. A write
that does not fit throws a `ProcessError` with the code `datastore.writeRejected`, which names
each problem with its path, and nothing is written:

```text
/Favorites/2: expected string, got number 3
/Extra: not declared
/Theme: required
```

Reads are not checked: a document written under an older shape is returned as it is.

## When the shape changes

A deployment stores the new shape, and changes no document. Each document meets the new shape
at its next write, which must then fit it:

- Make a new key `.nullable()`, so that the older documents can still be written without it.
- When you remove or rename a key, an older document that still holds it is refused at its next
  `write` (`/OldKey: not declared`). Remove the key with a `patch` `remove`, or rename it with a
  `move`, in a process.

## Keep files in a store

A project keeps its files, such as the receipts of its expenses, in a document store: the
bytes as base64 text under a `d.string()` key, with the file's name and content type beside
them. The `objectStorage` connector is for storage that exists outside Codenotch: see
[Connectors](../integrations/README.md#store-a-file-in-a-bucket).

```ts
// documents/receipts.document.ts
import { d, defineDocument, type InferDocument } from '@codenotch/orm';

export const Receipts = defineDocument({
    name: 'receipts',
    shape: {
        FileName: d.string(),
        ContentType: d.string(),
        Content: d.string(),
    },
});

export type IReceipts = InferDocument<typeof Receipts>;
```

A process writes a file as it writes any document. An app sends the content already in
base64; in a process, `base64.encode(bytes)` from `@codenotch/process` gives it. A route serves
the file back with `ctx.respond`:

```ts
// processes/download-receipt.process.ts
import { api, base64, process } from '@codenotch/process';
import { Receipts } from '../documents/receipts.document';

export const downloadReceipt = process({
    id: 'DownloadReceipt',
    description: 'Downloads the receipt of an expense',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/receipts/{id}'),
    run: async (ctx, input: { id: string }): Promise<void> => {
        const receipt = await ctx.doc(Receipts).require(input.id);
        await ctx.respond(200, {
            bytes: base64.decode(receipt.Content),
            contentType: receipt.ContentType,
            filename: receipt.FileName,
        });
    },
});
```

An answer carries at most 1 MB of bytes. See [Requests, responses and
errors](../project-api/requests-and-responses.md#choose-the-format-of-the-answer).

## Who can read a store

Your own processes always read and write the store. Everyone else gets nothing until the
store's `accessPolicy` says otherwise. It is written as a table's, with the same audiences and
actions, but without `maxCount`: see [Control who can read your data](access-policies.md). A
store without a policy makes the deployment print a warning. A policy the compile cannot read
from your sources fails the compile, since the store would otherwise refuse everyone; a policy
imported from another file of the project, with a relative path, is read.

Nothing can grant one document to one user: give each audience `all` or `none`.

## Read a store from an app

An app reads a store with `cn.doc(Preferences).read(id)`, or `cn.docs.preferences.read(id)` by
its name, and lists its documents a page at a time with `list({ take, skip })`. It reads with
the rights of its visitor, and never writes: it starts a process that writes. See [Build a
React app](../apps/react.md).

## What a store does not do

- No queries: you read one document by its id. There is no filter, sort or count over the
  documents of a store. When you need them, use a [table](tables.md).
- No relations: nest the data, or keep the id of the other record.

## Next steps

- [React to data changes](change-signals.md): wait for a document to change.
- [Control who can read your data](access-policies.md): open the store to your apps.
- [Tables and queries](../../reference/orm.md#document-store-builders): the builders in one place.
