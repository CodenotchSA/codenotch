# Let users add columns to a table

Some tables need columns nobody knows when the project is written: a list of contacts to which
each team adds its own fields. This page shows how to declare such a table, add a column while
the app runs, change or remove it, write and read its values, and filter and sort by them.

## Before you begin

- A table: see [Declare a table](tables.md).
- The record operations and the queries of a table: see [Read and write
  records](read-and-write.md) and [Query your data](queries.md).

## Declare the table extensible

```ts
// tables/contact.table.ts
import { defineEntity, p, type InferEntity } from '@codenotch/orm';

export const Contact = defineEntity({
    name: 'Contact',
    extensible: true,
    properties: {
        Id: p.uuid().primary(),
        Name: p.string(),
        UpdatedAt: p.updatedAt(),
    },
});

export type IContact = InferEntity<typeof Contact>;
```

`extensible: true` lets your processes add columns to the table without a deployment. The
columns you declare stay as they are, and so do the rows the table holds.

Your processes read and write the added columns. The table queries of an app, OData, exports
and imports, and the portal's Data explorer know only the columns you declared: to show the
values of an added column in an app, return them from a process.

- Only a table of the project is extensible, never a table of an
  [external database](../integrations/external-databases.md).
- An extensible table must not declare a column named `custom`, in any letter case: `custom`
  holds the values of the added columns.
- On PostgreSQL, the name of an extensible table has at most 51 characters.
- To make the table no longer extensible, remove `extensible: true`, run
  `cn project history drop-extension Contact`, and deploy with destructive changes allowed: see
  [Change a table safely](schema-changes.md). The added columns and their values are deleted.
  The table and the columns you declared stay.

## Add a column

`addColumn()` adds a column to the table. Call it from a process, for example the one behind
the screen where an administrator manages the fields:

```ts
// processes/add-contact-field.process.ts
import { process, type AddedColumnType } from '@codenotch/process';
import { Contact } from '../tables/contact.table';

export const addContactField = process({
    id: 'AddContactField',
    auth: { scope: 'internal' },
    run: async (ctx, input: { name: string; type: AddedColumnType; label?: string; values?: string[] }) => {
        return await ctx.table(Contact).addColumn(input);
    },
});
```

It resolves with the column as it is stored: `{ name: 'Segment', type: 'text', label: 'Customer segment' }`.

| Type | What the column holds |
| --- | --- |
| `text` | A text of 500 characters at most |
| `number` | A number, with up to 8 decimals |
| `boolean` | `true` or `false` |
| `date` | A date: `'2026-12-17'` |
| `datetime` | A date and time: `'2026-12-17T10:30:00Z'` |
| `enum` | One of the texts you give in `values` |

An `enum` column takes its choices in `values`:

```ts
await ctx.table(Contact).addColumn({
    name: 'Segment',
    type: 'enum',
    label: 'Customer segment',
    values: ['SMB', 'Mid-market', 'Enterprise'],
});
```

- `values` holds 1 to 1000 texts of 1 to 500 characters, each given once. Letter case counts:
  `'SMB'` and `'smb'` are two values.
- `values` goes with the type `enum` only. The stored column carries `values`, in the order
  you gave them.
- A row holds one of the values as a text. You read it, filter by it and sort by it as a text.

- The name is made of letters, digits and `_`, starts with a letter or `_`, and has at most 128
  characters. Two names that differ only by their letter case are the same column.
- The label is optional: the text your screens show for the column, 256 characters at most.
- Adding a column that exists, with the same type, changes nothing and resolves with the
  stored column. You can call `addColumn()` again safely. For an `enum`, the values must be the
  stored ones, in the same order.
- A name, a type, a label or values that cannot be used, and a name that exists with another
  type or other values, throw a `ProcessError` with the code `table.columnRefused`.
- `undoOnFailure` does not apply to `addColumn()`: a column added by a run that fails later
  stays.
- An added column belongs to the table, for every user. A process adds columns to the tables of
  its own project only.

`columns()` lists the added columns, sorted by name:

```ts
const fields = await ctx.table(Contact).columns();
// [{ name: 'Score', type: 'number', label: null }, { name: 'Segment', type: 'text', label: 'Customer segment' }]
```

## Change a column

`changeColumn()` changes the name, the label, the type or the values of an added column. Give
only what changes:

```ts
const contacts = ctx.table(Contact);

await contacts.changeColumn('Segment', { name: 'Tier', label: 'Tier' });
await contacts.changeColumn('Score', { type: 'text' });
await contacts.changeColumn('Tier', { values: ['SMB', 'Mid-market', 'Enterprise', 'Public'] });
```

It resolves with the column as it is stored after the change.

- A new name keeps the values: every row holds under `Tier` what it held under `Segment`.
  The former name is free again.
- An empty label, `''`, removes the label.
- A new type converts the values the rows hold. A value converts when it reads as the new
  type, as a text you would write does: `'42'` becomes the number 42, the number `12.5` the
  text `'12.5'`. Any type converts to `text`.
- To make a column an `enum`, give `type: 'enum'` and its `values`. To change the choices of an
  `enum`, give `values` alone.
- When one value does not read as the new type, or is not among the new `values`, nothing
  changes: the call throws `table.columnRefused`, and its message says how many values are in
  the way. Correct or clear them, then call again.
- A column the table does not have, and a name another added column has, throw
  `table.columnRefused` too.
- `undoOnFailure` does not apply to `changeColumn()`. To go back, call it again with the former
  name, label or type.

## Remove a column

`dropColumn()` removes an added column and every value the rows hold for it:

```ts
const { transactionId } = await ctx.table(Contact).dropColumn('Tier');
```

- The rows stay, and so do the other columns.
- The name is free: you can add a column with it again. It starts without values.
- A column the table does not have removes nothing: `transactionId` is `null`. You can call
  `dropColumn()` again safely.
- `{ undoOnFailure: true }` brings the column back with its values when the run fails later:
  see [Handle errors](../processes/errors.md#undo-a-write-when-the-run-fails).

A removed column can come back. `dropColumn()` is recorded like the deletion of a row, so
rolling back its transaction restores the column and its values:

```ts
await ctx.data.rollback(transactionId).run();
```

- The rollback works while the journal holds the transaction: see [Write in transactions and
  in bulk](transactions-and-bulk-writes.md).
- It is refused with a `ConflictError` (code `CNQL031`) when a row that held a value for the
  column was deleted since. Roll back the deletion of that row first.
- It is refused when you added a column with the same name since. Remove or rename that column
  first.
- In the same way, the rollback of a deleted row is refused while a column it held a value for
  is removed. Roll back the removal of the column first.

## Write the values

The values of the added columns go under `custom`, next to the columns you declared:

```ts
const id = ctx.uuid();
await ctx.table(Contact).write(id, {
    Name: 'Ada Lovelace',
    custom: { Segment: 'Gold', Score: 12.5 },
});

await ctx.table(Contact).write(id, { custom: { Segment: 'Silver', Score: null } });
```

- A value writes the added column for this row. `null` clears it.
- A name you leave out keeps its value.
- A value is a text, a number or a boolean. A text is read as the type of the column: `'12'`
  is the number 12 for a `number` column, `'2026-12-17'` a date for a `date` column, an ISO
  string a date and time for a `datetime` column.
- A name that is not an added column, or a value its column cannot hold, fails the write with
  `datastore.writeRejected`. Nothing is written, the declared columns included. A text that is
  not one of the `values` of an `enum` column fails the same way.
- `patch()` sets one value with `add` or `replace` on the path `/custom/Segment`, and clears it
  with `remove`.
- The `insert`, `update` and `upsert` commands of `ctx.data.write(Contact)` take `custom` too,
  and so does a row nested in an `insert` or a `writeGraph`: see [Write in transactions and in
  bulk](transactions-and-bulk-writes.md). A mass update takes none.

## Read the values

A row of an extensible table comes back with `custom`: an object with the values the row
holds, by column name.

```ts
const contact = await ctx.table(Contact).require(id);
// { Id: '…', Name: 'Ada Lovelace', UpdatedAt: '…', custom: { Segment: 'Silver' } }
```

- A column the row has no value for is absent from `custom`. A row without any value has
  `custom: {}`.
- A `number` column comes back as a number, a `boolean` as `true` or `false`, a `date`, a
  `datetime` and an `enum` as text.
- `read()`, `require()` and every query without `select` return `custom`.

## Filter, select and sort

In a query, `custom(name)` stands for the value of one added column:

```ts
// processes/find-contacts.process.ts
import { process, ProcessError } from '@codenotch/process';
import { Contact } from '../tables/contact.table';

export const findContacts = process({
    id: 'FindContacts',
    auth: { scope: 'internal' },
    run: async (ctx, input: { field: string; operator: string; values: string[] }) => {
        const fields = await ctx.table(Contact).columns();
        if (!fields.some(field => field.name === input.field)) {
            throw new ProcessError('contact.unknownField', { status: 400, message: `No field ${input.field}.` });
        }
        return await ctx.table(Contact)
            .filter(c => c.custom(input.field).is(input.operator, ...input.values))
            .select(c => ({ id: c.Id, name: c.Name, value: c.custom(input.field) }))
            .orderBy(c => c.custom(input.field), 'DESC')
            .limit(50)
            .run();
    },
});
```

- `c.custom('Segment')` is the value of the row, or `null` when the row has none. Use it in
  `filter`, in `select` under the key you choose, and in `orderBy` with the function form.
- It takes the conditions `Equal`, `NotEqual`, `GreaterThan`, `GreaterOrEqual`, `LessThan`,
  `LessOrEqual`, `After`, `OnOrAfter`, `Before`, `OnOrBefore`, `Like`, `NotLike`, `In`, `NotIn`,
  `IsNull` and `IsNotNull`, and `is(operator, ...values)` for an operator named by a string.
- A value can come as text, as a form sends it: the database reads it as the column's type.
  `'12.5'` and `12.5` are the same value for a `number` column.
- The name of a column nobody added fails the query when it runs, and so does a value its
  column cannot read. Check a name that comes from a caller against `columns()`, as the example
  does.
- A relation reads its own table: its whole rows carry `custom`, and `custom(name)` works in
  its `select` and in its `filter`, not in its `orderBy`. The rows of a stage and of a union
  carry no `custom`.
- The filter of a mass update and of a mass delete takes `custom(name)` too.
- `ctx.table(Contact)` and `ctx.tables.Contact` type `custom` and `custom(name)` from the
  declaration. Through `ctx.table('Contact')` they work the same, without types.

## Next steps

- [Query your data](queries.md): the conditions, the columns and the sort of a query.
- [Change a table safely](schema-changes.md): what a deployment does when a declaration changes.
- [Tables and queries](../../reference/orm.md): every option of a declaration.
