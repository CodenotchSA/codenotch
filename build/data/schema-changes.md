# Change a table safely

When you change a table's declaration, the next deployment changes the database to match it.
What only adds, such as a new column, happens on its own. A rename, a removal or a smaller type
is recorded first in the project's schema history, and a change that loses data must also be
allowed by the deployment. This page shows what each change needs, and what to do when
someone changed the database by hand.

## Before you begin

- A table already deployed: see [Declare a table](tables.md).
- How you deploy: see [Deploy your project](../deploy.md).

## What a deployment does with a change

The runtime compares your declarations with the database, and with what it left there at the
last deployment, plans the change, and applies it whole. If one step fails, no table changes,
the deployment fails with the reasons, and the version already installed keeps running.

> [!WARNING]
> A failed deployment does not leave everything as it was. The version already installed keeps
> running, but its document stores already follow the new version: the deployment updates their
> shape and access policy before it changes the tables. Until a deployment succeeds, a write of
> the installed version that the new shape refuses fails, for example a document without a
> field the new version requires.

| The change | Examples | What the deployment does |
| --- | --- | --- |
| Adds | A new table; a new column that is nullable or has a default; a longer text; a bigger number type; a column made nullable; a new or changed default; an index added or removed | Applies it |
| Depends on the rows | A column made unique; a new relation | Applies it, or fails when the existing rows break the new rule, such as two equal values in a unique column |
| Needs a value for existing rows | A new required column without a default; a column made required | Refuses it (`CNQL047`), unless you give a default to the new column, or record a `Narrowed` entry for the column made required |
| Can lose data | A dropped table or column; a smaller type; a type that cannot hold every old value | Refuses it, unless the schema history records it (`CNQL045`) and the deployment allows destructive changes (`CNQL046`) |
| Deletes records sooner | A retention added to a table or a document store that already exists; a shorter period; a table's retention counting from another column | Refuses it, unless the deployment allows destructive changes: it would delete records the installed version keeps |

A rename is not a change the runtime can guess: without an entry in the history, a renamed
column reads as a dropped column and a new one.

## The schema history

The schema history is the file `schema-history.json`, next to `manifest.json`. It records, in
order, what your declarations alone cannot say:

```json
{
  "entries": [
    { "id": 1, "kind": "Renamed", "table": "Client", "to": "Customer" },
    { "id": 2, "kind": "Renamed", "table": "Customer", "column": "FullName", "to": "Name" },
    { "id": 3, "kind": "Dropped", "table": "Customer", "column": "Fax", "note": "nobody sends faxes" },
    { "id": 4, "kind": "Narrowed", "table": "Customer", "column": "Country" }
  ]
}
```

| `kind` | Means | Fields |
| --- | --- | --- |
| `Renamed` | A table, or a column, has a new name. Its data is kept | `table`, `column` for a column, `to` |
| `Dropped` | A table, or a column, is gone, with its data | `table`, `column` for a column |
| `Recreated` | A name an earlier entry dropped is declared again, as a new, empty table or column | `table`, `column` for a column |
| `Narrowed` | A column's type gets smaller, and you accept that values which do not fit are lost; or a column becomes required | `table`, `column` |

Every entry has an `id`, and may have a `note` that says why. The rules:

- **Append only.** Never edit, remove or reorder an entry: fix a mistake with a new entry. An
  entry may leave the file only once every database the project runs on has gone through it.
- **Each `id` is a positive whole number, used once.** The order of the list is the order of
  the changes.
- **Names as they were.** An entry names the table and the column as they were before its
  change: entry 2 above names the table `Customer`, its name after entry 1.
- **Keep the file in git.** Each deployment replays, in order, the entries its database has not
  seen yet, then applies the rest of the difference. A database several versions behind catches
  up through the same list.
- **There is no way back.** To return to an earlier shape, write a new change that leads there.

## Write entries with `cn project history`

`cn project history` appends the entries and picks the next id. It never changes your
declarations: change them yourself, before or after.

```bash
cn project history rename Client --to Customer
cn project history rename Customer FullName --to Name
cn project history drop Customer Fax --note "nobody sends faxes"
cn project history narrow Customer Country
cn project history recreate Customer Fax
cn project history drop-extension Contact
cn project history
cn project history check
```

- `drop`, `narrow` and `drop-extension` ask you to confirm, since data is lost. `--yes` skips
  the question.
- `cn project history`, alone, lists the entries.
- `check` compares your declarations with the schema deployed on the runtime, and names every
  table or column removed, and every change of type, that no entry covers, with the command that
  would record it. It exits with code 1 when it finds one, so a script can stop before
  deploying. It compares the kind of each column, not its size: a shorter text, a smaller
  decimal or a column made required still need their `Narrowed` entry.

## Common changes

**Add a column.** Make it nullable, or give it a default: the rows already in the table need a
value. A new required column without a default is refused on a table that holds rows, and the
deployment's errors list the reason:

```text
- CNQL047: Adding the NOT NULL column 'Customer.Phone' without a default to a populated table: the rows have no value for it — give it a default, or make it nullable.
```

A new `belongsTo` adds a key column too: on a table that holds rows, declare it `.nullable()`.

**Rename a column or a table.** Change the declaration, then record the rename. TypeScript
points at every query and write that still uses the old name.

**Drop a column or a table.** Remove it from the declaration, record it with
`cn project history drop`, and deploy with destructive changes allowed.

**Make a column required.** Remove `.nullable()`, record it with `cn project history narrow`,
and fill the empty values before you deploy, with a bulk update from a process: the deployment
fails while a row still holds `null`. See [Write in transactions and in
bulk](transactions-and-bulk-writes.md#write-many-rows-at-once).

**Change a type.** A type that holds every old value is safe. Anything else needs a `Narrowed`
entry and destructive changes allowed:

| Change | Needs |
| --- | --- |
| `p.string().maxLength(50)` to `.maxLength(200)`, or no limit | Nothing |
| `p.string()` to `p.text()`, `p.int()` to `p.bigint()` | Nothing |
| `p.decimal(10, 2)` to `p.decimal(12, 2)` | Nothing |
| `p.string().maxLength(200)` to `.maxLength(50)` | `Narrowed`, destructive changes allowed |
| `p.decimal(10, 2)` to `p.decimal(8, 2)` | `Narrowed`, destructive changes allowed |
| `p.string()` to `p.int()` | `Narrowed`, destructive changes allowed |

**Make a table no longer extensible.** Remove `extensible: true`, record it with
`cn project history drop-extension`, and deploy with destructive changes allowed. The columns
the app added and their values are deleted: see [Let users add columns to a
table](custom-columns.md).

**Use a dropped name again.** Record it with `cn project history recreate`, so that the runtime
creates a new, empty table or column instead of bringing the old one back.

## Allow destructive changes

A drop or a smaller type needs both its entry and a deployment that allows destructive changes.
A stricter retention needs only the deployment's permission:

| Where you deploy | By default |
| --- | --- |
| Your local runtime, or any development runtime | Allowed |
| A production runtime | Refused |

`--allow-destructive-changes` and `--no-allow-destructive-changes` choose explicitly, on
`cn project deploy`, `cn project start` and `cn project refresh`. A deployment through the
platform API sends the form field `allowDestructiveChanges` with the package.

## What a deployment never does

- It never transforms data. To compute new values from old ones, run a bulk update from a
  process after the deployment.
- It never fills a table. To add starting rows, write them from a process started by the
  `install({ once: true })` trigger: it runs once, on the deployment that first brings this
  process. See [Start a process: triggers](../processes/triggers.md).
- It never undoes a change. There is no down migration.

## When the database was changed by hand

Codenotch changes the tables of a project only when they are exactly as it left them at the
last deployment. If someone adds, drops or changes a column, an index or a key with another
tool, for example a database client, the next deployment is refused. Every deployment after
it is refused too, until the change is undone.

The deployment says what it found. From `cn project deploy`:

```text
Failed to deploy crm. Errors: db-schema.xml: the schema could not be applied to the database: the schema change of 'crm' is refused:
- CNQL050: tables of 'crm' were changed outside Codenotch, and Codenotch changes them only once they are back as it left them. Undo each change below, then try again:
  - Contacts: index 'IX_contacts_name_by_hand' was added. Drop it.
```

The portal shows the same text on the project's page, cut to three lines: **Copy full error**
copies all of it. Each line under `CNQL050` names a table, what changed on it, and how to undo
it. The deployment is refused before it changes any table. Your document stores, though,
already follow the new version: see [What a deployment does with a
change](#what-a-deployment-does-with-a-change).

Undo every change listed, with the tool that made it, then deploy again. Declaring what was
added by hand does not help: Codenotch compares the database with what it left there, not with
your new declarations.

- **`index '<name>' was added`, `foreign key '<name>' was added`**: drop it. See
  [An index added by hand](#an-index-added-by-hand).
- **`column '<name>' was added`**: drop it, after copying its values if you need them. See
  [Keep a column added by hand](#keep-a-column-added-by-hand). When the line asks whether it
  is another column under a new name, see
  [A column or a table renamed by hand](#a-column-or-a-table-renamed-by-hand) first.
- **`the table was dropped`, `column '<name>' was dropped`, `index '<name>' was dropped`,
  `foreign key '<name>' was dropped`**: create it again exactly as it was: the same name, and
  the same type, nullability and default for a column, the same columns for an index or a key.
  When the line offers a rename, rename it back instead. If something still differs, the next
  deployment says so.
  - On SQLite, the line about a dropped table also gives its name in the database, such as
    `"crm.Contacts"`: create it under that name.
  - On SQL Server, name the default constraint of each column `DF_<table>_<column>`, as the
    line says.
- **`column '<name>' was changed (live <now>, applied <before>)`**, and the same for an index or
  a key: change it back. `live` is what the database holds now, `applied` what Codenotch left.
  On SQL Server, the line also names two facts it cannot show: the name of the default
  constraint and the seed and increment of an identity.
- **`tables of '<schema>' are not exactly as Codenotch left them, in a detail it cannot name`**:
  undo what was changed by hand. The difference is too small to name, for example the letter
  case of a name.

`<name>` is the name of the column, index or key, `<table>` and `<column>` the names of the
table and the column, and `<schema>` the schema of the project in the database.

### A column or a table renamed by hand

A column renamed with another tool shows as two lines on its table: the new name `was added`,
the old name `was dropped`. Both lines offer the rename first: rename the column back to its
old name, and it keeps its values. Following the other advice of the two lines instead,
dropping the new column and creating the old one again, loses the values.

A table renamed with another tool shows as its old name: `the table was dropped`, with the new
name offered as a rename. Rename it back.

To rename a column or a table, rename it in its declaration and record the rename in the schema
history, as [Write entries with `cn project history`](#write-entries-with-cn-project-history)
shows.

### An index added by hand

Drop it, even when your declarations call for an index on the same columns: Codenotch keeps only
the indexes it created, and creates its own once the index added by hand is gone. It indexes
each column you declare `.unique()` or `.index()` and the key column of each relation and, on
PostgreSQL, the words of each column you declare `.searchable()` and the vectors of each column
searched by meaning.

A full-text index made by hand on PostgreSQL, such as a GIN index over `to_tsvector(…)`, is an
index added by hand too: drop it, and declare the column `.searchable()` to have Codenotch make
its own. See [Search text by words and by meaning](text-search.md).

On SQLite, an index made again by hand under another name shows as two lines: the index added,
whose line says `not applied under this name`, to drop, and the index Codenotch made,
`was dropped`, to create again.

### Keep a column added by hand

A column added by hand must go before the next deployment, even when your project now
declares it. To keep it with its values:

1. Export the values of the column, with the `Id` of their rows, to a file: a CSV export of
   your database client, for example.
2. Drop the column from the database.
3. Declare the column in your table, nullable or with a default, and deploy:

   ```ts
   // tables/contact.table.ts
   import { defineEntity, type InferEntity, p } from '@codenotch/orm';

   export const Contact = defineEntity({
       name: 'Contacts',
       properties: {
           Id: p.uuid().primary(),
           Name: p.string(),
           Nickname: p.string().nullable(),
       },
   });

   export type IContact = InferEntity<typeof Contact>;
   ```

   The deployment adds the column, without its values.
4. Write the values back into the column, matching the rows by their `Id`.

While the column added by hand is in the database, a deployment that declares it may also
report `CNQL045` for the same column: `Retyping column '…' is destructive and the document's
history carries no entry for it.` That line goes away with the column: do not add a schema
history entry for it.

## Next steps

- [Deploy your project](../deploy.md): the commands and what a deployment checks.
- [`cn project`](../../cli/project.md): every option of `cn project history`.
- [Write in transactions and in bulk](transactions-and-bulk-writes.md): fill or fix rows before
  a change.
- [Troubleshooting](../../appendix/troubleshooting.md): other errors and their fixes.
