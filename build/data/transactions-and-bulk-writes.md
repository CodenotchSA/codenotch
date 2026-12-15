# Write in transactions and in bulk

`ctx.data` gives a process the full write language of Codenotch: several writes in one
transaction, a row with its child rows, every row a condition matches, and the undo of a write
by its transaction id. This page shows each of them, and the errors a refused write throws.

## Before you begin

- The tables to write: see [Declare a table](tables.md). The examples use its `Customer` and
  `Invoice` tables, and run inside the `run` function of a process.
- For one row at a time, `ctx.table()` is simpler: see [Read and write records](read-and-write.md).

## Write one row

You build a write, then `run()` it. Nothing happens before `run()`:

```ts
const db = ctx.data;

await db.write(Customer).insert({
    Name: 'Grace Hopper', Email: 'grace@example.com', Country: 'US', IsActive: true, Notes: null,
}).run();

await db.write(Invoice).update(input.invoiceId, { Status: 'Paid', PaidAt: db.now() }).run();
```

| Command | What it does | When the row does not exist |
| --- | --- | --- |
| `insert(data)` | Creates a row. Without an `Id` in the data, its id comes from `ctx.uuid()` | Created. An id that already exists is refused with a `ConflictError` |
| `update(id, data)` | Changes the columns you pass | Refused with a `NotFoundError` |
| `upsert(id, data)` | Changes the row, or creates it | Created: the data must then hold every column that is not nullable and has no default |
| `upsertBy(column, data)` | The same, finding the row by a `.unique()` column | Created, with a new id |
| `delete(id)` | Deletes the row, and applies the `onDelete` rules of its relations | Refused with a `NotFoundError` |

`run()` resolves with `{ transactionId, rows, affected }`: the id the write was recorded under,
the rows the database answered, and for a bulk write the number of rows it touched.

A write stays when the run fails later. `run({ undoOnFailure: true })` asks the runtime to undo
it if the run fails: see [Undo a write](#undo-a-write).

The rules of the data are strict, so that no value is lost by mistake:

- A value writes the column, `null` clears it, and a column you leave out keeps its value.
- The type of `insert` asks for every column that is not nullable, the ones with a default
  included. When the run creates a row without a column that has a default, the row takes the
  default, `.defaultNow()` and `.defaultUuid()` included.
- `undefined` is refused when you build the write: leave the key out, or write `null`.
- A decimal is a string, such as `'40.00'`. A JavaScript number with a fraction is refused.
- A date is an ISO string, or `db.now()` for the current time of the run. A date and time keeps
  its milliseconds.
- `CreatedAt`, `UpdatedAt` and `Version` are refused: the runtime sets them.
- A name that is not a column is refused, with the closest column name as a suggestion.

## Write several rows in one transaction

`db.exec([...])` runs several commands in one transaction, in order: all of them are written,
or none. Build the commands without `run()`, and run the whole list:

```ts
const { transactionId } = await db.exec([
    db.write(Invoice).update(input.invoiceId, { Status: 'Paid', PaidAt: db.now() }),
    db.write(Customer).update(input.customerId, { IsActive: true }),
]).run();
```

A command can point at a row that an earlier command of the same list creates: name the row
with `tempId`, and use `refTempId()` in the key column.

```ts
await db.exec([
    db.write(Customer).insert(
        { Name: 'Alan Turing', Email: 'alan@example.com', Country: 'GB', IsActive: true, Notes: null },
        { tempId: 'alan' }),
    db.write(Invoice).insert({
        Number: 'A-1001', Amount: '120.00', Status: 'Draft', DueDate: '2026-12-31', PaidAt: null,
        CustomerId: refTempId('alan'),
    }),
]).run();
```

Each `run()` is one transaction. There is no transaction across two `run()` calls: put the
writes that belong together in one `exec`.

## Write a row with its child rows

`writeGraph(id, graph)` writes a row and its children in one command. The children go under the
name of their relation:

```ts
await db.write(Customer).writeGraph(input.customerId, {
    IsActive: true,
    Invoices: [
        { Id: input.invoiceId, Status: 'Sent' },
        { Number: 'A-1002', Amount: '80.00', Status: 'Draft', DueDate: '2026-12-31', PaidAt: null },
    ],
}).run();
```

- A child with an `Id` is updated. A child without one is created, and must carry every column
  that is not nullable and has no default.
- Never write the child's key column, here `CustomerId`: the nesting gives it.
- By default the children you do not list stay. With `{ mode: 'replace' }`, they are deleted.

## Refuse a write on a row that changed

A table that declares `Version: p.version()` counts the writes of each row. `ifVersion` writes
only if the row is still at the version you read:

```ts
const [invoice] = await ctx.table(Invoice)
    .filter(i => i.Id.Equal(input.invoiceId))
    .select(i => ({ status: i.Status, version: i.Version }))
    .run();

if (invoice !== undefined && invoice.status === 'Sent') {
    await db.write(Invoice)
        .update(input.invoiceId, { Status: 'Paid' }, { ifVersion: Number(invoice.version) })
        .run();
}
```

If someone wrote the row since, the write is refused with a `ConflictError` (code `CNQL022`) and
nothing is written. Read the row again and decide again. `inc()` avoids the read altogether for
a number: `{ Amount: inc('-10.00') }` subtracts in the database, in one step.

## Write many rows at once

A bulk write is a query that ends with `update` or `delete`. The query's conditions choose the
rows, and `maxAffected` is the most rows you expect to touch:

```ts
const { affected } = await db.query(Customer)
    .filter(c => c.Country.Equal('CH'))
    .update({ IsActive: false }, { maxAffected: 500 })
    .run();

await db.query(Invoice)
    .filter(i => i.Status.Equal('Draft').and(i.DueDate.Before('2026-01-01')))
    .delete({ maxAffected: 100 })
    .run();
```

- `maxAffected` is required. When more rows match, the whole write is refused with a
  `GuardError` (code `CNQL021`) and nothing is written.
- `maxAffected: '*'` touches every matching row: write it only when you mean it.
- `dryRun: true` next to `maxAffected` counts the rows in `affected` and writes nothing. The
  cap still applies: to count every match, give the dry run `maxAffected: '*'`.
- A bulk delete applies the `onDelete` rules of the relations, and its cap counts the deleted
  rows and their dependents together.

## Undo a write

Every write can be undone later by the transaction id its `run()` returned:

```ts
const { transactionId } = await db.query(Customer)
    .filter(c => c.Country.Equal('CH'))
    .update({ IsActive: false }, { maxAffected: 500 })
    .run();

// later, in the same run or in another one
if (transactionId !== null) {
    await db.rollback(transactionId).run();
}
```

The rollback puts every row back as the write found it. When a row changed since, the whole
rollback is refused with a `ConflictError` (code `CNQL031`). `db.rollback(transactionId, {
dryRun: true })` reports what the rollback would do, without doing it.

The runtime keeps what it needs to undo a write for `JOURNAL_TTL_DAYS` days, 7 by default (see
[Configuration](../../reference/configuration.md)). Past that, a rollback of the write is
refused with a `ConflictError` (code `CNQL030`).

To have a write undone when the run fails, ask for it when you run it:

```ts
await db.write(Invoice).update(input.invoiceId, { Status: 'Paid', PaidAt: db.now() })
    .run({ undoOnFailure: true });
```

When the run fails or is stopped, the runtime rolls back the writes that asked, newest first,
and leaves alone a write whose rows changed since. A write run without the option stays. On a
table with neither `p.version()` nor `p.updatedAt()`, the runtime cannot see such a change on a
row the run created: the rollback deletes that row anyway. See [Handle errors and
compensate](../processes/errors.md#undo-a-write-when-the-run-fails).

## Handle errors

A write the runtime refuses throws one of these classes of `@codenotch/orm`, with the code in
`code`, and writes nothing:

| Class | When |
| --- | --- |
| `ValidationError` | A wrong column, a wrong value, while you build the write; or a value the database refuses |
| `GuardError` | A bulk write over its `maxAffected` cap (`CNQL021`) |
| `ConflictError` | A row that moved since its version was read (`CNQL022`), a unique value or an id already taken (`CNQL029`), a rollback of a write that can no longer be undone (`CNQL030`), a rollback that meets a changed row (`CNQL031`) |
| `NotFoundError` | A row the write needs is not there (`CNQL028`) |
| `AccessDeniedError` | A write the project may not make, such as a write to a database connector |

```ts
try {
    await db.write(Customer).insert({
        Name: input.name, Email: input.email, Country: 'CH', IsActive: true, Notes: null,
    }).run();
} catch (error) {
    if (error instanceof ConflictError && error.code === 'CNQL029') {
        throw new ProcessError('customer.emailTaken', { status: 409 });
    }
    throw error;
}
```

> [!IMPORTANT]
> Import `NotFoundError` from `@codenotch/orm` to catch a missing row of `ctx.data`. The
> `NotFoundError` of `@codenotch/process`, which `require()` throws, is another class.

A write that took too long, or met a passing database error, is tried again by the runtime, up
to 8 times. When every try fails, `run()` throws a `ConflictError` with the code `CNQL030`.

## What `ctx.data` writes

`ctx.data` writes your project's own tables only. Each write is a step of the run: a replay gets
its recorded result back without writing again. To write another project's table, use
`ctx.table(name, { project })`: see [Read and write records](read-and-write.md).

## Next steps

- [Control who can read your data](access-policies.md): give rows to users with `grant`.
- [Query your data](queries.md): the conditions a bulk write uses.
- [Tables and queries](../../reference/orm.md#write-commands): every command and option.
