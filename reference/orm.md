# Tables and queries

This page is the reference of `@codenotch/orm` as a project uses it: the builders that declare
tables and document stores, the query methods and their conditions, the write commands of
`ctx.data`, the record operations of `ctx.table()` and `ctx.doc()`, and the errors each one
throws. The guides of [Tables and document stores](../build/data/README.md) show how to use
them; the typings of `@codenotch/orm` and `@codenotch/process`, which your editor shows, give
every signature.

## Where each part comes from

| Name | Package | What it is |
| --- | --- | --- |
| `defineEntity`, `p`, `InferEntity` | `@codenotch/orm` | A table declaration, its column builders, the type of one row |
| `defineDocument`, `d`, `InferDocument` | `@codenotch/orm` | A document store declaration, its shape builders, the type of one document |
| `inc`, `set`, `refTempId` | `@codenotch/orm` | Values of a write |
| `fn`, `cnql`, `sum`, `avg`, `min`, `max`, `stdev`, `count` | `@codenotch/orm` | Functions of a query |
| `ValidationError`, `GuardError`, `ConflictError`, `NotFoundError`, `AccessDeniedError` | `@codenotch/orm` | The errors of a query or a write of `ctx.data` |
| `ctx.table()`, `ctx.tables`, `ctx.doc()`, `ctx.docs`, `ctx.data`, `ctx.query()` | `@codenotch/process` | The data of a project, in a process |
| `ProcessError`, `NotFoundError` | `@codenotch/process` | The errors of `ctx.table()`, `ctx.doc()` and `ctx.query()` |

## Table declaration

`defineEntity({ name, properties, accessPolicy?, signals?, rls?, retention?, extensible? })`:

| Option | Value |
| --- | --- |
| `name` | The exact table name: letters, digits and `_`, not starting with a digit, without `.`. A project declares it once, whatever the letter case. A name that ends in `_rls` or starts with `cnql_`, in any letter case, is refused |
| `properties` | The columns, the managed columns and the relations, each under its exact name |
| `accessPolicy` | Who besides the project's processes may use the table. See [Access policy](#access-policy) |
| `signals` | `true`: every change of a row sends a change signal. Default `false` |
| `rls` | `false`: the table keeps no per-row grants, and its policy cannot use `'rls'`. Default `true` |
| `retention` | `{ days, from }`: a row is deleted `days` days after the date in its column `from`, a `p.date()`, `p.datetime()`, `p.createdAt()` or `p.updatedAt()` column. `days` is a whole number, 1 or more. A row whose `from` is `null` never expires. See [How long rows live](../build/data/tables.md#how-long-rows-live) |
| `extensible` | `true`: processes add columns to the table while the app runs, and its rows carry their values under `custom`. Not on a table of an external database. Default `false`. See [Let users add columns to a table](../build/data/custom-columns.md) |

A column named exactly `Count`, `calc`, `case`, `bool` or `column`, the key column of a
`belongsTo` included, fails the compile: a query offers methods of these names on every row.

### Column types

| Builder | Holds | TypeScript type | Read in a process | A write takes |
| --- | --- | --- | --- | --- |
| `p.uuid()` | A UUID | `string` | Text | A UUID, in either letter case |
| `p.string()` | Text | `string` | Text | A string |
| `p.text()` | Long text | `string` | Text | A string |
| `p.email()` | An email address | `string` | Text | A string |
| `p.int()` | A 32-bit integer | `number` | A number: `3` | An integer |
| `p.bigint()` | A 64-bit integer | `string` | Text | A string of digits, or a `bigint` |
| `p.decimal(precision, scale)` | An exact decimal | `string` | Text, at the column's scale: `'40.50'` | A decimal string. A whole number is also accepted by `ctx.data`. More decimals than the scale are refused |
| `p.boolean()` | `true` or `false` | `boolean` | `true` or `false` | A boolean |
| `p.date()` | A calendar date | `string` | `'2026-11-30'` | `'2026-11-30'`, or `ctx.data.now()` in `ctx.data` |
| `p.datetime()` | A date and a time, in UTC, to the millisecond | `string` | `'2026-11-30T08:00:00Z'`, `'2026-11-30T08:00:00.25Z'` | An ISO 8601 string, or `ctx.data.now()` in `ctx.data` |
| `p.enum([...])` | One of the listed texts | The union of the texts: `p.enum(['Draft', 'Paid'])` is `'Draft' \| 'Paid'` | Text | One of the listed texts. A condition, such as `Equal()`, takes any `string` |

A process reads each value as this table says, through a query of `ctx.table()` or `ctx.data`
and through `read()` and `require()`. An app reads every number as text, integers included.
`ctx.query()` returns the values as CNQL answers them: every number as text.

### Column options

| Option | Applies to | Effect |
| --- | --- | --- |
| `.nullable()` | Every column | Accepts `null`. The type becomes `T \| null` |
| `.primary()` | `p.uuid()` | The table's key. It must be named `Id` |
| `.unique()` | Every column | No two rows hold the same value. `upsertBy` needs it |
| `.index()` | Every column but `p.text()` | The database indexes the column. The key, a `.unique()` column and a `belongsTo` key column are indexed without it. See [Indexes](../build/data/tables.md#indexes) |
| `.default(value)` | Every column but the key | The value a new row gets when its create leaves the column out. Typed by the column, never `null`: on `p.enum()`, one of its values |
| `.defaultNow()` | `p.date()`, `p.datetime()` | The current time as the default |
| `.defaultUuid()` | `p.uuid()` | A new UUID as the default |
| `.maxLength(n)` | `p.string()` | At most `n` characters |
| `.lazy()` | Every column | Left out of whole-row reads; a `select` still reads it by name |
| `.searchable({ language?, languageFrom?, meaning? })` | `p.string()`, `p.text()` | Searched by words with `Matches`, `Rank` and `Highlight`. `language` is the ISO 639-1 code of the words, in lower case, or `'simple'`, the words as written, the default. `languageFrom`, in place of `language`, names the `p.enum()` column that holds the language of each row. `meaning: true` also searches by meaning with `Near`. See [Search text by words and by meaning](../build/data/text-search.md) |

A column has one default at most: a value or a function. A row created without a column that
has a default takes the default, through `ctx.table(…).write()` as through `ctx.data`. A `null`
given to such a column is refused. The type of `insert` still asks for every column that is not
nullable.

### Managed columns

| Declaration | The runtime writes |
| --- | --- |
| `Id: p.uuid().primary()` | Nothing: the id of a new row comes from the write. A table without a key gets this one |
| `CreatedAt: p.createdAt()` | The date and time of the insert |
| `UpdatedAt: p.updatedAt()` | The date and time of the last write |
| `Version: p.version()` | `1` at the insert, then one more at each write. `ifVersion` needs it |

The managed columns are optional, take no option, and keep these names. `ctx.data` refuses a
write that sets one; `ctx.table(…).write()` ignores it. An ordinary column named `CreatedAt`,
`UpdatedAt` or `Version`, in any letter case, fails the compile, and so does a
`p.autoIncrement()` key. `CreatedAt` and `UpdatedAt` take the time of the write: in a process,
the time `ctx.now()` gives, which a process test moves with its clock.

### Relations

| Builder | Options | Effect |
| --- | --- | --- |
| `() => p.belongsTo(Target, { key? })` | `key`: the name of the key column, by default the relation's name followed by `Id` | Creates the key column, typed by the target's key. `.nullable()` lets the row belong to no parent |
| `() => p.hasMany(Target, { belongsTo?, onDelete? })` | `belongsTo`: the name of the target's `belongsTo` relation. `onDelete`: `'refuse'` (default), `'cascade'` or `'setNull'` | Reads the children as an array. Creates no column |
| `() => p.hasOne(Target, { belongsTo?, onDelete? })` | The same | Reads one child, or `null`. Creates no column |

`onDelete: 'setNull'` needs `belongsTo`, and a nullable `belongsTo` on the child.

The target of a `hasMany` or a `hasOne` may also be named by its table, as `{ table: 'Invoice' }`:
`p.hasMany({ table: 'Invoice' }, { belongsTo: 'Customer' })`. It must be a table of the
project. `onDelete: 'setNull'` needs the target's declaration, to check its key. A relation
whose target is not a table of the project fails the compile.

### Access policy

`accessPolicy` names the four audiences, or `everyone` for the four at once; an audience written
next to `everyone` takes its own rights.

| Audience | Value |
| --- | --- |
| `public` | One set of rights, for anonymous callers. Never `'rls'` |
| `external` | One set of rights, for signed-in users outside the organisation |
| `internal` | `{ [role]: rights }`, by role name; `_other` for the roles not listed |
| `system` | `{ [project]: rights }`, by project name; `_other` for the projects not listed. Never `'rls'` |
| `everyone` | One set of rights for every audience. `'rls'` applies to the callers that have a user |

A set of rights is `{ read, create, update, delete, maxCount? }`. `read`, `update` and `delete`
take `'all'`, `'rls'` or `'none'`; `create` takes `'all'` or `'none'`; `maxCount`, a positive
integer, caps the rows of one read. Every audience and every action is written: a missing one
throws a `ValidationError` when the module loads. The CLI reads the policy from the sources: in
place, from a `const` of the same file, or imported from another file of the project with a
relative path. A policy it cannot read fails the compile. See [Control who can read your
data](../build/data/access-policies.md).

## Document store declaration

`defineDocument({ name, shape, accessPolicy?, signals?, audit?, retention? })`:

| Option | Value |
| --- | --- |
| `name` | The exact store name: letters, digits and `_`, not starting with a digit |
| `shape` | The keys of every document, each built with `d`. `Id`, `CreatedAt` and `UpdatedAt` are refused |
| `accessPolicy` | As a table's, without `maxCount` |
| `signals` | `true`: every change of a document sends a change signal |
| `audit` | `true`: every write is recorded in the audit trail |
| `retention` | `{ days }`: a document is deleted `days` days after its last write. `days` is a whole number, 1 or more |

### Document store builders

| Builder | Accepts | TypeScript type |
| --- | --- | --- |
| `d.string()` | Any text | `string` |
| `d.email()`, `d.uuid()` | An email address, a UUID | `string` |
| `d.date()` | An ISO date | `string` |
| `d.datetime()` | An ISO date and time with `Z` or an offset | `string` |
| `d.int()` | A JSON number without a fractional part | `number` |
| `d.number()` | A JSON number | `number` |
| `d.boolean()` | `true` or `false` | `boolean` |
| `d.enum([...])` | One of the listed texts | The union of the texts |
| `d.object({ … })` | A closed object | An object type |
| `d.array(item)` | A list of `item` | An array type |
| `d.json()` | Any JSON, not checked | `unknown` |

`.nullable()` accepts `null` and a missing key. Every other key is required, and an object
refuses the keys it does not declare. `documentSchema(store)` returns the shape as JSON Schema.

## Queries

A query starts from `ctx.table(Invoice)` or `ctx.data.query(Invoice)`, where `Invoice` is a
table declaration, and runs with `run()`. Every method returns a new query.

| Method | Effect |
| --- | --- |
| `filter(condition, params?)` | Keeps the rows that match. Several calls must all match |
| `select(shape, params?)` | The keys and values of each result row |
| `orderBy(name, 'ASC' \| 'DESC')` | Sorts by a column, a key of the `select`, a column of a parent row through a dot (`'Customer.Name'`), or a function `r => r.key`. Calls add up |
| `limit(n)`, `offset(n)` | Pages the rows |
| `first()` | Keeps one row: the same as `limit(1)` |
| `groupBy(...keys)` | Replaces the automatic groups with the listed columns |
| `addGroupBy(key)` | Adds a group without selecting it |
| `having(condition)` | A condition on totals, the same as a `filter` that holds a total |
| `ref(alias)` | Names the table, so a condition can name a column by its path: `'i.DueDate'` |
| `join(stage, j => j.on(…))` | Joins the rows of a stage built with `ctx.data.stage(id, query)`, read in `select` under the stage's id. The rows without a matching stage row stay, with the stage's values `null`, unless `j.required()`. `j.nested()` puts the stage row under its key |
| `includeIds(false)` | Leaves out the `Id` key every row of a table carries |
| `format('list')` | Returns related rows flat, one row per parent and child |
| `toXml()` | The query as a CNQL document, without running it |
| `run()` | Runs the query and resolves with the rows |

`withCount()` exists, but `run()` returns the rows only, not the count.

`orderBy`, `groupBy` and `addGroupBy` know only the columns the table declares, and follow a
dot through its relations: an unknown name throws when you call them, with the closest name, as
in `Unknown column "Nope" on Contacts (through Contact)`.

### Conditions

| Method | Keeps the rows whose value… |
| --- | --- |
| `Equal(v)`, `NotEqual(v)` | equals `v`, or does not |
| `GreaterThan(v)`, `GreaterOrEqual(v)`, `LessThan(v)`, `LessOrEqual(v)` | compares with `v` |
| `After(v)`, `OnOrAfter(v)`, `Before(v)`, `OnOrBefore(v)` | the same comparisons |
| `Between(from, to)` | lies between the two values, both included. On columns only |
| `In([...])`, `NotIn([...])` | is one of the values, or none. `In([])` matches no row, `NotIn([])` every row. `NotIn` with values leaves out the empty values |
| `Like(text)`, `NotLike(text)` | contains the text, or does not. No wildcards; an empty text is refused |
| `Matches(search)` | holds the words of the search. On a `.searchable()` column only |
| `IsNull()`, `IsNotNull()` | is empty, or is not. `Equal(null)` is refused |
| `EqualField('alias.Column')` | equals another column, named by its path |
| `is(operator, ...values)` | the operator a string names, with as many values as it takes: `i.Amount.is('GreaterThan', '100')`. The name is one of `Equal`, `NotEqual`, `GreaterThan`, `GreaterOrEqual`, `LessThan`, `LessOrEqual`, `After`, `OnOrAfter`, `Before`, `OnOrBefore`, `Like`, `NotLike`, `Matches`, `Between`, `In`, `NotIn`, `IsNull`, `IsNotNull`, and `Missing` and `Exists`, the same as `IsNull` and `IsNotNull` |
| `a.and(b)`, `a.or(b)` | both match, or either. They apply from left to right; nest a call to group |

A decimal is compared with a decimal string or a whole number; a date with an ISO string or with
`ctx.data.now()`, a date and time to the millisecond; a UUID in either letter case.

`row.column(name)` is the column a string names, a column of the table the query reads, in
`filter`, `having` and `select`. An unknown name, a relation or a path throws, with the closest
column. Its operators take any value and check it against the column's type when the query is
built; a boolean and a whole number may come as text, `'true'` or `'42'`. Check a name that
comes from a caller against the columns you offer: `column()` reaches every column.

### Conditions written with TypeScript operators

A condition may use TypeScript operators. The function is then read as text, not run.

| You write | It means |
| --- | --- |
| `>`, `>=`, `<`, `<=`, `===`, `!==` | The comparisons |
| `x.Col == null`, `x.Col != null` | `IsNull()`, `IsNotNull()` |
| `&&`, `\|\|`, parentheses | `and`, `or` |
| `x.Flag`, `!x.Flag` | A boolean column is `true`, or `false` |
| `x.Col.includes('text')` | `Like` |
| `['a', 'b'].includes(x.Col)` | `In` |
| `x.Rel.some(r => …)`, `x.Rel.length === 0` | A related row matches; there is none |
| `x.Col.toUpperCase()`, `.toLowerCase()`, `.trim()`, `.length` | `Upper`, `Lower`, `Trim`, `Length` |
| `+`, `-`, `*`, `/` on numbers, `??` | Arithmetic, `Coalesce` |

- A variable of your code is passed in a second argument: `filter((i, $) => i.Amount > $.min,
  { min: 100 })`. The function must read every key it receives.
- A date is compared with `db.now()`, where `db` is `ctx.data`, or with `new Date('2026-01-01')`.
- Regular expressions, `startsWith`, `endsWith`, `%`, `Math.abs`, date getters such as
  `getMonth()` and a negation of a whole group `!(a && b)` are refused, with a message that says
  what to write instead.

### Computed values

| Methods | On |
| --- | --- |
| `Upper()`, `Lower()`, `Trim()`, `Length()`, `SubString(start, end)`, `CharIndex(text)`, `PadStart(n, char?)`, `PadEnd(n, char?)`, `Concat(...parts, { Separator }?)` | Text |
| `Add(...)`, `Multiply(...)`, `Divide(v)`, `Round(digits?, { Truncate }?)`, `Ceil()`, `Floor()`, `Sign()`, `StepRound(step, mode?)` | Numbers |
| `row.calc('Total - Paid')` | A formula of the row's columns, with `+`, `-`, `*`, `/`: the only way to subtract |
| `DatePart(part)`, `DateFormat(pattern)`, `DateAdd({ Part, Value })`, `DateDiff(to)`, `Timestamp(unit?)` | Dates |
| `Cast(to)`, `Coalesce(...)`, `Default(fallback)` | Every value |
| `row.case(w => w.when(…, v).else(v))`, `row.bool(condition)` | A value chosen by conditions; a condition as a boolean |
| `fn.DateNow()`, `fn.DateTimeNow()`, `fn.Greatest(...)`, `fn.Least(...)`, `fn.DateParse(text)` | No column: the database's clock, the largest or smallest value, a parsed date |
| `Rank(search)`, `Highlight(search)` | On a `.searchable()` column: a score of the match, higher for a better one; the passage holding the words, escaped for HTML, each word found in `<mark>`. `Highlight` goes in `select` only |
| `Near(search)` | On a column searched by meaning: how close its meaning is to the search's, from -1 to 1; `null` while the row has no vector |

A computed value has the comparison methods of a column, so a condition can use it.

`fn.DateNow()` and `fn.DateTimeNow()` in a condition read the database's clock, which a process
test does not move: to compare with the time of the run, use `ctx.data.now()`.

### Totals

| Method | Gives |
| --- | --- |
| `Sum()`, `Average()`, `Min()`, `Max()`, `StDev()` | The total, the average, the smallest, the largest, the standard deviation |
| `Count()`, `Count({ Distinct: true })` | The number of values that are not empty; of different values |
| `row.Count()` | The number of rows |
| `Median()`, `Percentile(q, { PartitionBy, Order }?)` | The middle value; the value below which the share `q` of the rows falls |

The plain values selected next to a total form the groups, one result row per group. A
condition that holds a total applies to the groups. `sum`, `avg`, `min`, `max`, `stdev` and
`count` are the same totals as functions: `sum(i.Amount)`.

`Count()` is a `number`, never `null`. On a decimal column, `Sum`, `Average`, `Median` and
`Percentile` are typed `DecimalString | null`: text at the column's scale, such as `'54.50'`. On
any other column, and `StDev` always, they are a `number | null`. `Min` and `Max` keep the type
of the column. Every total but `Count` is `null` when there is no row. `Median` and `Percentile`
leave out the empty values.

### Related rows

| In `select` | Gives |
| --- | --- |
| `Rel: row.Rel(Target, r => r.select(…))` | The related rows, as an array for a `hasMany`, an object for a `belongsTo` or a `hasOne` |
| `row.Parent.Column` | One column of the parent row, flat in the result |

Inside the relation, `filter`, `select`, `orderBy`, `limit`, `offset` and `withCount` apply to
the rows of each parent; `required()` keeps only the parents that have a related row. A
`filter` inside a `belongsTo` or a `hasOne` drops the rows whose related row fails it. In
`filter`, `row.Rel.exists(Target, r => …)` and `row.Rel.isEmpty(Target?, r => …)` keep the rows
that have, or have not, a matching related row. Their condition is written as in `filter`, on
the columns of the related rows: `and`, `or`, `In`, `Between`, a computed value, a comparison of
two of their columns.

Inside a relation, and in the condition of `exists` and `isEmpty`, a column of the outer query
is refused when the query is built. To compare a related row with its parent, name the outer
query with `ref('c')` and its column with `EqualField('c.Column')`.

## Write commands

`ctx.data.write(Invoice)`, where `Invoice` is a table declaration, gives the commands of one
row. Each one runs with `run()`, or joins a transaction in `ctx.data.exec([...])`.

| Command | Options | Effect |
| --- | --- | --- |
| `insert(data, options?)` | `tempId`, `grants` | Creates a row. Without `Id`, its id comes from `ctx.uuid()`. Can nest child rows under their relation |
| `update(id, data, options?)` | `ifVersion`, `grants`, `revokes` | Changes the columns given. The row must exist |
| `upsert(id, data, options?)` | `grants`, `revokes` | Changes the row, or creates it |
| `upsertBy(column, data, options?)` | `require: 'existing'`, `grants`, `revokes` | The same, finding the row by a `.unique()` column |
| `delete(id, options?)` | `ifVersion`, `onDelete`, `maxAffected` | Deletes the row and applies the relations' `onDelete` rules. `onDelete` covers the keys no relation declares; `maxAffected` caps the rows the cascade touches |
| `writeGraph(id, graph, options?)` | `mode: 'merge' \| 'replace'`, `ifVersion`, `grants`, `revokes` | Writes a row and its child rows |
| `grant(id, { user, read?, update?, delete? })` | | Gives a user rights on the row |
| `revoke(id, user)` | | Takes back all of a user's rights on the row |

A grant in `grants` is `{ user, read?, update?, delete? }`; `revokes` lists user ids. Deleting
a row deletes all its grants in the same transaction, the rows a cascade deletes included.

`run(options?)` runs the command, or the list of `exec`. Its one option, `undoOnFailure: true`,
has the write undone if the run fails later; without it, a write that succeeded stays.

### Bulk writes

| Command | Options | Effect |
| --- | --- | --- |
| `ctx.data.exec([...commands])` | | Runs the commands in order, in one transaction |
| `query.update(data, options)` | `maxAffected` (required), `dryRun` | Changes every row the query matches |
| `query.delete(options)` | `maxAffected` (required), `dryRun`, `onDelete` | Deletes every row the query matches, with their dependents |
| `query.select(…).insertInto(Target, options)` | `maxAffected` (required), `dryRun` | Inserts one row in `Target` per row of the query; each key of the `select` is a column of `Target` |
| `query.from(stage)` | | Feeds a bulk `update` or `delete` from a stage, built with `ctx.data.stage(name, query)` |

`maxAffected` is a positive integer, or `'*'` for every matching row. A bulk write refuses
`select` (except before `insertInto`), `orderBy`, `limit`, `offset`, `first` and `withCount`.

### Values

| Value | Effect |
| --- | --- |
| `null` | Clears the column |
| A key left out | Keeps the column's value |
| `undefined` | Refused |
| `inc(amount)` | Adds to an integer or decimal column, in the database |
| `set(row => …)` | Computes the value from the row's own columns, in the database. Refused by `insert` |
| `refTempId(name)` | In a key column: the id of the row an earlier command of the same `exec` created with `tempId: name` |

### The journal

| Command | Effect |
| --- | --- |
| `ctx.data.rollback(transactionId, { dryRun? })` | Undoes a write. Refused when a row changed since |
| `ctx.data.archive(transactionId)` | Settles a write: it can no longer be undone |
| `ctx.data.flush({ tx })`, `ctx.data.flush({ before })` | Deletes the record of one write, or of every write recorded before the one named. They can no longer be undone |

Each runs alone, never inside `exec`. The runtime deletes the record of a write
`JOURNAL_TTL_DAYS` days after it, 7 by default: the write can then no longer be undone, by
`rollback` or when its run fails.

### The result

`run()` of a write resolves with `{ transactionId, rows, affected }`:

| Field | Holds |
| --- | --- |
| `transactionId` | The id the write is recorded under, for `rollback`. `null` when nothing was recorded, such as a dry run |
| `rows` | The database's answer, one entry per command: the saved row, or `{ Affected: n }` |
| `affected` | For a bulk write, the number of rows touched. `null` for the other commands |

## Record operations

`ctx.table(Invoice)`, `ctx.tables.Invoice` and `ctx.table('Invoice', { project? })` give the
record operations of a table, next to its query methods. `ctx.doc(Preferences)`,
`ctx.docs.preferences` and `ctx.doc('preferences', { project? })` give those of a document
store.

| Operation | On a table | On a document store |
| --- | --- | --- |
| `read(key)` | The row by its id, or the first row matching `{ column: value }`; or `null` | The document by its id, with `Id`; or `null` |
| `require(key)` | The same, or throws `NotFoundError` | The same, or throws `NotFoundError` |
| `write(id, data, options?)` | Creates or merges. `options.grants`: `[{ user, access: 'r' \| 'ru' \| 'rud' }]` | Creates or merges at the top level |
| `patch(id, ops, options?)` | `add`, `replace` or `remove` on `/Column` | Every JSON Patch operation, at any depth |
| `delete(id, options?)` | Deletes the row; refused when it does not exist | Deletes the document |
| `addColumn({ name, type, label?, values? })` | Adds a column to an extensible table; `type` is `text`, `number`, `date`, `datetime`, `boolean` or `enum`, an `enum` taking its `values`. Resolves with `{ name, type, label }`, and `values` for an `enum` | None |
| `columns()` | The columns added to an extensible table, sorted by name | None |
| `changeColumn(name, { name?, label?, type?, values? })` | Changes an added column: what is given changes, the rest stays. A new type converts every value the rows hold, or the call is refused and nothing changes. Resolves with the column as it is stored | None |
| `dropColumn(name, options?)` | Removes an added column and its values. Resolves with `{ transactionId }`, `null` when the table had no such column; `ctx.data.rollback(transactionId)` brings the column back | None |
| `waitChange(id?)` | Waits for the next change of the row, or of any row | The same, for documents |
| `streamChanges(id?)` | Answers an HTTP request with a stream of changes | The same, for documents |

`write`, `patch` and `delete` take `options.undoOnFailure`: `true` has the write undone if the
run fails later. Without it, a write that succeeded stays. `read()` and `require()` of a table
return each value as a query does: see [Column types](#column-types). On an extensible table,
`write` and `patch` take the values of the added columns under `custom`, and a row comes back
with them: see [Let users add columns to a table](../build/data/custom-columns.md).

## Errors

### Errors of `@codenotch/orm`

A query or a write of `ctx.data` refused before it runs, or by the database, throws one of these
classes, with the code in `code`:

| Code | Class | Means |
| --- | --- | --- |
| none | `ValidationError` | A wrong name or value, while the query or the write is built |
| `CNQL900` | `GuardError` | A column used as a plain JavaScript value in a callback |
| `CNQL901` | `GuardError` | A condition built in a callback and not returned, as in an `if` |
| `CNQL902` | `GuardError` | A bulk write without `maxAffected` |
| `CNQL021` | `GuardError` | More rows match than `maxAffected` allows. Nothing is written |
| `CNQL022` | `ConflictError` | The row is no longer at the version `ifVersion` gives |
| `CNQL029` | `ConflictError` | A key or a unique value is already taken. A `write` or a `patch` of `ctx.table()` throws it too |
| `CNQL030` | `ConflictError` | A rollback names a transaction the journal refuses: unknown, archived, or whose record is deleted; or a write the runtime gave up after 8 tries |
| `CNQL031` | `ConflictError` | A rollback meets a row changed since |
| `CNQL028` | `NotFoundError` | A row the write needs is not there |
| `CNQL016`, `CNQL017`, `CNQL020` | `AccessDeniedError` | The caller may not use a table the write touches, or the write targets what is never written, such as a database connector |
| any other | `ValidationError` | The database refuses the write, such as a delete a relation refuses (`CNQL039`) |

`ConflictError` and `NotFoundError` also carry `transactionId`. The `NotFoundError` of
`@codenotch/orm` is not the one of `@codenotch/process`.

### Errors of `ctx.table()`, `ctx.doc()` and `ctx.query()`

These throw a `ProcessError` of `@codenotch/process`, with the code in `code`. A key or a unique
value already taken, in a `write` or a `patch` of `ctx.table()`, throws the `ConflictError` of
`@codenotch/orm` instead, code `CNQL029`.

| Code | Means |
| --- | --- |
| `datastore.writeRejected` | The database refused the write, or a document does not fit its store's shape |
| `datastore.writeFailed` | The database could not be reached, after the runtime tried again |
| `datastore.accessDenied` | Another project's table or store does not grant this access |
| `datastore.invalidPatch` | A `patch()` operation a table does not take |
| `datastore.invalidGrants` | A grant whose user is not a user id, or whose access is not `'r'`, `'ru'` or `'rud'` |
| `table.missingFields` | A write that creates a row leaves out a non-nullable column that has no default |
| `table.invalidId` | A table id that is not a UUID |
| `table.invalidKey` | A key of `read()` that is not a column of the table |
| `table.relationsUnsupported` | A write that names a relation instead of its key column |
| `table.unknown` | No table of this name |
| `query.invalid` | A CNQL document that is not valid |
| `query.unknownSchema` | An `xmlns` that names nothing the runtime knows |
| `query.sourceUnbound` | A database connector that is not set up on this runtime |
| `query.accessDenied` | A table the project may not read |
| `query.unboundArg`, `query.invalidArg` | A placeholder of `ctx.query()` without a value, or with a value that is not a string, a number or a boolean |
| `activity.resultTooLarge` | Rows over 16 million characters of JSON |
