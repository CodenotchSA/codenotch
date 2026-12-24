# Tables and document stores

A project keeps its data in tables and document stores, both declared in TypeScript. The
runtime creates them when you deploy, changes them with each new version, and lets each caller
read what the access policies grant. This page explains the two kinds of storage, how they are
declared, deployed and changed, who reads them, and which page covers what.

## Two kinds of storage

| | Table | Document store |
| --- | --- | --- |
| Holds | Rows that share the same columns | JSON documents, each under an id |
| Declared with | `defineEntity()`, in `tables/*.table.ts` | `defineDocument()`, in `documents/*.document.ts` |
| Read | One row by id or by a column value, or with queries: filters, sorting, relations, totals | One document by its id |
| Links | Relations between tables | None: nest the data, or keep an id |
| Changed by a deployment | Migrated: new columns added, renames and drops replayed from the schema history | Not migrated: each document meets the new shape at its next write |

Choose a **table** for data you search, sort, count or link: customers, orders, expenses.
Choose a **document store** for data you always read and write whole, by its id: a user's
preferences, a draft, a configuration with nested lists.

A project keeps its files in these too: a file goes in a document store, its bytes as base64
text. See [Keep files in a store](document-stores.md#keep-files-in-a-store). The
`objectStorage` connector is for storage that exists outside Codenotch, not for the files of
the project.

## Declared in TypeScript

You write each table or store once, as a TypeScript declaration. Everything else derives from
it:

- The CLI turns the declarations into the database schema and the shapes of the stores, in the
  `generated/` folder, at every compile and on every save while `cn watch` runs. You never edit
  those files.
- Your processes and apps import the declarations, so the columns, the conditions and the rows
  are typed.
- The runtime checks every write against the declaration: a column that does not exist, a value
  of the wrong type or a document that does not fit its shape is refused.

## Deployed and changed

The runtime keeps the data in its own database: SQLite on a development runtime, PostgreSQL or
SQL Server in production. Each project has its own tables.

The first deployment creates the tables and stores. Each later deployment brings the database
to the new declarations:

- What only adds, such as a new table or a nullable column, is applied on its own.
- A rename, a removal or a smaller type is recorded first in the project's **schema history**,
  `schema-history.json`, which every database replays in order. A change that loses data must
  also be allowed by the deployment.
- The change is applied whole, or not at all: when it fails, the previous version keeps running.

## Who reads and writes the data

| Who | Reads | Writes |
| --- | --- | --- |
| Your project's processes | Everything, with `ctx.table()`, `ctx.doc()`, `ctx.data` and `ctx.query()` | Everything |
| Your project's apps | What the access policy grants their visitor | Never: an app starts a process that writes |
| API tokens and AI agents | What the access policy grants the token, through the project's API | Through the processes they start |
| Other projects' processes | What the access policy grants their project | What the access policy grants their project |
| People in the portal | What the access policy grants the roles they hold on the project | The same |

A table or a store without an access policy is read and written by your processes only. An
export of a table or a store reads with the same rights, and an import is an action of a portal
`Admin`: see [Export and import data](export-and-import.md).

Every write of a process is a step of its run, and it stays when the run fails later. A write
that must not outlive a failed run asks for its undo with `undoOnFailure`: see [Handle errors
and compensate](../processes/errors.md#undo-a-write-when-the-run-fails).

A table or a store keeps its records until they are deleted, unless its declaration gives a
`retention`: the runtime then deletes the expired records once a day. See [How long rows
live](tables.md#how-long-rows-live).

## Which page covers what

| To… | Read |
| --- | --- |
| Declare a table: columns, keys, defaults, relations | [Declare a table](tables.md) |
| Read, write and delete one row from a process | [Read and write records](read-and-write.md) |
| Write several rows in one transaction, write many rows at once, undo a write | [Write in transactions and in bulk](transactions-and-bulk-writes.md) |
| Filter, sort, join and count rows, in TypeScript or in CNQL | [Query your data](queries.md) |
| Let the users of your app add their own columns to a table | [Let users add columns to a table](custom-columns.md) |
| Search a text column by its words or by its meaning | [Search text by words and by meaning](text-search.md) |
| Declare a document store and use its documents | [Document stores](document-stores.md) |
| Delete old records on their own | [How long rows live](tables.md#how-long-rows-live) |
| Export a table or a store as a file, or import a file into it | [Export and import data](export-and-import.md) |
| Decide who may read and change the data | [Control who can read your data](access-policies.md) |
| Rename, drop or change a column | [Change a table safely](schema-changes.md) |
| Run a process when data changes | [React to data changes](change-signals.md) |
| Read an existing database outside the runtime | [Query an external database](../integrations/external-databases.md) |
| Look up a builder, a condition or a write option | [Tables and queries](../../reference/orm.md), [CNQL](../../reference/cnql.md) |

## Next steps

- [Tutorial, step 2: Store expenses in a table](../../tutorials/store-data.md): a first table,
  step by step.
- [Declare a table](tables.md): every part of a declaration.
- [Query your data](queries.md): read what you stored.
