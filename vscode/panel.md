# The Codenotch panel

The Codenotch panel shows your project and its local runtime in the side bar of VS Code: what
the project is made of, what ran on the runtime, and how your tables compare with the
runtime's, each with its actions. This page describes each view of the panel and the status bar
item.

## Before you begin

- [Install the extension and open a project](README.md).

## Where to find it

The Codenotch icon in the activity bar opens three views:

- **Project**: the project, the local runtime and their actions;
- **Sources**: the apps, processes, activities, templates and translation files of the project;
- **Instances**: the latest runs of the project's processes. It starts folded: click its title.

A second icon, **Codenotch Database**, opens the tables of the project. The result of a CNQL
query shows in the **CNQL** tab of the bottom panel: see [Run a query](editors.md#run-a-query).

The panel reads the state of the runtime when it first shows, after each `cn` command the
extension runs, and when you click **Refresh Runtime Status** in the title bar of the Project
view. It never checks on its own: if the panel looks out of date, refresh it.

## The Project view

| Row | What it shows | What you can do |
| --- | --- | --- |
| The project | Its title, with its name next to it | Click it to edit `manifest.json` in its [form](editors.md#edit-a-manifest-in-a-form) |
| **Runtime** | `running · http://127.0.0.1:5005`, `stopped`, `not installed`, `cn CLI not found` or `status unreadable` | Start or stop the runtime with the button on the row. Click the row to install the runtime, to locate the CLI or to read the status again |
| **Watch** | Whether the generated files follow your sources: `running`, with the last file written, `starting…`, `stopped` or `failed` | Start or stop it with the button on the row. Click the row to read what it reported. See [Keep the generated files up to date](code-assistance.md#keep-the-generated-files-up-to-date) |
| **Parameters** | How many [parameters](../build/integrations/parameters.md) `manifest.json` declares | Unfold it, then click a parameter to set its value on the runtime |
| **Start** or **Refresh** | Refresh also shows the version on the runtime, such as `v1.2.0 on the runtime` | **Start** runs `cn project start`, **Refresh** runs `cn project refresh` |
| **Open the index page** | | Opens the app served at the root of the project |
| **Open in portal** | | Opens the page of the project in the portal |
| **Package** | | Runs `cn project package`, which writes `.codenotch/build.zip` |
| **Remove from runtime** | | Uninstalls the project from the runtime and erases its data, once you confirm |

**Start** and **Refresh** never show together. When the running runtime holds the project, you
get **Refresh**. When the project is not deployed yet, or the runtime is stopped, you get
**Start**.

Unfolded, the **Runtime** row shows:

- **Version**: the installed version. Its button checks for a newer release, and when there is
  one, the row reads `1.2.1 · 1.2.2 available` and offers to update.
- **Data**: the folder where the runtime keeps its data. Its button erases that data.
- **Portal** and **Monitoring**: the portal of the runtime and its monitoring page.

Each parameter of **Parameters** shows what the running project reads for it: `"Hello"`,
`20 (default)`, `••••` for a secret, or `not set`. While the runtime does not run the project, it
shows the parameter's type and default instead.

**Open the index page** and **Open in portal** open in a tab of VS Code. If the portal keeps
asking you to sign in there, set `codenotch.project.openPagesIn` to `browser` to open them in
your browser. The **Portal** and **Monitoring** rows always open your browser.

The title bar of the view has **Start Project** or **Refresh Project**, and **Refresh Runtime
Status**. Its **…** menu holds the rest: **Run Tests**, the pages of the project and of the
runtime, **Show Runtime Logs**, **Package Project**, **Inspect Project**, **Start Watching the
Sources (cn watch)**, the runtime actions, **Check for CLI Updates**, **Remove Project from
Runtime…** and **Erase Runtime Data…**.

Long actions run in a terminal of their own, named after their `cn` command, such as
`cn project start`, so you can read the build output. The errors of a failed command are also
listed in the Problems panel.

> [!WARNING]
> **Erase Runtime Data…** deletes every project, user and record of the local runtime, after
> you confirm "Erase all the data of the Codenotch runtime?". The runtime stays installed.

**Show Runtime Logs** follows the console of the runtime in the **Codenotch Runtime** output
channel. **Codenotch: Filter Runtime Logs...** keeps only the lines that contain a text, or
that match a `/regular expression/`. Leave the filter empty to see every line again.

## The Sources view

The view lists what your project is made of, in three sections. Click a row to open the file
where the thing is declared. The **+** of each section creates a new one: see [Create
files](code-assistance.md#create-files).

| Section | What it lists |
| --- | --- |
| **Front End** | The [apps](../build/apps/README.md), with the state of their dev server |
| **Back End** | The process files, each unfolding on its processes with their trigger, such as `GET /todos/{id}`; the activity files; the email and PDF templates |
| **Shared** | The translation files, with their folder, their number of keys and their languages, such as `12 keys · en, fr` |

A row with a warning icon is something the compilation leaves out: a process without a plain
text `id` or with a duplicated one, an activity file not named `*.activity.ts`, a file of
`templates/` that is not a template, an app whose manifest has no `app.name`.

**Dev servers.** The button on an app runs `cn react dev` for it, with hot reload. The row then
shows the address of the dev server, and **Open App in Browser** opens it. Several apps can run
at once: the first takes port 5173 (the `codenotch.react.devPort` setting), the next ones the
following free ports. The context menu of an app also has **Show Dev Server Output**, **Clean
App Build Folders** and **Edit App Manifest**.

**Templates.** The buttons on a template render its preview, and print a PDF template: see
[Preview a template](code-assistance.md#preview-a-template).

**Translations.** A translation file opens in its
[grid](editors.md#edit-translations-in-a-grid). It unfolds on the class generated from it, in
`generated/`: never edit that class.

## Push one file to the runtime

**Push to Runtime** sends one source to the runtime instead of the whole project: the quick way
to try a change. Find it in the context menu of an app, a process file, an activity file or a
translation file, in the Sources view and in the file explorer. **Codenotch: Push to Runtime**
pushes the file of the active editor.

The runtime must be running and hold the project already. Otherwise the push stops with "'hello'
is not deployed on the runtime: a file can only replace one of a deployed project. Use Start
Project first." A push sends the whole file: when the file declares several processes, they all
go. **Push to Runtime** above one of them in the editor names the others and asks first.

A push carries text only. When an app has a new or changed image or font, the push stops with
"Push to the runtime failed: … is a binary file new or changed since the deployment, which cn
project push-file cannot send: use Refresh Project."

| You changed… | Do this |
| --- | --- |
| The look of an app | Start its dev server: the page reloads as you save |
| A process, an activity or a translation | **Push to Runtime**, or **Refresh** |
| A table | Deploy it from the Codenotch Database view, or **Refresh** |
| Several things, or you are not sure | **Refresh** |

## The Instances view

The view lists the latest 50 runs of your project's processes, newest first. Each row shows the
process, when the run started, how long it took and what started it, with an icon for its
state: succeeded, failed, waiting or running. The view needs the runtime running with the
project deployed: otherwise its only row says why, and clicking it fixes it.

- **Unfold a run** to read its journal: each step it took, with the time since the start, then
  its output or its error.
- **Show Instance**, the button of a row, opens the run in a tab: its input, its output, its
  error and its journal as a timeline. Click a step for its detail. **Run Again with This Input**
  starts the process again with the same input: the quickest way to reproduce a failure.
- **Follow Instance**, on a run that is not over, prints what happens to it in the
  **Codenotch** output channel. **Stop Instance** stops it, once you confirm: a stop cannot be
  undone.
- The context menu also has **Open Instance as JSON**, **Copy Instance Id** and **Resume
  Instance**, which asks the runtime to resume a run that is stuck.

The title bar has **Filter Instances...**, to show the failures only or the runs of one process,
**Refresh Instances**, **Show Instances as Table**, which lists the same runs in a table, and
**Show Signals**. The signals page lists the signals the runtime received, who listens to them,
and the deliveries that failed, each with a **Retry** link. The [portal's
monitoring](../portal/monitoring.md) shows the same runs.

## The Codenotch Database view

The view lists the [tables](../build/data/tables.md) your project declares, with their columns,
and compares each one with what the runtime holds:

| State | Meaning |
| --- | --- |
| `synced` | The runtime has the table as you declare it |
| `+1 column to deploy` | Columns were added (`+`), removed (`−`) or changed (`~`) since the last deployment |
| `not deployed` | The runtime does not have the table yet |
| `on the runtime only` | The declaration is gone from your sources |

The first row sums it up: `In sync with the runtime`, or `2 tables to deploy`. Click it to deploy
them: the extension lists them, and runs `cn project refresh` once you click **Deploy**. A
deployment adds tables and columns. A table or a column you removed or renamed changes on the
runtime only through the schema history: see [Change a table
safely](../build/data/schema-changes.md).

The **Search** field above the tables narrows them by table or column name. Check
**Differing from the runtime only** to see only the tables to deploy. The **+** of the title
bar creates a table. The context menu of a table has **Open File**, **Show Runtime Schema**,
which shows the table as the runtime holds it, **New CNQL Query**, which opens a query on all its
columns, and **Reveal in Explorer View**.

## The status bar

The Codenotch item of the status bar shows the name of the project and where it stands on the
local runtime: the version deployed (`shop 1.4.2`), `not deployed`, `runtime stopped`,
`no runtime` or `no CLI`. Click it, or run **Codenotch: Show Actions**, for a list of the main
actions: start, refresh, inspect or package the project, run the tests, open its pages, start
or stop the runtime, and more.

## Next steps

- [Help while you code](code-assistance.md): what the extension does in the editor.
- [Run tests](tests.md): the tests of your project in the Test Explorer.
- [Commands, settings and troubleshooting](settings.md): every command of the panel.
