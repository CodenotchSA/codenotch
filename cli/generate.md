# `cn generate`

The `cn generate` commands write files of a project. Some write a starter file that you then
complete: a table, a document store, a process, an app, a manifest. The others rebuild the
files derived from your sources, in the `generated/` folder, which you never edit. This page
lists every command with its main options; `cn generate <command> --help` lists all of them.

## Starter files

These commands write a file for you to complete. When the file already exists, they ask
whether to replace it; outside a terminal, they never replace it. Each takes `--json`.

| Command | What it writes | Main options |
| --- | --- | --- |
| `cn generate table [name]` | A table declaration, `defineEntity()` with its `Id` primary key, in `tables/`. The table's name starts with a capital, and its file is the name in lowercase: `book` gives the table `Book` in `tables/book.table.ts`. Asks for the name when you do not give it | `-p <folder>`, another folder |
| `cn generate document [name]` | A document store declaration, `defineDocument()` with an empty shape, in `documents/`: `polls` gives the store `polls`, read as `ctx.docs.polls`, in `documents/polls.document.ts`. Asks for the name when you do not give it | `-p <folder>`, another folder |
| `cn generate process` | A process that works on a table of the project, in `processes/`. Asks for the model and the table when you do not give them | `-m <model>`, see below; `-t <table>`; `-p <folder>`, another folder |
| `cn generate app` | An empty React app and its app manifest, in the current folder. Asks for the name when you do not give it | `-n <name>`; `-p <folder>`; `--no-manifest`, the app alone |
| `cn generate appmanifest` | The app manifest of an existing React app. Without `-f`, offers the apps that have none | `-f <file>`, the app's `.tsx` file |
| `cn generate manifest` | The `manifest.json` of a project, in the current folder, named after the folder | |
| `cn generate pkg` | The `package.json` of a project, in the current folder, named after the `name` of its manifest | |

`table`, `document` and `process` look for the project from the current folder upward, and
stop when they find no `manifest.json`.

| Model of `cn generate process -m` | The process it writes |
| --- | --- |
| `api` | HTTP endpoints on the table: list, read, create, delete |
| `insert` | Creates a row with the required columns only |
| `insert-full` | Creates a row with every column you can write |
| `update` | Changes some columns of a row, by its id |
| `upsert` | Writes a row under an id: created when missing, updated otherwise |
| `delete` | Deletes a row, by its id |
| `clean` | Deletes every row of the table |

## Derived files

The CLI rebuilds these files at each compile, and `cn watch` rebuilds them as you edit, so you
rarely need these commands. They take the project folder as `-f`, such as `-f .` from the
project folder. See [Tour of a
project](../get-started/project-tour.md#the-files-the-cli-generates) for what each file is
for.

| Command | What it rebuilds | Main options |
| --- | --- | --- |
| `cn generate dbcontext` | From your tables and `schema-history.json`: `generated/db-schema.xml`, `db-schema.d.ts`, and `db-client-context.ts` for your apps | `-f <folder>`, required; `--json` |
| `cn generate processParams` | From the parameters of the manifest: `generated/process-params.d.ts`, the types of `ctx.params`. Every parameter but the connectors, secrets included | `-f <folder>`, required; `--json` |
| `cn generate clientParams` | From the parameters the manifest marks `clientVisible`: `generated/client-params.d.ts`, the parameters your apps read | `-f <folder>`, required; `--json` |
| `cn generate openapi` | From the HTTP triggers of your processes: `generated/openapi.json` | `-f <folder>`, required; `--json` |
| `cn generate i18n` | From each `*.i18n.csv` file: its class in `generated/`. Without `-f`, offers the translation files of the project | `-f <file>`, one `*.i18n.csv` file; `--json` |

The types of the document stores, `doc-schema.json`, `doc-schema.d.ts` and `client-docs.d.ts`,
have no command of their own: `cn watch` and `cn project compile` rebuild them.

In `cn generate`, `-p` is the folder a starter file goes to, and `-f` the project folder or a
file: not the project folder `-p` of [`cn project`](project.md).
