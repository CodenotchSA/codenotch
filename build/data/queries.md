# Query your data

A query reads the rows of a table that match your conditions, with the columns you choose,
sorted and paged, with their related rows and totals. In a process, you write it in TypeScript
on the table's handle, or in CNQL with `ctx.query()`. Apps run the same queries with the rights
of their visitor.

## Before you begin

- The tables to query: see [Declare a table](tables.md). The examples use its `Customer` and
  `Invoice` tables.
- To read one row by its id, a query is not needed: see [Read and write records](read-and-write.md).

## Write a query

```ts
// processes/list-open-invoices.process.ts
import { process } from '@codenotch/process';
import { Invoice } from '../tables/invoice.table';

export const listOpenInvoices = process({
    id: 'ListOpenInvoices',
    auth: { scope: 'internal' },
    run: async (ctx, input: { customerId: string }) => {
        return await ctx.table(Invoice)
            .filter(i => i.CustomerId.Equal(input.customerId).and(i.Status.NotEqual('Paid')))
            .select(i => ({ number: i.Number, amount: i.Amount, due: i.DueDate }))
            .orderBy('due', 'ASC')
            .limit(50)
            .run();
    },
});
```

- Nothing runs before `run()`: each call only describes the query, and returns a new query.
  Every `run()` runs it again.
- The rows are typed by your `select`: here `{ number: string; amount: string; due: string }[]`.
- `ctx.data.query(Invoice)` builds the same queries, and can end them with a bulk write: see
  [Write in transactions and in bulk](transactions-and-bulk-writes.md).
- The runtime records the rows of each `run()` in the run's journal. Filter, count and add up
  in the query, and return conclusions, not whole tables: a process should wait for a handful
  of rows, not thousands.

## Conditions

`filter` receives the columns of the table and returns a condition, built with methods:

| Method | Keeps the rows whose column… |
| --- | --- |
| `Equal(v)`, `NotEqual(v)` | equals `v`, or does not |
| `GreaterThan(v)`, `GreaterOrEqual(v)`, `LessThan(v)`, `LessOrEqual(v)` | compares with `v` |
| `After(v)`, `OnOrAfter(v)`, `Before(v)`, `OnOrBefore(v)` | the same comparisons, for dates |
| `Between(from, to)` | lies between two values, both included |
| `In([...])`, `NotIn([...])` | is one of the values, or none of them |
| `Like(text)`, `NotLike(text)` | contains the text, or does not |
| `Matches(search)` | holds the words of a search, on a searchable column: see [Search text by words and by meaning](text-search.md) |
| `IsNull()`, `IsNotNull()` | is empty, or is not |

- Combine conditions with `.and()` and `.or()`. Several `filter` calls must all match.
- `Like` means "contains": `%` and `_` are ordinary characters, not wildcards.
- `In([])` matches no row and `NotIn([])` matches every row, so a list that may be empty needs
  no test of its own. `NotIn` with values leaves out the rows whose column is empty: add
  `.or(i.Column.IsNull())` to keep them.
- Test an empty column with `IsNull()`: `Equal(null)` is refused.
- There is no `not()`: use the negative methods.
- A decimal is compared with a string (`'100.50'`) or a whole number (`100`).
- A date is compared with an ISO string (`'2026-12-31'`) or with `db.now()`, the current time of
  the run, where `db` is `ctx.data`. A query does not accept the value of `ctx.now()`: write
  `ctx.now().toISOString()`. A date and time is compared to the millisecond, on every database.

```ts
const db = ctx.data;
const overdue = await ctx.table(Invoice)
    .filter(i => i.Status.Equal('Sent').and(i.DueDate.Before(db.now())))
    .select(i => ({ number: i.Number, customer: i.Customer.Name }))
    .run();
```

You can also write a condition with TypeScript operators: `i => i.Amount > 100 && i.Status !==
'Paid'`. In this form the function is read, not run, so a variable of your code is passed as a
second argument: `filter((i, $) => i.Amount > $.minimum, { minimum: 100 })`. The
[reference](../../reference/orm.md#conditions-written-with-typescript-operators) lists what this
form accepts.

### A column or an operator known only when the code runs

When a screen lets its user choose the column and the operator of a filter, `column(name)`
stands for the column a string names, and `is(operator, ...values)` applies the operator a
string names:

```ts
// processes/filter-invoices.process.ts
import { process, ProcessError } from '@codenotch/process';
import { Invoice } from '../tables/invoice.table';

const columns = ['Number', 'Status', 'Amount', 'DueDate'];

export const filterInvoices = process({
    id: 'FilterInvoices',
    auth: { scope: 'internal' },
    run: async (ctx, input: { column: string; operator: string; values: string[] }) => {
        if (!columns.includes(input.column)) {
            throw new ProcessError('invoice.unknownColumn', { status: 400, message: `No filter on ${input.column}.` });
        }
        return await ctx.table(Invoice)
            .filter(i => i.column(input.column).is(input.operator, ...input.values))
            .select(i => ({ number: i.Number, status: i.Status, amount: i.Amount }))
            .orderBy('number', 'ASC')
            .limit(50)
            .run();
    },
});
```

- `i.column('Status')` builds what `i.Status` builds, in `filter`, `having` and `select`. The
  name is a column of the table the query reads: a relation, a path or an unknown name throws,
  with the closest column. `orderBy` and `groupBy` take the name as it is.
- `is()` takes one of these operators, written exactly: `Equal`, `NotEqual`, `GreaterThan`,
  `GreaterOrEqual`, `LessThan`, `LessOrEqual`, `After`, `OnOrAfter`, `Before`, `OnOrBefore`,
  `Like`, `NotLike`, `Matches`, `Between`, `In`, `NotIn`, `IsNull`, `IsNotNull`, `Missing` and
  `Exists`. It takes as many values as the operator: none for `IsNull`, two for `Between`, any
  number for `In` and `NotIn`, one for the others.
- A value can come as text, as a form sends it: `'true'` or `'false'` on a boolean column,
  `'42'` on a whole number. A value the column cannot hold throws when the query is built.
- `column()` reaches every column of the table, and a process reads with the rights of the
  project. Always check a name that comes from a caller against the columns your screen offers,
  as the example does.

## Choose the columns

`select` returns an object: each key becomes a key of the result rows. Without `select`, a row
holds every column of the table except the `.lazy()` ones. A value can be:

- a column, `i.Amount`, or a column of the parent row through a dot, `i.Customer.Name`;
- a computed value, such as `i.Number.Upper()` or `i.DueDate.DateFormat('yyyy-MM')`;
- a total, such as `i.Amount.Sum()` or `i.Count()`;
- the related rows, read through the relation, as below.

```ts
const customers = await ctx.table(Customer)
    .filter(c => c.IsActive.Equal(true))
    .select(c => ({
        name: c.Name,
        Invoices: c.Invoices(Invoice, i => i
            .filter(x => x.Status.NotEqual('Paid'))
            .select(x => ({ number: x.Number, amount: x.Amount }))),
    }))
    .run();
```

Each customer comes back with an array of its unpaid invoices under `Invoices`: use the
relation's name as the key, since the related rows come back under it. To keep only the
customers that have, or have not, such invoices, test the relation in `filter`:
`c.Invoices.exists(Invoice, i => i.Status.Equal('Sent'))`, or `c.Invoices.isEmpty()`. The
condition of `exists` and `isEmpty` is written as in `filter`, on the columns of the related
rows: `c.Invoices.isEmpty(Invoice, i => i.Status.Equal('Draft').or(i.Status.Equal('Sent')))`.

Inside a relation, and in the condition of `exists` and `isEmpty`, every column is a column of
the related rows. A column of the outer query, such as `c.Name` inside `c.Invoices(…)`, is
refused when the query is built: it would compare each invoice with itself. To compare with the
parent row, name the outer query with `ref('c')`, and its column by its path:
`x.PaidAt.EqualField('c.UpdatedAt')`.

## Totals and groups

When a `select` mixes totals and plain values, the plain values form the groups: one row comes
back per group. A condition on a total goes in `filter`, and applies to the groups.

```ts
const debts = await ctx.table(Invoice)
    .filter(i => i.Status.NotEqual('Paid'))
    .select(i => ({ customer: i.Customer.Name, open: i.Amount.Sum(), invoices: i.Count() }))
    .filter(i => i.Amount.Sum().GreaterThan(1000))
    .orderBy('open', 'DESC')
    .run();
```

The totals are `Sum()`, `Average()`, `Min()`, `Max()`, `Count()` and the others the
[reference](../../reference/orm.md#totals) lists. `Count()` is a number. The sum, the average,
the median and a percentile of a decimal column are text at the column's scale, like the column:
here, `open` is `'1250.00'`. Every total but `Count()` is `null` when no row matches.

## Sort and page

- `orderBy(name, 'ASC' | 'DESC')` sorts by a column or by a key of your `select`. Several calls
  sort by the first, then the next. A dot reaches a column of a parent row:
  `orderBy('Customer.Name', 'ASC')`. An unknown name throws when you call `orderBy`, with the
  closest column.
- `limit(n)` and `offset(n)` page the rows. Always sort a page.
- `first()` keeps one row: `const [row] = await query.first().run();` gives `undefined` when no
  row matches.
- To know how many rows match in all, run a second query that selects `i.Count()`.

## What comes back

- In a process, each value comes back as its type says. An integer, a version, a count and a
  computed number are numbers (`3`). A decimal and a big integer are text, so no digit is lost:
  a decimal at its column's scale (`'40.50'`), and so are the sum, the average, the median and
  a percentile of a decimal column.
- In an app, every number comes back as text, integers and counts included (`'3'`), though
  their type says `number`: convert it with `Number()` before you compute with it.
- A date comes back as `'2026-11-30'`, a date and time as ISO 8601 text in UTC, such as
  `'2026-11-30T08:00:00Z'`, with its fraction of a second when it has one:
  `'2026-11-30T08:00:00.25Z'`.
- A row of a table, unless it is a row of totals, also carries an `Id` key with the row's id,
  even when you do not select it. `.includeIds(false)` leaves it out.

## Write CNQL by hand

CNQL is the query language behind these queries. `ctx.query()` runs a CNQL document you write,
for what the typed form does not cover: unions, queries in several stages, generated rows, or a
[database connector](../integrations/external-databases.md).

```ts
const totals = await ctx.query<{ customer: string; total: string }>(
    `<CNQL xmlns="${ctx.project.name}" Format="list" Limit="20">
        <Invoice>
            <Customer.Name Ref="customer" />
            <Sum Ref="total"><Amount /></Sum>
            <Status Equal="{status}" Hidden="true" />
        </Invoice>
    </CNQL>`,
    { status: 'Sent' });
```

- `xmlns` is your project's name: `ctx.project.name` gives it.
- `Hidden="true"` filters on `Status` without selecting it. Without it, `Status` would be
  selected too, and would form a group of the totals.
- `ctx.query()` returns the values as CNQL answers them: every number as text, as the type of
  `total` says here.
- `{status}` is a placeholder: `ctx.query()` replaces it with the value of the same name in its
  second argument, escaped, so a value can never change the query. Pass values this way, never
  by building the text yourself. A value is a string, a number or a boolean.
- The language is described in [CNQL](../../reference/cnql.md).

## Handle errors

A mistake in a typed query, such as an unknown column or a wrong value, throws as soon as you
build the query, before anything runs. A query the runtime refuses throws a `ProcessError`:

| `code` | Why |
| --- | --- |
| `query.invalid` | The CNQL document is not valid |
| `query.unknownSchema` | The `xmlns` names neither your project, nor one of its database connectors, nor another installed project |
| `query.sourceUnbound` | The database connector the query names is not set up on this runtime |
| `query.accessDenied` | The query reads another project's table that does not grant it |
| `query.unboundArg` | A `{placeholder}` of `ctx.query()` has no value |
| `activity.resultTooLarge` | The rows of one query exceed 16 million characters of JSON |

## Queries in an app

An app reads the tables of its project through `@codenotch/react`, with the conditions of this
page and the rights of its visitor: each table's [access policy](access-policies.md) decides what
the visitor sees. Four methods have other names there: `map`, `sort`, `take` and `skip` stand
for `select`, `orderBy`, `limit` and `offset`. An app never writes: it starts a process that
does. See [Build a React app](../apps/react.md).

## Next steps

- [CNQL](../../reference/cnql.md): the query language, element by element.
- [Tables and queries](../../reference/orm.md): every condition, function and total.
- [Write in transactions and in bulk](transactions-and-bulk-writes.md): update or delete the rows
  a query matches.
