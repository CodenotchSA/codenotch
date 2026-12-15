# Data explorer and renderings

Two pages of the portal let you look at what your projects store. The **Data explorer** shows
the records of their tables and document stores and the schema of their tables, and exports and
imports records as files. **Renderings** lists the PDFs their processes produced, to preview,
download or delete. This guide shows both.

## Before you begin

- The **Admin** role on the portal.
- To read a project's records, a role on that project whose access policy lets it read them.
  To import records, a role that may also create and update them. See [Control who can read your
  data](../build/data/access-policies.md).

## Your rights in the Data explorer

The Data explorer reads with your rights, as an app would. The **Admin** role gives nothing on a
project's data: what you see of a table is what its access policy grants the roles you hold on
that project, row by row.

To read a project's data, give yourself one of its roles, such as `Manager`, on your own user
page: see [Give or take roles](users.md#give-or-take-roles). The audit trail records the change.
On a development runtime, a project's `Dev` role reads and writes every table of that project.

## Browse records

1. Open **Data explorer**. The **Browse** tab is open.
2. Choose the **Project**. When the runtime has a single project, it opens at once.
3. Under **Document stores** or **Tables**, click a store or a table, then **Load records**.

The records show 50 at a time, with **← Prev** and **Next →** to page through them; the
**Offset** says where you are.

A table can be filtered with an OData `$filter` expression: type it, such as
`Status eq 'Submitted'` or `Amount gt 100`, and click **Apply**. **Clear** removes the filter.

## Export records

Open a table or a document store, then click **Export CSV** or **Export JSON**. The file holds
every record you may read, whatever their number: the export reads with your rights, like
**Browse**. A CSV file opens in a spreadsheet; a JSON file is an array, one object per record,
whose numbers and booleans keep their type. Each export is recorded in the [audit
trail](audit-trail.md).

## Import records

An import writes the records of a file into a table or a document store: data brought from
another system, or an export corrected and brought back.

1. Open the table or the document store.
2. Click **Import** and choose the file: a `.csv` or a `.json` file for a table, a `.json` file
   for a document store.

The page says what the import did, such as "12 created, 3 updated, 225 unchanged", and the
columns it left out, after **Not imported**: `CreatedAt`, `UpdatedAt`, `Version` and
auto-increment columns, which Codenotch writes itself.

- **A record is found** by its `Id` or, without one, by the first unique column the file fills.
  A record found is updated where the file differs; the others are created. A record with
  neither is created at every import.
- **The file wins**: what it says replaces what the project holds, an edit made since the
  export included. A document replaces the whole document of the same `Id`.
- **All or nothing**: the first record that does not fit refuses the whole file, and the page
  says which row and why. A column name the table does not have refuses the file.
- **Limits**: 5,000 records and 16 MB per file. Split a larger set into several files.

A file exported from a table imports as it is into the same table of another runtime. Each
import is recorded in the audit trail.

## See a table's schema

The **Schema** tab shows the tables of the project you chose, as the deployed version declares
them, in two views:

- **List**: each table with every column: its name, `key` for the primary key, its type, such
  as `Decimal(10, 2)`, an `Enum` with its values, or `BelongsTo` and the table it points to,
  and whether it is `nullable` or `required`. The relations that hold no column, `HasOne` and
  `HasMany`, follow the columns. Click the table a relation points to, to go to it.
- **Map**: the tables and the relations that link them. Click a table to open it in the list.

## Renderings

When a process renders a PDF, the runtime stores it, and **Renderings** lists it. Emails are sent,
not stored, so they are not there. Next to the title, the page counts them, such as **42
generated**.

| Column | What it shows |
| --- | --- |
| **File** | The file name the process gave, such as `expense-42.pdf` |
| **Template** | The template it was rendered from |
| **Project**, **User** | The project, and the user it was rendered for |
| **Tags** | The tags the process gave it, such as `expense` |
| **Size**, **Created** | Its size and when it was rendered |

Filter the list by **Project**, **User**, **Tag**, **Template**, or part of the **File name**,
then click **Apply**; **Reset** clears the filters. **Preview** opens the document in a dialog;
**Download** there saves it.

The runtime keeps every stored rendering until you delete it:

- **Delete**, on a row, deletes that rendering and its stored file.
- **Delete matching** deletes the renderings the applied filters keep, with their files, or
  every rendering when no filter is applied. Optionally, pick a **Created before** date. The
  page says how many it deleted.

To produce renderings, see [Render emails and PDFs](../build/renderings.md).

## Next steps

- [Query your data](../build/data/queries.md): read the same data from a process.
- [Render emails and PDFs](../build/renderings.md): how processes produce documents.
- [Users, roles and invitations](users.md): give the roles that read a project's data.
