# Read and write records

In a process, `ctx.table()` gives you a handle on one table: read a row by its id or by the
value of a column, write it, change some of its columns, delete it. This page shows each call,
the rules of the data you pass, and the errors you can catch.

## Before you begin

- A table to work with: see [Declare a table](tables.md). The examples use the `Customer` and
  `Invoice` tables declared on that page.
- A process to write the code in: see [What a process is](../processes/README.md).

## Get a handle on a table

```ts
// processes/rename-customer.process.ts
import { process } from '@codenotch/process';
import { Customer } from '../tables/customer.table';

export const renameCustomer = process({
    id: 'RenameCustomer',
    auth: { scope: 'internal' },
    run: async (ctx, input: { customerId: string; name: string }): Promise<void> => {
        const customers = ctx.table(Customer);
        await customers.require(input.customerId);
        await customers.write(input.customerId, { Name: input.name });
    },
});
```

There are three ways to get the same handle:

| Call | Typed by |
| --- | --- |
| `ctx.table(Customer)` | The declaration you import. Use this form: its queries are typed too |
| `ctx.tables.Customer` | The types `cn watch` generates, by table name. The table's file must export its row type |
| `ctx.table('Customer')` | Nothing: for a table name you only know when the code runs |

The record operations of this page work with the three forms. A query through `ctx.tables` or
a name also needs the table's declaration in a module your process imports: otherwise it fails
with `no entity is declared for table 'Customer'`.

## Which call to use

| To… | Use | See |
| --- | --- | --- |
| Read, create or change one row by its id | `ctx.table(Customer)`: `read`, `require`, `write`, `patch`, `delete` | This page |
| Read many rows | `ctx.table(Customer).filter(…).run()` | [Query your data](queries.md) |
| Create only, update only, check a version, or write a row with its child rows | `ctx.data.write(Customer)` | [Write in transactions and in bulk](transactions-and-bulk-writes.md) |
| Write several rows all at once or not at all | `ctx.data.exec([…])` | [Write several rows in one transaction](transactions-and-bulk-writes.md#write-several-rows-in-one-transaction) |
| Change or delete every row a condition matches | `ctx.data.query(Customer)…update()` or `delete()` | [Write many rows at once](transactions-and-bulk-writes.md#write-many-rows-at-once) |

## Read a row

```ts
const customer = await ctx.table(Customer).read(input.customerId);
const byEmail = await ctx.table(Customer).read({ Email: input.email });
const sure = await ctx.table(Customer).require(input.customerId);
```

- `read(id)` returns the row with that id, or `null`.
- `read({ … })` returns the first row whose columns hold all the values you give, or `null`.
  A `null` value matches a column that is empty.
- `require()` takes the same arguments and throws a `NotFoundError` (from `@codenotch/process`)
  when no row matches. In a process started by an HTTP request, an uncaught `NotFoundError`
  answers `404`.

To read several rows, filter, sort or count, write a query: see [Query your data](queries.md).

`read()` and `require()` return each value as its type says, as a query does: an integer and a
version as numbers, a decimal and a big integer as text, the decimal at its column's scale
(`'40.50'`). See [What comes back](queries.md#what-comes-back).

## Write a row

`write(id, data)` creates the row when no row has this id, and changes it otherwise. Only the
columns you pass change:

```ts
const id = ctx.uuid();
await ctx.table(Customer).write(id, {
    Name: 'Ada Lovelace',
    Email: 'ada@example.com',
    Country: 'GB',
    IsActive: true,
    Notes: null,
});

await ctx.table(Customer).write(id, { Notes: 'Prefers email' });
```

The rules of the data:

- A value writes the column. `null` clears it, on a nullable column.
- A column you leave out, or set to `undefined`, keeps its value.
- A write that creates a row must give every column that is not nullable and has no default.
  Otherwise it fails with `table.missingFields`. A column with a default that you leave out
  takes its default, `.defaultNow()` and `.defaultUuid()` included; a `null` you give it is
  refused.
- The id must be a UUID: take a new one from `ctx.uuid()`, never from `crypto.randomUUID()`.
- `Id`, `CreatedAt`, `UpdatedAt` and `Version` are set by the runtime. A value you pass for them
  is ignored.
- A relation is written through its key column: `CustomerId: customerId`, never `Customer`.
- A date is an ISO string. For the current time, write `ctx.now().toISOString()`. A date and
  time keeps its milliseconds.

## Change some columns

`patch(id, ops)` changes a row with JSON Patch operations: `add` and `replace` set a column,
`remove` clears it. The path is the column name.

```ts
await ctx.table(Invoice).patch(input.invoiceId, [
    { op: 'replace', path: '/Status', value: 'Paid' },
    { op: 'replace', path: '/PaidAt', value: ctx.now().toISOString() },
]);
```

A table takes no other operation and no nested path: the call fails with
`datastore.invalidPatch`.

## Delete a row

```ts
await ctx.table(Invoice).delete(input.invoiceId);
```

The rows that point at the deleted one follow the `onDelete` rule of their relation: deleted
too, detached, or the delete is refused. Deleting a row that does not exist fails: it is not
ignored.

## What happens to a write when the run fails

- Each `write`, `patch` and `delete` is one step of the run. In a durable run the runtime
  records it, and a replay returns its recorded result instead of writing again.
- Each call is its own transaction. It cannot join a `ctx.data.exec`: build the writes that
  belong together with `ctx.data.write`, as [Write in transactions and in
  bulk](transactions-and-bulk-writes.md) shows.
- A write that succeeded stays when the run fails or is stopped later, in a durable or an
  [ephemeral](../processes/ephemeral-processes.md) process.
- A write that must not outlive a failed run asks for its undo: `write`, `patch` and `delete`
  take `{ undoOnFailure: true }` as their last argument. When the run fails, the runtime undoes
  these writes, newest first, and so does `ctx.compensate()`. See [Handle errors and
  compensate](../processes/errors.md#undo-a-write-when-the-run-fails).

  ```ts
  await ctx.table(Invoice).patch(input.invoiceId, [
      { op: 'replace', path: '/Status', value: 'Paid' },
  ], { undoOnFailure: true });
  ```

- The undo leaves alone a row someone changed since. Except on a table with neither
  `p.version()` nor `p.updatedAt()`: there, a row the run created is deleted even when someone
  changed it since.
- The runtime can undo a table write for [`JOURNAL_TTL_DAYS`](../../reference/configuration.md)
  days after it, 7 by default. A run that fails later leaves its older table writes as they are.

## Handle errors

A refused call writes nothing. A `write` or a `patch` that gives a unique value another row
already holds throws a `ConflictError` of `@codenotch/orm`, with the code `CNQL029`, as
[`ctx.data`](transactions-and-bulk-writes.md#handle-errors) does. Every other refusal throws a
`ProcessError` whose `code` says why:

| `code` | Why |
| --- | --- |
| `datastore.writeRejected` | The database refused the write: a key pointing at no row, a value the column cannot hold, a delete a relation refuses, a row that does not exist |
| `table.missingFields` | A write that creates a row leaves out a column that is not nullable |
| `table.invalidId` | The id is not a UUID |
| `table.invalidKey` | A key of `read()` is not a column of the table |
| `table.relationsUnsupported` | The data names a relation instead of its key column |
| `table.unknown` | The project declares no table of this name |
| `datastore.invalidPatch` | A `patch()` operation other than `add`, `replace` and `remove`, or a nested path |
| `datastore.accessDenied` | Another project's table that does not grant this access |
| `datastore.writeFailed` | The database could not be reached, after the runtime tried again |

Catch the error to answer the caller in your own terms:

```ts
// processes/create-customer.process.ts
import { ConflictError } from '@codenotch/orm';
import { process, ProcessError } from '@codenotch/process';
import { Customer } from '../tables/customer.table';

export const createCustomer = process({
    id: 'CreateCustomer',
    auth: { scope: 'internal' },
    run: async (ctx, input: { name: string; email: string }): Promise<{ id: string }> => {
        const id = ctx.uuid();
        try {
            await ctx.table(Customer).write(id, {
                Name: input.name, Email: input.email, Country: 'CH', IsActive: true,
            });
        } catch (error) {
            // Email is the only unique column of Customer
            if (error instanceof ConflictError && error.code === 'CNQL029') {
                throw new ProcessError('customer.emailTaken', { status: 409, message: 'This email is already used.' });
            }
            throw error;
        }
        return { id };
    },
});
```

An error you do not catch fails the run.

## Read and write another project's table

Pass the project's name: `ctx.table('Order', { project: 'shop' })`. The record operations work
as on your own tables, if the other project's access policy grants your project the access in
its `system` audience. See [Control who can read your data](access-policies.md).

## Next steps

- [Query your data](queries.md): filter, sort, count and join rows.
- [Write in transactions and in bulk](transactions-and-bulk-writes.md): several rows at once.
- [Test your processes](../testing.md): seed tables and check what a process wrote.
