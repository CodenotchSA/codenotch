# Query an external database

A database connector lets your processes read an existing database outside the runtime, such
as an ERP or an accounting system, on PostgreSQL, SQL Server or SQLite. You query it in CNQL,
like your own tables, and it is never written. This page takes you from the connector to your
first query.

## Before you begin

- How a project declares a connector and an operator binds it: see
  [Connectors](README.md) and [Parameters](parameters.md).
- How to write a CNQL query from a process: see [Query your data](../data/queries.md#write-cnql-by-hand).
- The address, database name and credentials of the external database. Use an account that can
  only read: queries through a connector only read.

## Step 1: Register the connector on the runtime

An administrator registers the database once on the runtime, in the portal (see [Connectors,
parameters and hosted files](../../portal/connectors.md)), or from the terminal:

```bash
cn runtime params providers database
cn runtime params set erp-db --type connector --connector '{"kind":"database","provider":"postgresql","settings":{"host":"erp.example.com","database":"erp","user":"reader"}}' --secrets '{"password":"<password>"}'
cn runtime params test erp-db
```

`<password>` is the password of the account. The first command lists the providers, `postgresql`,
`sqlserver` and `sqlite`, with the settings each takes. The last one opens the connection and
says whether the database answers.

## Step 2: Declare the connector in your project

Declare a parameter of kind `database` in `manifest.json`:

```json
"parameters": [
    { "name": "erp", "type": "connector", "kind": "database" }
]
```

The parameter's name, here `erp`, is the name your queries use. It is your project's own: another
project can declare a parameter of the same name, bound to another database. The name has
letters, digits and `_`, starts with a letter or `_`, and cannot be `main` or your project's
name.

## Step 3: Bind it

Bind the parameter to the connector registered in step 1, in the portal or from the terminal:

```bash
cn project params set erp --ref erp-db
```

## Step 4: Describe the database

Your queries are checked against a description of the external database, which the project
carries in `external/<parameter>.db-schema.xml`, next to `manifest.json`. Write it from the live
database:

```bash
cn runtime params discover erp-db -o external/erp.db-schema.xml
```

`--include` and `--exclude` take table name patterns, to describe only the tables you need.
Commit the file with your sources, and write it again when the external database changes.
Nothing is ever migrated: the file only describes the database.

Keep each table name as the database spells it, letter case included. On PostgreSQL, and on a
SQL Server whose collation tells cases apart, a description that names `Customers` does not find
a table the database names `customers`.

## Step 5: Query it

Deploy, then query the database from a process with `ctx.query()`. The `xmlns` is the
parameter's name, spelled exactly, and the table and column names are the ones of the
description:

```ts
// processes/list-blocked-customers.process.ts
import { process } from '@codenotch/process';

export const listBlockedCustomers = process({
    id: 'ListBlockedCustomers',
    auth: { scope: 'internal' },
    run: async (ctx, input: { country: string }) => {
        return await ctx.query<{ number: string; name: string }>(
            `<CNQL xmlns="erp" Format="list" Limit="100">
                <Customers>
                    <CustomerNo Ref="number" />
                    <Name Ref="name" />
                    <Blocked Equal="true" Hidden="true" />
                    <Country Equal="{country}" Hidden="true" />
                </Customers>
                <CNQL.OrderBy><ASC Field="Name" /></CNQL.OrderBy>
            </CNQL>`,
            { country: input.country });
    },
});
```

The query takes the whole language: filters, relations, totals, stages. See
[CNQL](../../reference/cnql.md).

## Rules

- **Read only.** A database connector is never written, whatever the account may do.
- **One query, one database.** A query cannot join the connector's tables with your project's
  tables, or with another connector's. Read each one with its own query, and combine the rows in
  your code.
- **Read it from a process.** The queries of your apps read your project's tables only: to
  show data from a connector in a page, start a process that reads it and returns what the page
  needs.
- **Return conclusions.** The rows of each query are recorded in the run's journal. Filter and
  add up in the query, and read a large table a page at a time with `Limit` and `Offset`.

## When a query is refused

The query throws a `ProcessError`:

| `code` | Why |
| --- | --- |
| `query.unknownSchema` | The `xmlns` names neither your project nor one of its database parameters: check the spelling |
| `query.sourceUnbound` | The parameter is not bound to a connector of this runtime, the connector is incomplete, or the project has no `external/<parameter>.db-schema.xml` |
| `activity._unexpected` | The query could not run: it reads two databases, it names a table or a column the description does not have, or the database cannot be reached. The message says which |
| `activity.resultTooLarge` | The rows of one query exceed 16 million characters of JSON |

## Next steps

- [CNQL](../../reference/cnql.md): every element of the query language.
- [Query your data](../data/queries.md): query your own tables.
- [Connectors, parameters and hosted files](../../portal/connectors.md): register and bind
  connectors in the portal.
