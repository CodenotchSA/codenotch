# CNQL

CNQL is the query language of Codenotch: one XML document that reads the tables of a project,
or a database connector, under the access policies of the caller who sends it. This page
describes the language element by element, with an example for each construct, and where a
document can be sent.

The examples use a project named `shop` with three tables:

- `customers`, with the columns `Name` and `IsActive`, and the relation `Orders` to its orders;
- `products`, with the columns `Name` and `Description`, a text searchable by its words and by
  its meaning;
- `orders`, with the columns `Quantity`, `Total` (a decimal), `Status`, `OrderedAt` (a date)
  and `Note`, the relation `Customer` through the key column `CustomerId`, and the relation
  `Product` through `ProductId`.

## Where CNQL runs

| From | How | Runs as |
| --- | --- | --- |
| A process | `ctx.query(document, args)`. The typed queries of `ctx.table()` and `ctx.data` are compiled to CNQL too. See [Query your data](../build/data/queries.md) | The project, which reads all its own tables |
| An HTTP client | `GET /<uri>/cnql?q=<document>`, or `POST /<uri>/cnql` with the document as a JSON string, or as XML with the content type `application/xml`. The answer is `{ rows, totalCount }`. `POST /<uri>/export` answers the rows as a CSV or JSON file: see [Export and import data](../build/data/export-and-import.md) | The caller: a signed-in user, an API token, or an anonymous visitor |
| An AI agent | The `query_data` tool of the project's MCP endpoint. See [Expose tools to AI agents](../build/project-api/agent-tools.md) | The agent's token |
| A terminal | `cn project query '<document>'`, which adds the project's name as `xmlns` when the document has none | The user the CLI is signed in as. An Admin of a development runtime reads every row, whatever the access policies grant |

`<uri>` is the address the project answers under. In a process, `ctx.query()` also replaces each
`{name}` placeholder of the document with the value of the same name in `args`, escaped: pass
every value this way. The language itself has no placeholders.

## The document

```xml
<CNQL xmlns="shop" Format="list" Limit="50">
  <orders>
    <Status />
    <Total />
  </orders>
  <CNQL.OrderBy><DESC Field="Total" /></CNQL.OrderBy>
</CNQL>
```

- The root `<CNQL>` holds exactly one source, such as a table, optionally followed by one
  `<CNQL.OrderBy>`; or a list of [stages](#stages).
- Element and attribute names are case-sensitive: `Average`, not `average` or `Avg`.

| Root attribute | Meaning |
| --- | --- |
| `xmlns` | The name of the project, of one of its database connector parameters, or of another installed project, spelled in its exact letter case: a name in another letter case is refused. Required |
| `Format` | `object`, the default, nests related rows as objects and arrays. `list` returns flat rows |
| `Limit`, `Offset` | Page the rows. Put a limit on every query that explores data |
| `WithCount` | `true`: the HTTP answer's `totalCount` counts every matching row, before `Limit` |
| `IncludeIds` | `false`: rows do not carry the `Id` key that the `object` format adds to each row of a table |
| `Result` | In a document with stages, the stage whose rows are returned |
| `v` | `1`: a strict read. An attribute or an element the language does not know is refused (`CNQL101`) |

Without `v="1"`, an attribute the language does not know on a column is ignored: a misspelled
filter, such as `<Status Equals="paid" />`, filters nothing, and the query returns more rows than
you meant. Write `v="1"` on the documents you write by hand.

## What comes back

| Column | Value |
| --- | --- |
| Every number: integers, decimals, counts, totals, computed values | Text: `"1"`, `"29.90"`. A decimal column keeps its scale; a computed value is the shortest text that holds it |
| A date | `"2026-11-30"` |
| A date and time | ISO 8601 text, in UTC, with its fraction of a second when it has one: `"2026-11-30T08:00:00.25Z"` |
| A boolean | `true` or `false` |
| An empty value | `null` |

Every table has an `Id` column, a UUID. It also has `CreatedAt`, `UpdatedAt` and `Version` when
its declaration does.

This is what CNQL answers, over HTTP and to `ctx.query()`. The typed queries of a process read
integers and counts back as numbers: see [Query your data](../build/data/queries.md#what-comes-back).

## Columns

The children of the source select its columns. `Ref` renames a column in the result, and a
dotted name reads a column of a parent row, through a relation to one row:

```xml
<CNQL xmlns="shop" Format="list" Limit="50">
  <orders Ref="o">
    <Quantity />
    <Total Ref="amount" />
    <Customer.Name Ref="customer" />
    <Literal Ref="source">web</Literal>
  </orders>
</CNQL>
```

`<Literal Ref="…">text</Literal>` adds a constant column, and `<Null Ref="…" />` an empty one.

## Filters

### On a column

A filter written as an attribute of a column also selects the column. `Hidden="true"` filters
without selecting:

```xml
<CNQL xmlns="shop" Format="list" Limit="50">
  <orders>
    <Total GreaterThan="100" />
    <Status In="shipped,delivered" Hidden="true" />
    <OrderedAt OnOrAfter="2026-07-01" Before="2026-08-01" Hidden="true" />
  </orders>
</CNQL>
```

| Attribute | Keeps the rows whose column… |
| --- | --- |
| `Equal`, `NotEqual` | equals the value, or does not |
| `GreaterThan`, `GreaterOrEqual`, `LessThan`, `LessOrEqual` | compares with the value |
| `After`, `OnOrAfter`, `Before`, `OnOrBefore` | the same comparisons, for dates |
| `Like`, `NotLike` | contains the text, or does not. `%` and `_` are ordinary characters |
| `In`, `NotIn` | is one of the comma-separated values, or none of them |
| `Matches` | holds the words of a search, on a searchable column: see [Search](#search) |
| `IsNull="true"`, `IsNotNull="true"` | is empty, or is not |
| `EqualField` | equals another column, named by its path, such as `o.OrderedAt` |

Several filters of a scope must all match. Values are written in the document: a date as
`yyyy-MM-dd`, a date and time as ISO 8601 text in UTC, to the millisecond when you need it
(`2026-07-01T08:30:00.250Z`). A value compared with a text column is compared as text, whatever
it looks like. A date or a date and time is compared as the instant it names, on every database.

### The `<Filter>` block

A `<Filter>` child of the source holds conditions as elements. Each names its column with
`Field`, written `alias.Column`, and its value with `Value`, or another column with `Ref`:

```xml
<CNQL xmlns="shop" Format="list" Limit="50">
  <orders Ref="o">
    <Total />
    <Filter>
      <Or>
        <Equal Field="o.Status" Value="pending" />
        <And>
          <Equal Field="o.Status" Value="shipped" />
          <Between Field="o.Total" From="100" To="500" />
        </And>
      </Or>
    </Filter>
  </orders>
</CNQL>
```

- The comparison elements are `<Equal>`, `<NotEqual>`, `<GreaterThan>`, `<GreaterOrEqual>`,
  `<LessThan>`, `<LessOrEqual>`, `<Like>`, `<NotLike>`, `<In>` and `<NotIn>`.
- `<Between Field From To>` keeps the values between the two bounds, both included.
- `<In>` and `<NotIn>` take `<Literal>` children instead of `Value` when a value holds a comma.
  Written with their `Field` and no value, `<In Field="o.Status" />` matches no row and
  `<NotIn Field="o.Status" />` every row.
- `<And>` and `<Or>` group conditions, and nest. The children of `<Filter>` must all match.

## Relations

A relation is read by its name: you never write a join. Use `Format="object"`: a relation to
one row nests one object, a relation to many rows an array.

```xml
<CNQL xmlns="shop" Format="object" Limit="20">
  <customers>
    <Name />
    <Orders Limit="3" WithCount="true">
      <Total />
      <Status />
      <CNQL.OrderBy><DESC Field="OrderedAt" /></CNQL.OrderBy>
    </Orders>
  </customers>
</CNQL>
```

- Filters, `<CNQL.OrderBy>`, `Limit` and `Offset` inside a relation apply to the rows of each
  parent: here, the last 3 orders of each customer.
- `WithCount="true"` on a relation adds the key `__Orders_totalcount` to each parent: the number
  of its related rows, before `Limit`.
- `Required="true"` keeps only the parents that have a matching row.
- `MustBeEmpty="true"` keeps only the parents that have none, and selects nothing from the
  relation:

```xml
<CNQL xmlns="shop" Format="list" Limit="100">
  <customers>
    <Name />
    <Orders MustBeEmpty="true" />
  </customers>
</CNQL>
```

## Totals and groups

`<Sum>`, `<Average>`, `<Min>`, `<Max>`, `<Count>` and `<StDev>` compute a total, with their
column as a child. `<Count Distinct="true">` counts different values. The plain columns selected
next to a total form the groups: one row comes back per group. Without them, the totals make one
row.

```xml
<CNQL xmlns="shop" Format="list">
  <orders Ref="o">
    <Status />
    <Count Ref="orders"><Id /></Count>
    <Sum Ref="revenue"><Total /></Sum>
  </orders>
</CNQL>
```

A column that carries a filter is selected too, so next to a total it forms a group. To
count the rows that match a filter, write `Hidden="true"` on the filtered column, or put the
condition in a [`<Filter>` block](#the-filter-block):

```xml
<CNQL xmlns="shop" Format="list">
  <orders>
    <Status Equal="delivered" Hidden="true" />
    <Count Ref="delivered"><Id /></Count>
  </orders>
</CNQL>
```

Without `Hidden="true"`, this query returns one row per status that matches, each with its own
count. The typed `filter()` of a process or an app adds `Hidden="true"` for you.

- `<GroupBy Field="o.Status" />`, a child of the source, groups by a column without selecting
  it.
- `<Having>` keeps the groups whose total matches, naming the total by its `Ref`:
  `<Having><GreaterThan Field="revenue" Value="1000" /></Having>`. A filter attribute written on
  a total does the same.
- A total inside a relation gives one value per parent.
- `<Median>` and `<Percentile Value="0.9">` compute a median and a percentile. They leave out
  the empty values, on every database.

## Ordering and paging

`<CNQL.OrderBy>` follows the source, with one `<ASC>` or `<DESC>` per sort key, the first one
first. `Field` names a column, `Ref` a renamed column of the result:

```xml
<CNQL xmlns="shop" Format="list" Limit="10">
  <orders>
    <Product.Name Ref="product" />
    <Total />
    <Status Equal="delivered" Hidden="true" />
  </orders>
  <CNQL.OrderBy><DESC Field="Total" /><ASC Ref="product" /></CNQL.OrderBy>
</CNQL>
```

`Limit` and `Offset` page the rows, on the root or on the source. A query cannot order by a
total it computes: compute it in a stage, then order the stage's rows.

## Stages

A document with stages computes one query, then reads its rows as a source of the next. `Result`
names the stage whose rows come back. A later stage can order by the earlier stage's columns,
join a table with `Join="true"` and an `<On>` condition, and page:

```xml
<CNQL xmlns="shop" Result="final">
  <Stage Id="spend">
    <orders><CustomerId /><Sum Ref="total"><Total /></Sum></orders>
  </Stage>
  <Stage Id="final">
    <spend Ref="sp" Limit="3">
      <total />
      <customers Join="true" Ref="c"><On><Equal Field="c.Id" Ref="sp.CustomerId" /></On><Name /></customers>
      <CNQL.OrderBy><DESC Field="total" /></CNQL.OrderBy>
    </spend>
  </Stage>
</CNQL>
```

This returns the three customers who spent the most. `Join="true"` exists only in a stage: a
relation is always read by its name.

- A join with `Join="true"` keeps only the rows that have a match. `Optional="true"` keeps the
  others too, with the joined columns empty.
- Spell a stage's `Id` exactly, in its letter case, wherever the document reads it: a name in
  another letter case is read as a table.
- Two stages of the same `Id` are refused (`CNQL009`). So is a stage `Id` that names a table
  ending in `_rls` or starting with `cnql_`, the runtime's own tables (`CNQL016`).

## Unions

`<Union>` puts the rows of several queries one after the other, duplicates included. Write it in
a stage, and give each query the same columns, in the same order. To sort or page the union,
read its stage from a later stage:

```xml
<CNQL xmlns="shop" Format="list" Result="all">
  <Stage Id="all">
    <Union>
      <customers Ref="c">
        <Name />
        <Literal Ref="kind">active</Literal>
        <Filter><Equal Field="c.IsActive" Value="true" /></Filter>
      </customers>
      <customers Ref="c">
        <Name />
        <Literal Ref="kind">inactive</Literal>
        <Filter><Equal Field="c.IsActive" Value="false" /></Filter>
      </customers>
    </Union>
  </Stage>
</CNQL>
```

## Generated rows

`<Cnql.Calendar From To Ref>` is a source of one row per day, both bounds included, with the
columns `Day`, `WeekDayNumber`, `MonthNumber`, `Year`, `IsoWeekNumber` and `WeekYear`. A table
read inside it, with an `<On>` condition, gives the rows of each day:

```xml
<CNQL xmlns="shop" Format="object">
  <Cnql.Calendar From="2026-10-01" To="2026-10-31" Ref="cal">
    <Day />
    <orders>
      <On><Equal Field="OrderedAt" Ref="cal.Day" /></On>
      <Sum Ref="revenue"><Total /></Sum>
    </orders>
  </Cnql.Calendar>
</CNQL>
```

Every day of October comes back, the days without orders included. `<Cnql.Sequence From To
Step Ref>` is a source of whole numbers, with the column `Number`.

## Computed values

Functions are elements, with their operands as children, or with the column in `Field`:

```xml
<CNQL xmlns="shop" Format="list" Limit="50">
  <orders Ref="o">
    <DateFormat Format="yyyy-MM" Ref="month"><OrderedAt /></DateFormat>
    <DatePart Part="year" Ref="year"><OrderedAt /></DatePart>
    <Calc Ref="unitPrice" Expr="Total / Quantity" />
    <Case Ref="outcome">
      <When><Equal Field="o.Status" Value="cancelled" /><Then><Literal>lost</Literal></Then></When>
      <Else><Literal>won</Literal></Else>
    </Case>
    <Coalesce Ref="note"><Note /><Literal>none</Literal></Coalesce>
    <Concat Ref="label" Separator=" "><Upper><Status /></Upper><Note /></Concat>
  </orders>
</CNQL>
```

| Element | Gives |
| --- | --- |
| `<Upper>`, `<Lower>`, `<Trim>`, `<Length>` | The text in capitals, in small letters, without outer spaces; its length |
| `<SubString Start End>` | The characters from `Start`, counted from 0, to `End`, excluded |
| `<CharIndex Search>` | The position of `Search`, counted from 1; `0` when it is absent |
| `<PadStart Length Char>`, `<PadEnd Length Char>` | The text filled up to `Length` characters |
| `<Concat Separator>` | The texts joined, with an optional separator |
| `<Add>`, `<Multiply>`, `<Divide>` | The sum, the product, the quotient of the operands |
| `<Calc Expr>` | A formula of columns and numbers with `+`, `-`, `*`, `/` and parentheses. The only way to subtract |
| `<Round Precision Truncate>`, `<Ceil>`, `<Floor>`, `<Sign>` | The number rounded to `Precision` decimals, up, down; its sign |
| `<DatePart Part>` | One part of a date as a number: `year`, `month`, `day`, `hour`, `minute`, `second`, `week`, `iso_week`, `iso_year`, `dayofweek`, `isodow` |
| `<DateFormat Format>` | The date as text, with `yyyy`, `MM`, `dd`, `HH`, `mm` and `ss` |
| `<DateAdd Part Value>` | The date moved by `Value` units of `Part` |
| `<DateDiff>` | The whole days from its first operand to its second |
| `<DateNow />`, `<DateTimeNow />` | Today, or now, by the database's clock |
| `<Cast To>` | The value as `string`, `integer`, `decimal`, `boolean`, `date` or `datetime` |
| `<Coalesce>` | The first operand that is not empty |
| `<Case>` | The value of the first `<When>` whose condition matches, or of `<Else>` |

## Search

A column declared `.searchable()` is searched by its words, and a column declared
`.searchable({ meaning: true })` by its meaning too. See [Search text by words and by
meaning](../build/data/text-search.md).

```xml
<CNQL xmlns="shop" Format="list" Limit="10">
  <products Ref="p">
    <Name />
    <Rank Ref="rank" Search="red wool"><Description /></Rank>
    <Highlight Ref="snippet" Search="red wool"><Description /></Highlight>
    <Filter><Matches Field="p.Description" Value="red wool" /></Filter>
  </products>
  <CNQL.OrderBy><DESC Ref="rank" /></CNQL.OrderBy>
</CNQL>
```

| Element | Gives |
| --- | --- |
| `Matches` | A filter: keeps the rows whose text holds every word of the search. An attribute of the column, `<Description Matches="red wool" Hidden="true" />`, or `<Matches Field Value>` in a `<Filter>` |
| `<Rank Search>` | A score of the match, higher for a better one; `null` for a row without text |
| `<Highlight Search>` | The passage of the text holding the words of the search, escaped for HTML, each word found in `<mark>`. Only as a column of the result |
| `<Near Search>` | How close the meaning of the text is to the search's, from -1 to 1; `null` while the row has no vector. On a column searched by meaning only |

- A search is written as in a search box: `red wool` holds both words, `"red wool"` the phrase,
  `wool -red` leaves out `red`, `red or blue` holds either.
- The child of `<Rank>`, `<Highlight>` and `<Near>` is the column itself, never an expression.
- A search on a column that is not searchable, `<Rank>`, `<Highlight>` or `<Near>` without
  `Search`, and any search in a write document are refused (`CNQL064`).

## Who gets what

A document runs with the rights of its caller. Each table's access policy decides what the
caller reads, and a row-level policy limits the rows to those granted to the caller. A table the
caller may not read refuses the whole document: `403` over HTTP, the code `query.accessDenied`
in a process. An API token also needs a read scope over the tables, such as
`table:*@shop:read`. See [Control who can read your data](../build/data/access-policies.md).

A name the runtime does not know is not an access refusal. It answers `400` over HTTP, with a
message such as `Unknown schema 'shpo': the xmlns must be the project's name, a database
connector parameter it declares, or the name of an installed project.`, and the code
`query.unknownSchema` in a process.

A database connector answers only the documents its own project sends. One document reads one
database: it cannot read a connector together with the project's tables. See [Query an external
database](../build/integrations/external-databases.md).
