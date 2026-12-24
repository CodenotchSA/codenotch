# Declare a table

A table stores rows that share the same columns. You declare it once, in TypeScript, with
`defineEntity()`: the runtime creates the table when you deploy, and your processes and apps take
the types of its rows from the same declaration. This page shows every part of a declaration.

## Before you begin

- A project to work in: see the [Quickstart](../../get-started/quickstart.md).
- What tables are for, next to document stores: see [Tables and document stores](README.md).

## Declare the table

Create a file in the `tables/` folder, one file per table. `cn generate table Customer` writes a
starting point in `tables/customer.table.ts`.

```ts
// tables/customer.table.ts
import { defineEntity, type InferEntity, p } from '@codenotch/orm';
import { Invoice } from './invoice.table';

export const Customer = defineEntity({
    name: 'Customer',
    properties: {
        Id: p.uuid().primary(),
        CreatedAt: p.createdAt(),
        UpdatedAt: p.updatedAt(),
        Name: p.string().maxLength(200),
        Email: p.email().unique(),
        Country: p.string().maxLength(2).default('CH'),
        IsActive: p.boolean().default(true),
        Notes: p.text().nullable(),
        Invoices: () => p.hasMany(Invoice, { belongsTo: 'Customer' }),
    },
});

export type ICustomer = InferEntity<typeof Customer>;
```

- `name` is the table's exact name. Names are never changed for you: no plural, no change of
  letter case. A name has letters, digits and `_`, and does not start with a digit.
- `properties` lists the columns, the managed columns and the relations, each under its exact
  column name.
- The last line exports the type of one row. Always export it: `cn watch` leaves a table out of
  the types of `ctx.tables` when its file does not export the row type, and prints a warning.

Rules that apply to every declaration:

- Every column is required unless you add `.nullable()`.
- A project declares each table name once, whatever the letter case: the compile refuses a name
  declared twice.
- A table name never ends in `_rls` and never starts with `cnql_`, in any letter case: the
  runtime keeps these names for its own tables, and the compile refuses them. `Invoice_rls_log`
  and `InvoiceRls` are ordinary names.
- A column is never named exactly `Count`, `calc`, `case`, `bool` or `column`, the key column of
  a `belongsTo` included: a query offers methods of these names on every row, and the compile
  refuses the table. `count` and `Calc` are ordinary names. To rename a column already deployed,
  see [Change a table safely](schema-changes.md).
- Write every option as a literal value, as a `const` of the same file, or as a value another
  file of the project exports and you import with a relative path. The CLI reads the
  declarations from your source text to build the database schema: a value computed when the
  code runs, or taken from a package, is left out of the schema, with a warning.

## Column types

| Builder | Holds | Type in TypeScript |
| --- | --- | --- |
| `p.uuid()` | A UUID | `string` |
| `p.string()` | Text; add `.maxLength(n)` to limit its length | `string` |
| `p.text()` | Long text | `string` |
| `p.email()` | An email address | `string` |
| `p.int()` | A 32-bit integer | `number` |
| `p.bigint()` | A 64-bit integer | `string` |
| `p.decimal(precision, scale)` | An exact decimal: `p.decimal(10, 2)` holds 10 digits, 2 after the point | `string`, such as `'40.00'` |
| `p.boolean()` | `true` or `false` | `boolean` |
| `p.date()` | A calendar date | `string`, such as `'2026-11-30'` |
| `p.datetime()` | A date and a time, in UTC | `string`, such as `'2026-11-30T08:00:00Z'` |
| `p.enum([...])` | One of the listed texts | The union of the texts, such as `'Draft' \| 'Sent' \| 'Paid'` |

Decimals always travel as text, so an amount never loses a cent: write `'40.00'`, never `40`.
[Tables and queries](../../reference/orm.md#column-types) gives the details of each type.

## Column options

| Option | What it does |
| --- | --- |
| `.nullable()` | The column accepts `null` |
| `.unique()` | No two rows may hold the same value |
| `.index()` | The database finds and sorts the rows by this column faster. Not on `p.text()`. See [Indexes](#indexes) |
| `.default(value)` | The value the database gives the column when a new row leaves it out. Never `null`. On an enum column, one of its values |
| `.defaultNow()` | On a date or date-time column: the current time as the default |
| `.defaultUuid()` | On a UUID column: a new UUID as the default |
| `.maxLength(n)` | On `p.string()`: at most `n` characters |
| `.lazy()` | A query without `select` leaves the column out. A `select` that names it reads it |
| `.searchable({ language, meaning })` | On `p.string()` and `p.text()`: the column is searched by its words, and by its meaning with `meaning: true`. `languageFrom` in place of `language` serves rows in several languages. See [Search text by words and by meaning](text-search.md) |

A write that creates a row may leave out a column that has a default: the row takes the
default. [Read and write records](read-and-write.md) shows the rules.

## The key

Every table is keyed by a UUID column named `Id`. Declare it as `Id: p.uuid().primary()`. A
table that declares no key gets this one. The id of a new row comes from your code: a process
takes it from `ctx.uuid()`. For a table that keeps one row per user, use `ctx.user.id`: it is a
UUID too. The compile refuses any other key, such as `p.autoIncrement().primary()`.

## Managed columns

Three columns are optional, and the runtime fills them when you declare them:

| Declaration | What the runtime writes |
| --- | --- |
| `CreatedAt: p.createdAt()` | The date and time the row was created |
| `UpdatedAt: p.updatedAt()` | The date and time of the last write |
| `Version: p.version()` | A number that grows at every write of the row. A write can require the version it read, see [Write in transactions and in bulk](transactions-and-bulk-writes.md#refuse-a-write-on-a-row-that-changed) |

Their names are fixed, and they take no option. You read them; you never write them. A table
that does not declare them does not have them. An ordinary column may not take one of these
names, in any letter case: the compile refuses it.

`CreatedAt` and `UpdatedAt` take the time of the write. When a process writes, it is the time
`ctx.now()` gives: in a process test, the clock of the test.

## Relations

A relation links a row to rows of another table. Declare it as a function, so that two tables
can refer to each other from two files:

```ts
// tables/invoice.table.ts
import { defineEntity, type InferEntity, p } from '@codenotch/orm';
import { Customer } from './customer.table';

export const Invoice = defineEntity({
    name: 'Invoice',
    properties: {
        Id: p.uuid().primary(),
        Version: p.version(),
        Number: p.string().maxLength(20).unique(),
        Amount: p.decimal(10, 2),
        Status: p.enum(['Draft', 'Sent', 'Paid']),
        DueDate: p.date(),
        PaidAt: p.datetime().nullable(),
        Customer: () => p.belongsTo(Customer, { key: 'CustomerId' }),
    },
});

export type IInvoice = InferEntity<typeof Invoice>;
```

| Builder | Declared on | Creates a column |
| --- | --- | --- |
| `p.belongsTo(Target, { key })` | The child: an invoice belongs to a customer | Yes, the key column. Without `key`, it is the relation's name followed by `Id` |
| `p.hasMany(Target, { belongsTo })` | The parent: a customer has many invoices | No |
| `p.hasOne(Target, { belongsTo })` | The parent: a customer has one profile | No |

- Declare both sides of each link: the `belongsTo` on the child, and the `hasMany` or `hasOne`
  on the parent, whose `belongsTo` option names the child's relation.
- You write and filter the key column like any other column: `CustomerId: customerId`.
- `p.belongsTo(Customer).nullable()` lets a child belong to no parent.
- For a many-to-many link, declare a link table with two `belongsTo`.

`onDelete`, on the `hasMany` or `hasOne`, says what deleting a parent does to its children:

| `onDelete` | Effect |
| --- | --- |
| `'refuse'` (the default) | The delete is refused while the parent has children |
| `'cascade'` | The children are deleted with the parent |
| `'setNull'` | The children stay, and their key becomes `null`. The `hasMany` or `hasOne` must name the child's relation with `belongsTo`, and that relation must be `.nullable()` |

## Indexes

An index lets the database find or sort rows by a column without reading the whole table. Add
`.index()` to the columns your queries filter or sort on:

```ts
DueDate: p.date().index(),
```

- **Some columns have an index already**: the `Id` key, every `belongsTo` key column and every
  `.unique()` column. On PostgreSQL, so do the words of each `.searchable()` column and the
  vectors of each column searched by meaning.
- **An index covers one column**, and makes each write to the table a little slower: index the
  columns your queries use, not all of them.
- **On a `p.string()`, set a `.maxLength(n)`** of a few hundred characters at most. A database
  limits the size of an indexed value.
- **A `p.text()` takes no `.index()`**: the compile refuses it. To search its words, declare it
  [`.searchable()`](text-search.md).
- **Add or remove an index at any time.** The next deployment creates or drops it, and no data
  changes. On a large table, creating it takes time, and writes to the table may wait.

## Table options

Next to `name` and `properties`, `defineEntity()` takes:

| Option | What it does |
| --- | --- |
| `accessPolicy` | Who besides your own processes may read and change the table. Without it, only your processes can. See [Control who can read your data](access-policies.md) |
| `signals: true` | The table announces every change of a row. See [React to data changes](change-signals.md) |
| `rls: false` | The table has no per-row grants. Its access policy may then not use `rls` |
| `retention` | How long a row lives. See [How long rows live](#how-long-rows-live) |
| `extensible: true` | Your processes add columns to the table while the app runs. See [Let users add columns to a table](custom-columns.md) |

## How long rows live

A table keeps its rows until they are deleted. With `retention`, the runtime deletes a row once
the date in one of its columns is old enough. A sweep deletes the expired rows once a day:

```ts
// tables/order.table.ts
import { defineEntity, type InferEntity, p } from '@codenotch/orm';

export const Order = defineEntity({
    name: 'Order',
    retention: { days: 365, from: 'ClosedAt' },
    properties: {
        Id: p.uuid().primary(),
        Reference: p.string().maxLength(20),
        ClosedAt: p.datetime().nullable(),
    },
});

export type IOrder = InferEntity<typeof Order>;
```

Here, an order is deleted a year after it was closed.

- `days` is a whole number of days, 1 or more.
- `from` names a column of the same table declared with `p.date()`, `p.datetime()`,
  `p.createdAt()` or `p.updatedAt()`. A row expires `days` days after the value of that column.
- A row whose `from` column is `null` never expires: here, an order that is not closed stays.
- A `p.date()` column counts whole days: with `days: 30`, a row dated 1 June is kept until
  1 July, and deleted from 2 July.
- The sweep runs once a day, so a row can stay about a day after it expires.
- Write the retention in place, or in a `const` of a file of the project. The compile refuses a
  retention it cannot read from your sources, and a `from` that names no date column of the
  table.

The sweep deletes an expired row as a delete does, so the [`onDelete`](#relations) rule of each
relation that points at it applies:

- Under `'cascade'`, the children are deleted with their parent, whatever their own retention.
- Under `'setNull'`, the children stay, and their key becomes `null`.
- Under `'refuse'`, an expired row stays while another row points at it. It goes at the first
  sweep after nothing points at it.

More rules:

- A retention added to a table that is already deployed, a shorter period, or another `from`
  column deletes rows the installed version keeps: the deployment must allow destructive
  changes. A longer period, or a retention removed, needs nothing. See [Change a table safely](schema-changes.md#allow-destructive-changes).
- An administrator can switch the sweep off for the whole runtime, under **Configuration →
  Retention** in the portal: see [System and configuration](../../portal/configuration.md).
  Switched on again, the next sweep deletes every row that expired in the meantime.
- Each sweep records one `retention.sweep` event per project in the [audit
  trail](../../portal/audit-trail.md), with the records it deleted in each table and store.
- A deleted row can still be found where it was copied before: in the backups of the database,
  and for some days in the journal that undoes the writes.
- A [document store](document-stores.md) takes a retention too, counted from the last write of
  each document.

## Deploy it

```bash
cn project refresh
cn project schema Customer
```

The first command deploys the table; the second shows its columns as the runtime created them.
Later changes to the declaration follow the rules of [Change a table safely](schema-changes.md).

## Next steps

- [Read and write records](read-and-write.md): use the table from a process.
- [Control who can read your data](access-policies.md): open it to your apps and users.
- [Tables and queries](../../reference/orm.md): every builder and option in one place.
