# Help while you code

While you write a Codenotch project, the extension keeps the generated files up to date,
underlines what a deployment would refuse, follows the names that TypeScript does not know,
puts actions above your declarations, and creates new files for you. This page covers each of
these helpers.

## Before you begin

- [Install the extension and open a project](README.md).

## Keep the generated files up to date

Some files of the `generated/` folder derive from your sources: the types of your tables and
parameters, the translation classes, the description of your API. See [The files the CLI
generates](../get-started/project-tour.md#the-files-the-cli-generates).

As soon as it finds your project, the extension runs `cn watch` on it: each time you save a
source, the files it changes are written again. It compiles and deploys nothing: it keeps your
editor free of false errors. You don't need to run `cn watch` in a terminal as well.

The **Watch** row of the Project view shows its state: `running`, with the last file written,
`starting…`, `stopped` or `failed`. Start and stop it from the row, or with **Codenotch: Start
Watching the Sources (cn watch)** and **Codenotch: Stop Watching the Sources**. Click the row,
or run **Codenotch: Show cn watch Output**, to read what it reported. The watcher stops with
the VS Code window. Set `codenotch.watch.autoStart` to `false` to start it yourself.

When the watcher stops on its own, the extension says "cn watch stopped following the sources of
hello: …" and offers **Restart**.

## Mistakes underlined as you type

As you type in `manifest.json`, an app manifest, a translation file or a script of the project,
the extension underlines what `cn validate` reports: a process without a usable id, a manifest a
deployment would refuse, a translation key that breaks its generated class. The messages also
show in the Problems panel, with the source `cn validate`. Type errors are left to TypeScript,
which underlines them already. Test files are not checked. To turn this off, set
`codenotch.validate.enabled` to `false`.

When a `cn` command fails in its terminal, such as a start or a refresh, its errors in the files
you have not opened are listed in the Problems panel too. Click one to open the file at the
line.

The light bulb (Ctrl+., or Cmd+. on macOS) repairs what can be repaired without guessing:

| Mistake | Quick fix |
| --- | --- |
| A route written `/notes/:id` | **Write the route '/notes/{id}'** |
| A misspelled key in a manifest | **Rename '…' to '…'**, with the key that was meant |
| A role or a language an app names that `manifest.json` does not declare | **Declare the role '…' in manifest.json**, **Declare the language '…' in manifest.json** |
| An app manifest with `app.scope` | **Move 'app.scope' to 'auth.scope'** |
| `ctx.params.greeting` when `manifest.json` declares no `greeting` | **Declare parameter 'greeting' in manifest.json** |
| `shop.home_title()` when `shop.i18n.csv` has no `home_title` key | **Create translation key 'home_title' in shop.i18n.csv** |

## Follow the names TypeScript does not know

A test starts a process by its id, a process reads a parameter by its name: TypeScript only
sees a text or a member of a generated type. The extension knows what they stand for:

| On… | Hover shows | Go to Definition (F12) opens |
| --- | --- | --- |
| The id in `env.start('CreateNote')` or `cn.startProcessFromId('CreateNote')` | The trigger, the scope and the description of the process | Its declaration |
| `ctx.tables.Note`, `cn.tables.Note` or `env.table('Note')` | The columns of the table | Its `defineEntity` |
| `ctx.params.greeting` or `cn.params.greeting` | Its type, description and default, and the value the running project reads | The parameter in `manifest.json` |
| A key of a translation class, such as `shop.home_title()` | The text in each language, and the languages that lack it | The row of the key in the `.i18n.csv` file |

Inside the quotes of `env.start('…')`, `cn.startProcessFromId('…')` and `env.table('…')`,
completion lists the processes or the tables of the project.

**Find All References** (Shift+F12) lists every place your scripts use one of these names.
**Rename Symbol** (F2) renames a process id, a parameter or a translation key everywhere at
once: in its declaration (the process, `manifest.json`, the `.i18n.csv` file) and in every use.
A table cannot be renamed this way: its name is the one its rows are stored under. See [Change a
table safely](../build/data/schema-changes.md).

## Snippets

In a TypeScript file, type `cn-` to insert a starting point:

| Prefix | Inserts |
| --- | --- |
| `cn-process` | A process started by its id: from an app, the portal or `cn project run` |
| `cn-process-api-get`, `cn-process-api-post` | A process that answers a GET or a POST route |
| `cn-process-timer`, `cn-process-signal` | A process started by a timer, or by a signal |
| `cn-activity`, `cn-activity-call` | An activity, and a call to one from a process |
| `cn-table` | A table |
| `cn-test`, `cn-test-case` | A test file, and one more test in it |
| `cn-template-email`, `cn-template-pdf` | An email template, a PDF template |
| `cn-write`, `cn-read`, `cn-require` | A write, a read, and a read that fails when the row does not exist |
| `cn-send-signal`, `cn-wait-signal`, `cn-wait` | Send a signal, wait for one, wait for a time |
| `cn-log` | A line in the logs of the run |

## Actions above your code

The extension adds links above what your files declare. A line shows three of them at most;
**…** lists the others. To turn them all off, set `codenotch.tests.codeLens` to `false`.

| Above… | You get |
| --- | --- |
| A process: `export const createNote = process({ … })` | **Run Remotely**, on a process started by its id; its latest runs, such as `✓ 3 min ago · 12 recent runs`; the places your scripts start it, such as `3 references`; its route, such as `GET /shop/api/notes/{noteId}`; **Create Unit Test...**; **Push to Runtime** |
| A `signal('news.published')` trigger | **Send Signal** |
| A `timer('PT5M')` trigger | Its period and its next start, such as `Every 5 min · next ≈ 14:35`, and **Run Now** when the process lists `call()` beside the timer |
| An activity: `export const fingerprint = activity(…)` | **Create Unit Test...** and **Push to Runtime** |
| A table: `export const Memo = defineEntity({ … })` | Its state on the runtime, such as `In sync with the runtime` or `Not deployed`; **New Query**; **Reveal in db-schema**; **Show Data** once the runtime holds it |
| An email or a PDF template | **Render Preview**, and **Print PDF** for a PDF template |
| The component of an app: `const admin: React.FC<{}> = () => {` | **Edit Manifest** and **Start Dev Server**; once the server runs, its address and **Stop Dev Server** |
| The first `ctx.params.x` or `cn.params.x` of a file | The value the running project reads: `greeting = "Hello"`, `maxNameLength = 20 (default)`, `apiKey = ••••`, or `greeting: not set`. Click it to set the value |
| `version` in `manifest.json` opened as text | **Bump Patch** |
| A parameter in `manifest.json` opened as text | Its value on the runtime |
| A CNQL query | **Run Query** |

The links above a test are in [Run tests](tests.md). **Push to Runtime** is in [Push one file
to the runtime](panel.md#push-one-file-to-the-runtime).

What comes from the runtime (the latest runs, the state of a table, the value of a parameter)
shows only while the runtime runs with the project deployed. The extension reads it when a
link first needs it, then again after each `cn` command or a minute later. Opening a file never
starts the runtime.

A right click in the file explorer offers the main actions too: **Push to Runtime**, **Render
Preview**, **Start Dev Server** and **Edit Manifest (Form)**, on the files they apply to.

## Run a process from the editor

**Run Remotely** starts a process on the local runtime with an input you keep in a JSON file
next to the process. It shows on a process started by its id: one that declares no trigger, or
lists `call()` among its triggers. See [Start a process by its id](../build/processes/triggers.md#start-a-process-by-its-id).

1. Click **Run Remotely** above the process. The first time, the extension creates the input
   file, named after the process file: `create-note.input.json` for `create-note.process.ts`,
   or `notes.CreateNote.input.json` when `notes.process.ts` declares several processes. The
   file lists the properties the process takes, empty.
2. Fill them in. The editor completes the properties and warns about a missing, unknown or
   mistyped one.
3. Click **Run CreateNote** at the top of the input file. From then on, **Run Remotely** uses
   the file as it is.

A process that takes no input runs right away. An input file is never part of the package.

The result opens beside your code: how the run ended, how long it took, its output or its
error, the input it was given, and the other runs of the session. Its links are **Run Again**,
**Edit Input**, **Open Instance** and **Instances**, and **Compare** shows what changed between
two runs. **Codenotch: Show Run Results** opens it again.

The runtime must run with the project deployed. Otherwise the extension offers to start the
runtime, or says "'hello' is not deployed on the runtime yet." and offers **Start Project**.

**Send a request to a route.** Click the route above a process, then pick **Send Request**, to
send it as the administrator of the runtime; **Send Request as Anonymous**, to send it without
credentials; or **Send Request with a Token...**, to send it as the user of a token you paste.
VS Code keeps the token in its secret storage; leave the box empty next time to reuse it. Use
these to check whom the `auth` of a process lets in. **Copy URL** copies the address, and
**Open in Browser** opens a GET route that has no path parameter.

The request takes its values from the input file of the process. A property named like a path
parameter fills it. The other properties go in the query string of a GET or a DELETE, or in the
JSON body of the other methods. The status, the headers and the body of the response show in
the result. See [Routes](../build/project-api/routes.md).

**Send a signal.** **Send Signal** above a `signal('news.published')` trigger sends the signal
to the runtime, which starts every process that listens to it. Confirm its ref first: add `.42`
to send `news.published.42`, which a listener of `news.published` also receives. The payload
is the input file of the process.

**Run a timer now.** **Run Now** above a `timer('PT5M')` trigger starts the process without
waiting for the timer. It shows when the process lists `call()` beside its timer, as in
`trigger: [timer('PT5M'), call()]`: the runtime starts no other process by its id.

## Preview a template

**Render Preview** above an email or a PDF template, or on its row in the Sources view, renders
it beside the editor, on your machine, without the runtime. It takes its data from a
`.preview.json` file next to the template, such as `receipt.pdf.preview.json` for
`receipt.pdf.tsx`. The first time, the extension creates that file with the properties the
template takes, empty: fill them in and save. Saving the template or its data renders it again.

**+ New...** in the preview adds another data set, such as an empty case or another language,
in a file of its own. The preview switches between the data sets. **Edit Data** opens the data
file shown.

A PDF preview shows the HTML the runtime prints, not the printed pages. **Print PDF**, above a
PDF template or in its preview, prints the pages with Edge, Chrome or Chromium installed on your
machine, with the format and margins the template declares, and opens the PDF. It is the same
print engine as the runtime's. See [Render emails and PDFs](../build/renderings.md).

## Create files

| Command | Creates |
| --- | --- |
| **Create App** | `apps/<Name>.tsx` and its `apps/<Name>.manifest.json`, with `cn generate app`. The name takes letters, digits, `_` and `$` |
| **New Process…** | `processes/send-mail.process.ts` for the name `send-mail`: one process with the id `SendMail` |
| **New Activity…** | `activities/send-mail.activity.ts`: one exported activity, `sendMail` |
| **New Email Template…** | `templates/<name>.email.tsx`: a react-email component, rendered to the HTML and the text of the message |
| **New Pdf Template…** | `templates/<name>.pdf.tsx`: React markup with print CSS, on an A4 page |
| **New Test…** | `tests/<name>.test.ts`: see [Write a test](tests.md#write-a-test) |
| **New Table…** | A table file in `tables/`, with `cn generate table` |
| **Create Translation File (i18n.csv)** | See [Edit translations in a grid](editors.md#edit-translations-in-a-grid) |

Each command is in the command palette and in the **…** menu of the Sources view. The **+** of
each section of the Sources view runs them too: the one of **Back End** asks for **Process**,
**Activity**, **Email template**, **Pdf template** or **Test file**. **New Table…** is also the
**+** of the Codenotch Database view. The name of a process, an activity, a template or a test
starts with a letter and holds letters, digits, `_` and `-`. The new file opens where you write
first.

> [!IMPORTANT]
> A new process starts with `auth: { scope: 'public' }`: anyone may start it, even without
> signing in. Set the scope it needs before you deploy it. See [What a process
> is](../build/processes/README.md).

A new email template imports the `@react-email/components` and `@react-email/render` packages.
A project created from the `default` template does not have them yet. Install them in your
project:

```bash
npm install @react-email/components @react-email/render
```

## Next steps

- [Run tests](tests.md): run and write the tests of your project.
- [Editors: manifests, translations, CNQL](editors.md): the forms, the grid and the queries.
- [Commands, settings and troubleshooting](settings.md): every command and setting.
