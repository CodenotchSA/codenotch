# `cn project`

The `cn project` commands work on one project: they create it, run it on the local runtime,
test, package and deploy it, and read and change what the runtime holds of it. This page lists
every command with its main options; `cn project <command> --help` lists all of them, with
examples.

Run the commands from the project folder, or point `-p <folder>` at it. The commands that read
the deployed project find it on the local runtime by the `name` of its `manifest.json`; `-s
<name>` targets another project deployed there. The CLI acts as the administrator of the local
runtime. The options every command shares are on [The `cn` command](README.md#options).

## Create and run

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project new` | Creates a project from a template: `default`, an empty project named after its folder, or `playground`, a sample with one page per feature. Asks for the template and the name when you do not give them | `-t <template>`; `-p <folder>`, a folder that does not exist yet or holds only the folders of your tools, `.` for the current folder; `--name`, `--uid` and `--lang` for an empty project; `-y` to ask nothing; `--list-templates`; `--no-install` to skip `npm install` |
| `cn project start` | Compiles the project, deploys it to the local runtime and opens it in the browser. Offers to install or start the runtime when needed. Deploys even when the compilation reports errors, after listing them | `--no-open`, `--allow-destructive-changes`, `--no-allow-destructive-changes`, `-A`, `--accept-permissions`, `--skip-version-check` |
| `cn project refresh` | Compiles the project and deploys your changes. Names the version it deploys and the one it replaces, such as `Deploying "expenses" 1.1.0 (replaces 1.0.0)...`. Alias: `patch` | `-i`, `--ignore-errors` to deploy despite compilation errors; `--allow-destructive-changes`, `--no-allow-destructive-changes`; `-A`, `--accept-permissions`; `--skip-version-check`; `--json` |
| `cn project open` | Opens the page of the deployed project in the browser | |
| `cn project inspect` | Shows the structure and the configuration of the project, as the CLI reads them in the sources | `--json` |

`--name` gives an empty project its name on the runtime, its uri following, and its folder
too when you give no `-p`. `--uid` gives its uid, `com.codenotch.<name>` by default, and
`--lang` its languages, such as `en,fr`, `en` by default:

```bash
cn project new -y --name shop --uid com.example.shop --lang en,fr
```

A sample keeps its own name. Whatever the template, the new project's Codenotch packages take
the version of your CLI, so it deploys on a runtime of that version.

`cn project start`, `refresh` and `deploy` ask you to accept the permissions the project
declares and does not hold yet. `-A`, `--accept-permissions` accepts them without asking, as a
script needs. See [Accept the project's
permissions](../build/deploy.md#accept-the-projects-permissions).

## Explore the sources

These commands list what your sources declare, file by file, with the line of each
declaration. They read the sources only: nothing is compiled or deployed. Each takes `--json`,
and has a dashed spelling too, such as `cn project discover-tables`.

The CLI does not look into some folders of the project: the hidden folders, such as `.git`,
`.claude` or `.vscode`, `node_modules`, the folders that `.gitignore` ignores or `tsconfig.json`
excludes, and a subfolder that holds its own `manifest.json`, which is another project. The
discovery, the typecheck and `cn watch` skip them, and the compile leaves the hidden folders
and the nested projects out of the package. `cn project test` runs the test files vitest finds:
see [How tests run](../build/testing.md#how-tests-run).

| Command | What it lists |
| --- | --- |
| `cn project discoverProcesses` | The processes, with their triggers. With `--json`, their input and output schemas, every trigger with its `kind`, `call` with `exported` for `call({ exported: true })`, and `isCallable`: whether the process is started by its id |
| `cn project discoverActivities` | The activities |
| `cn project discoverTables` | The tables and their columns. With `--json`, their access policy |
| `cn project discoverDocuments` | The document stores and the shape of their documents |
| `cn project discoverApps` | The React apps, with their name and scope |
| `cn project discoverTemplates` | The email and PDF templates |
| `cn project discoverI18n` | The translation files, their languages and their keys |
| `cn project discoverTests` | The test files and their tests. It also warns of a file that declares tests but is not named `*.test.ts`: such a file never runs |

`discoverTables` and `discoverDocuments` also print, in red before the warnings, the
declarations that fail the compile, such as a table declared twice. See
[`cn validate`](other-commands.md#cn-validate) for the list.

## Check, test and package

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project compile` | Compiles the whole project and reports the errors and warnings. Updates the files of `generated/`, deploys nothing. Fails on the declarations a deployment would refuse, listed under [`cn validate`](other-commands.md#cn-validate), and on a helper or a constant a file imports from a process file: keep shared code out of process files. Exits with code 1 on an error | `-o <folder>` keeps the compiled project; `--json` |
| `cn project test [target]` | Runs the tests with vitest, against the project deployed in the runtime started in test mode, and writes `tests/test-report.json`. `target` is a test file, optionally followed by `:<line>`. Exits with code 1 when a test fails, a test file does not load, a hook throws, no test runs, or the project does not compile or install: then no test runs. See [Test your processes](../build/testing.md) | `-n <name>`, the test of that exact name; `-t <regexp>`, the tests whose name matches; `-f <regexp>`, the files whose path matches; `--watch` keeps the environment up and runs the tests again when the sources change; `--coverage` adds to the report which processes the tests exercised; `--keep-staging` keeps the compiled copy in `.codenotch/test`; `--json` prints the result on the standard output and vitest's output on the standard error; `--skip-version-check` |
| `cn project package` | Compiles the project and writes its package. Alias: `build` | `-o <file>`, default `.codenotch/build.zip`; `-i`, `--ignore-errors`; `--json` |
| `cn project preview <template> [data]` | Renders an email or PDF template of the sources with the data you give, on your machine, and prints its HTML. Exits with code 1 when the template fails | `-o <file>`; `--json` adds the subject and plain text of an email; `--sample` prints the data the template takes, every value empty |
| `cn project bump [release]` | Raises the version of the project in `manifest.json` and `package.json`: `patch` (default), `minor`, `major` or a version such as `2.0.0` | `--json` |

The data of `preview`, the input of `run`, the query of `query` and the answer of
`task complete` can be given as text, as `@<file>` to read a file, or as `-` to read the
standard input. See [JSON arguments](README.md#json-arguments), for PowerShell too.

## Deploy

See [Deploy your project](../build/deploy.md).

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project deploy [service] [zip]` | Deploys a package to the local runtime, under the name `service`. Default: the package found under `.codenotch/`, under the `name` of the manifest | `--uri <uri>` for a first install; `--allow-destructive-changes`, `--no-allow-destructive-changes`; `-A`, `--accept-permissions`; `--skip-version-check`; `--json` |
| `cn project publish` | Packages the project and writes the package to a package store, as `<name>/<version>.zip`, where runtimes install it from. A published version never changes: the same version with other content is refused, exit code 1. See [Publish to a package store](../build/deploy.md#publish-to-a-package-store) | `--to <store>`: a folder, `s3://<bucket>[/<prefix>]` or `https://<account>.blob.core.windows.net/<container>[/<prefix>]`, default `CODENOTCH_PUBLISH_TO`; `--local`, the local runtime's store; `--endpoint`, `--region`, `--path-style` for S3; `--package <zip>`, a package built earlier; `--dry-run`; `-y`; `--json` |
| `cn project verify [zip]` | Asks the runtime what it would refuse in a package, without deploying it. Packages the project first when you give no zip. Exits with code 1 when the runtime would refuse it | `-s <name>` checks it under another name; `--json` |
| `cn project push-file <path> [local]` | Replaces one file of the deployed project. A process bundle runs from its next start. Without `local`, the project is compiled and the file taken from the result | `--skip-version-check`, `--json` |
| `cn project uri [uri]` | Shows the uri of the deployed project, or serves it under another one. The links to the former uri stop working | `-y`, `--json` |
| `cn project clear-cache` | Drops what the runtime keeps in memory of the project, as a deployment does, when it serves a stale state. Deploys nothing | |

## Schema history

`cn project history` writes the entries of `schema-history.json`, which tell every database
of the project about a rename, a drop or a narrowed column. See [Change a table
safely](../build/data/schema-changes.md).

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project history` | Lists the entries. Same as `cn project history list` | `--json` |
| `cn project history rename <table> [column]` | Adds a rename: the table, or its column, keeps its data under a new name | `--to <name>`, `--note <text>` |
| `cn project history drop <table> [column]` | Adds a drop: the table, or its column, goes with its data. Asks for a confirmation | `-y`, `--note <text>` |
| `cn project history recreate <table> [column]` | Adds a recreation: a name an earlier entry dropped is declared again, as a new table or column | `--note <text>` |
| `cn project history narrow <table> <column>` | Adds a narrowing: the type of the column narrows, and what no longer fits is lost. Asks for a confirmation | `-y`, `--note <text>` |
| `cn project history check` | Compares the schema the runtime deployed with your tables, and names what changed without an entry. Exits with code 1 when it finds one | `--json` |

An entry names the table and the column as they are before the change. You change the table
declarations yourself.

## Read the deployed project

| Command | What it shows | Main options |
| --- | --- | --- |
| `cn project status [service]` | The state of the project on the runtime, the errors and warnings of its last deployment, its parameters. Counts the parameters that have a binding, and shows each value as `cn project params` does. Exits with code 1 when the project is not deployed or its last deployment failed. Does not start the runtime | `--history` adds the past deployments; `--json` |
| `cn project params` | The values of the project's parameters, and the required ones still missing. A parameter without a binding shows its default, such as `60 (default)`, or `(not bound)` when it declares none. Same as `cn project params list` | `--json` |
| `cn project params set <name> [value]` | Gives a parameter a value, or binds it to a parameter of the runtime. A value `-` is read from the standard input, out of the shell's history | `--ref <entry>` binds it to an entry of `cn runtime params`; `--secret`; `--json` |
| `cn project params unset <name>` | Removes the value of a parameter | |
| `cn project schema [table]` | The database schema of the project as the runtime holds it, or one table with its columns and relations | `--xml`, `--json`, `--edm` |
| `cn project data <table> [id]` | The rows of a table, a page at a time, or one row by its id | `-f <filter>` and `-o <order>` in the OData syntax, such as `-f "Status eq 'Submitted'"`; `-n`, `--limit <n>`, default 50, up to 100; `--skip <n>`; `--select <columns>`; `--expand <relations>`; `--json` |
| `cn project query <cnql>` | Runs a CNQL query and shows its rows | `--json` |
| `cn project openapi` | The OpenAPI description the deployed project serves | `-o <file>` |
| `cn project files` | The files of the deployed package | `--json` |
| `cn project file <path>` | One file of the deployed package | `-o <file>` |
| `cn project process <id>` | The settings of one deployed process: its file, its trigger, its `auth`, its concurrency, its connectors | `--json` |
| `cn project renderings` | The PDFs the processes rendered, newest first | `--template <name>`, `--instance <id>`, `--user <id>`, `--tag <tag>`, `-n <n>`, `--skip <n>`, `--all-projects`, `--json` |
| `cn project rendering <id>` | One rendering, or its content | `-o <path>` downloads it to a file or a folder; `--json` |

With `--json`, `cn project data` prints `{ "value": [...], "count": <n> }`: the rows of the page,
and the number of matching rows when the runtime gives it. For one row by its id, it prints the
row itself. `cn project query --json` prints `{ "rows": [...], "totalCount": <n> }`, where
`totalCount` is the number of matching rows, or `null`. The text output cuts long cells; the
JSON carries every value whole.

## Runs and user tasks

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project run <process> [input]` | Starts a process by its id with an input and waits for its result; for an ephemeral process, prints the outcome the start answers. The process declares no trigger, or lists `call()` among its triggers: otherwise the command says it is not started by its id, and exits with code 1. Without an input, the process gets `{}`; a process a timer starts, with `call()` beside the timer, gets the occurrence its timer would give, due now: `{ dueAt, firedAt, missed: 0 }`. Exits with code 1 when the run ends in error or does not end in time | `--no-wait` returns the run's id at once; `--timeout <seconds>`, default 60; `--json` |
| `cn project instances` | The recent runs of the project, newest first, with the error of the failed ones | `-e`, `--errors`; `--process <id>`; `--state <state>`, such as `ERROR`, `EXECUTING` or `WAITING`; `-n <n>`, default 20; `--skip <n>`; `--all-projects`; `--json` |
| `cn project instance <id>` | One run: its state, its output or its error | `--history` adds its journal, step by step; `--follow` prints its events until it ends, with `--timeout <seconds>`; `--stop` cancels it, its compensations run; `--resume` replays a stuck run; `-y`; `--json` |
| `cn project tasks` | The user tasks of the project, newest first | `--view mine`, `queue` or `all` (default); `--state <list>`; `--tag <tag>`; `--priority <priority>`; `--overdue`; `--assignee <user-id>`; `--sort <field>`; `-n <n>`; `--all-projects`; `--json` |
| `cn project task <action> …` | Acts on one task: `show`, `create`, `update`, `open`, `claim`, `release`, `draft`, `complete`, `generate` (the assistant drafts the answer, see `cn runtime assistant`), `cancel`, `share-token` | `cn project task complete <id> <answer>` checks the answer against the form, and the waiting run continues |

## Users of the project

| Command | What it does | Main options |
| --- | --- | --- |
| `cn project users` | The users holding a role on the deployed project. Same as `cn project users list` | `--role <role>`, the users holding this role; `--json` |
| `cn project users add <email>` | Gives roles on the project to the user of an email. Creates the user when no user has it, internal unless `--external`. Keeps the roles the user holds, so a setup script can run it again | `--roles <roles>`, comma separated; `--name "<first> <last>"` for a user it creates; `--external`; `--json` |
| `cn project users remove <email>` | Takes roles on the project back from a user, all of them without `--roles`. The user stays on the runtime | `--roles <roles>`; `--json` |

A role the manifest does not declare is refused, except `Admin` and `Dev`. See [Control who
opens an app](../build/apps/access-and-sign-in.md#try-it-on-your-machine).

## Remove a project

Two steps take a project off the runtime. Both ask for a confirmation; `-y` skips it, and
`-s <name>` targets another project.

| Command | What it does |
| --- | --- |
| `cn project uninstall` | Removes the project from the runtime: nothing of it runs or answers any more. Its data stays, and a later deployment under the same name finds it again |
| `cn project remove` | Erases for good the data of an uninstalled project: tables, files, runs. Refuses a project still installed. Aliases: `delete`, `purge` |
