# Export and import data

A table or a document store of a deployed project can be exported as a CSV or a JSON file, and
a CSV or JSON file can be imported into it: to open the data in a spreadsheet, to bring the
data of another system into a project, or to correct an export and bring it back. This page
says what the files hold, what rights each action takes, and its limits.

## Before you begin

- A deployed project with a table or a document store: see [Tables and document
  stores](README.md).
- The access policy of the datastore: see [Control who can read your data](access-policies.md).

## Export a table or a store

In the portal, the Data explorer has **Export CSV** and **Export JSON** on each table and
document store: see [Data explorer and renderings](../../portal/data.md). Over HTTP,
`GET /<uri>/export/<datastore>?format=csv|json` exports a whole table or store, and
`POST /<uri>/export` the rows of a [CNQL](../../reference/cnql.md) query: see [Platform
API](../../platform-api/README.md). `<uri>` is the address the project answers under, and
`<datastore>` the name of the table or the store. CSV is the default format.

An export reads with the rights of the person or the token that asks for it, as every read
does:

- The access policy of the datastore and the rows granted to the caller decide which records
  are in the file. A caller who may not read the datastore gets no file.
- An API token also needs a read scope over the datastore, such as `table:Invoice@billing:read`
  for a table, or `document:preferences@billing:read` for a store.
- The `maxCount` of a policy does not shorten the file: the export reads every record the
  caller may read.
- Every export is recorded in the [audit trail](../../portal/audit-trail.md) as `data.export`,
  with its caller, its target and its number of rows.

What the file holds:

| Format | Content |
| --- | --- |
| CSV | UTF-8 with a byte order mark, a header line, then one line per record. A value with a comma, a quote or a line break is quoted. An empty value is a `null`; an object or a list is written as its JSON |
| JSON | One array, one object per record. The numbers and the booleans of a table keep their types |

The columns of a table are the ones its declaration gives. The columns of a document store are
every top-level key its documents carry, `Id` first. The columns of a query are the ones it
selects.

> [!NOTE]
> An export is not a backup: it holds what its caller may read, and nothing else of the
> project. To back up a runtime, see [Back up a runtime](../../operate/maintenance.md#back-up-a-runtime).

## Import a file

In the portal, the Data explorer has **Import** on each table and document store. Over HTTP,
`POST /<name>/datasources/<datastore>/import` takes the file as the `file` field of a
`multipart/form-data` body. `<name>` is the name the project is installed under, not its
address: the import is an endpoint of the platform, as the other `datasources` routes. The format is read from the file's extension, `.csv` or `.json`, or
from `?format=csv` or `?format=json`.

Who may import:

- An import is an action of a portal `Admin` or `Dev`.
- The access policy of the datastore must let that person create, update and read its records,
  whatever the file holds.
- Every import is recorded in the audit trail as `data.import`, with its caller, its target
  and its number of records.

How the records are written:

- A record the datastore does not hold is created. A record it holds is updated where the file
  differs, and left alone where it does not. So the same file can be imported again: the second
  time changes nothing.
- A record of a table is found by its `Id` or, when the file gives none, by its value in the
  first `.unique()` column it fills. A record with neither is created at each import: to import
  the same data several times, give the table a unique column, such as the number another system
  knows the record by.
- What the file says replaces what the datastore holds, a change made since the export included.
- The import takes all of the file or nothing: the first record that does not fit refuses the
  whole file, and the answer names its row and the reason. A record does not fit when it names
  a column the table does not have, holds a value its column cannot take, leaves out a required
  value, gives a unique value another record holds, or gives the `Id` of a record the person may
  not see.
- The records created and updated send their [change signals](change-signals.md), like any
  other write.

What a file must hold:

- **CSV**: a header line naming the columns, then one line per record. The separator is a comma,
  or a semicolon or a tab when the header line holds one and no comma. A value with a separator,
  a quote or a line break is quoted. `true` and `false` are read in any letter case, and as `1`
  and `0`. An empty cell is `null` on a nullable column, an empty text on a text column that is
  not nullable, and no value on any other column.
- **JSON**: one array, one object per record.
- A record names the columns as the table declares them.
- A column the file leaves out keeps its value in a record that exists, and takes its default in
  a new one.
- `CreatedAt`, `UpdatedAt` and `Version` are written by Codenotch: the import ignores them in
  the file and lists them under `ignored` in its answer.
- A document store takes a JSON file only. Each document must fit the store's shape, and
  replaces the whole document of the same `Id`. A document without an `Id` is created at each
  import.

The answer counts what the import did:

```json
{ "created": 12, "updated": 3, "unchanged": 225, "ignored": ["CreatedAt", "UpdatedAt"] }
```

A file exported from a datastore can be imported into the same datastore of another runtime as
it is.

## Limits

One file holds at most 5000 records and 16 MB. Split a larger set into several files: each is
imported whole, or not at all.

## Next steps

- [Data explorer and renderings](../../portal/data.md): export and import from the portal.
- [Control who can read your data](access-policies.md): the rights an export and an import take.
- [Audit trail](../../portal/audit-trail.md): find who exported or imported what.
