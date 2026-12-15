# Commands, settings and troubleshooting

This page lists every command and every setting of the Codenotch extension for VS Code, the
task type, problem matchers and output channels it contributes, and the common problems with
their fix.

## Commands

Open the command palette with Ctrl+Shift+P (Cmd+Shift+P on macOS) and type `Codenotch`. Most
commands show only while a Codenotch project is open; the ones that need more say so.

### Project

| Command | What it does |
| --- | --- |
| **Codenotch: Show Actions** | Lists the main actions to pick from. The click on the status bar item does the same |
| **Codenotch: Create Project** | Runs `cn project new` in a terminal, in the open folder |
| **Codenotch: Start Project** | Runs `cn project start`: compiles the project and deploys it to the local runtime |
| **Codenotch: Refresh Project** | Runs `cn project refresh`: sends your changes to the runtime |
| **Codenotch: Inspect Project** | Runs `cn project inspect`: shows the project as the CLI understands it |
| **Codenotch: Package Project** | Runs `cn project package`, which writes `.codenotch/build.zip` |
| **Codenotch: Open Project Index Page** | Opens the app served at the root of the project |
| **Codenotch: Open Project in Portal** | Opens the page of the project in the portal |
| **Codenotch: Remove Project from Runtime…** | Uninstalls the project from the runtime and erases its data, once you confirm |
| **Codenotch: Edit Manifest (Form)** | Opens `manifest.json`, or the app manifest being edited, in its form |
| **Codenotch: Open Manifest as JSON** | From a manifest form, opens the text. Shows while a form is open |
| **Codenotch: Bump Patch Version** | Raises the last number of the version, with `cn project bump patch` |
| **Codenotch: Set Parameter Value...** | Sets the value of a parameter of `manifest.json` on the runtime |
| **Codenotch: Recommend This Extension in the Workspace** | Adds the extension to the recommendations of `.vscode/extensions.json` |

### Runtime and CLI

| Command | What it does |
| --- | --- |
| **Codenotch: Runtime Status** | Says whether the local runtime runs, and at which address |
| **Codenotch: Start Runtime**, **Codenotch: Stop Runtime** | Run `cn runtime start` and `cn runtime stop` |
| **Codenotch: Refresh Runtime Status** | Reads the state of the runtime again |
| **Codenotch: Install or Update Runtime** | Runs `cn runtime update` in a terminal |
| **Codenotch: Check for Runtime Updates** | Compares the installed runtime with the latest release, and offers the update |
| **Codenotch: Erase Runtime Data…** | Deletes every project, user and record of the local runtime, once you confirm |
| **Codenotch: Open Runtime Portal**, **Codenotch: Open Runtime Monitoring** | Open the portal of the runtime, or its monitoring page, in your browser |
| **Codenotch: Show Runtime Logs** | Follows the console of the runtime in the **Codenotch Runtime** output channel |
| **Codenotch: Filter Runtime Logs...** | Keeps only the log lines that contain a text, or that match a `/regular expression/` |
| **Codenotch: Locate or Install the cn CLI** | Finds the `cn` command, or asks how to get one |
| **Codenotch: Check for CLI Updates** | Compares your `cn` with the latest version on npm, and offers the update |

### Sources and new files

| Command | What it does |
| --- | --- |
| **Codenotch: Refresh Sources** | Lists the apps, processes, activities, templates and translation files again |
| **Codenotch: Create App** | Creates an app with `cn generate app` |
| **Codenotch: New Process…**, **New Activity…**, **New Email Template…**, **New Pdf Template…**, **New Test…** | Create a file of that kind. See [Create files](code-assistance.md#create-files) |
| **Codenotch: New Back End File…** | Asks which of the five to create |
| **Codenotch: Start Dev Server**, **Codenotch: Stop Dev Server** | Start or stop `cn react dev` for an app |
| **Codenotch: Open App in Browser** | Opens an app served by its dev server, starting the server first when needed |
| **Codenotch: Show Dev Server Output** | Shows the terminal of the dev server of an app |
| **Codenotch: Clean App Build Folders** | Runs `cn react clean` for an app |
| **Codenotch: Edit App Manifest** | Opens the manifest of an app in its form |
| **Codenotch: Push to Runtime** | Sends the file of the active editor to the runtime. See [Push one file to the runtime](panel.md#push-one-file-to-the-runtime) |
| **Codenotch: Start Watching the Sources (cn watch)**, **Stop Watching the Sources** | Start or stop `cn watch` on the project |
| **Codenotch: Show cn watch Output** | Opens the **Codenotch Watch** output channel |
| **Codenotch: Render Preview**, **Codenotch: Print PDF Preview** | Render the template of the active editor, or print a PDF template |
| **Codenotch: Edit Translations (Grid)** | Opens a translation file in its grid |
| **Codenotch: Open Translations as CSV** | From the grid, opens the text. Shows while a grid is open |
| **Codenotch: Create Translation File (i18n.csv)** | Creates a translation file and opens it |

### Runs, signals and data

| Command | What it does |
| --- | --- |
| **Codenotch: Run Process Remotely...** | Starts a process on the runtime with its input file. Offers the processes started by their id: those without a trigger, or listing `call()` |
| **Codenotch: Send HTTP Request to a Process...** | Sends a request to the route of a process, with its input file |
| **Codenotch: Send Signal...** | Sends a signal to the runtime |
| **Codenotch: Show Run Results** | Shows the results of the runs started from the editor in this session |
| **Codenotch: Show Process Instances...** | Shows the latest runs of one process in the Instances view |
| **Codenotch: Refresh Instances**, **Filter Instances...**, **Clear Instance Filter** | Read the runs again, filter them, or clear the filter. The last one shows while a filter is set |
| **Codenotch: Show Instances as Table** | Lists the runs of the Instances view in a table |
| **Codenotch: Show Signals** | Opens the signals the runtime received, who listens to them and the failed deliveries |
| **Codenotch: Refresh Database** | Lists the tables again and compares them with the runtime |
| **Codenotch: New Table…** | Creates a table with `cn generate table` |
| **Codenotch: Search Tables**, **Clear Table Search** | Put the cursor in the search field of the Codenotch Database view, or empty it |
| **Codenotch: Run CNQL Query** | Runs the query of the active editor. Shows in a `.cnql` editor; Ctrl+Enter (Cmd+Enter on macOS) does the same |
| **Codenotch: Restart CNQL Language Server** | Restarts the service behind the CNQL editor. Shows in a `.cnql` editor |

### Tests

| Command | What it does |
| --- | --- |
| **Codenotch: Run Tests** | Runs every test of the project |
| **Codenotch: Run Test File** | Runs the tests of the active file, or of a file you pick |
| **Codenotch: Run Test** | Runs the test under the cursor, or one you pick |
| **Codenotch: Stop Test Run** | Stops the run in progress. Shows during a run |
| **Codenotch: Create Unit Test...** | Writes the test of the process or the activity under the cursor |
| **Codenotch: Show Test Run History** | Opens the history of your test runs |
| **Codenotch: Clear Test History…** | Forgets the history, once you confirm |

### Commands of the views and the links

These commands are not in the command palette. You reach them from the buttons and the menus of
the views, the links above your code and the links of the result pages:

| Where | Commands |
| --- | --- |
| Sources view | **Open Process**, **Open Activity**, **Open Template** |
| Codenotch Database view | **Open File**, **Reveal in Explorer View**, **Show Runtime Schema**, **New CNQL Query**, **Deploy Tables to the Runtime** |
| Instances view and run pages | **Show Instance**, **Open Instance as JSON**, **Follow Instance**, **Stop Instance**, **Resume Instance**, **Copy Instance Id**, **Edit Input of a Run**, **Compare Two Run Results** |
| Links above your code | **Copy or Open the Route of a Process**, **Push Declaration to Runtime**, **Reveal Table in db-schema.xml**, **Show Table Data**, **Show References**, **More Actions...** |
| Preview and signals pages | **Switch the Data Set of a Preview**, **Retry Signal Delivery** |

**Show Output** is not in the command palette either: open the **Codenotch** output channel as
[Output channels](#output-channels) explains.

## Settings

Open the Settings editor and search for `Codenotch`, or add the settings to your
`settings.json`.

| Setting | Values | Default | Effect |
| --- | --- | --- | --- |
| `codenotch.cli.path` | A path | empty | The `cn` executable to use. Empty: the project's `node_modules/.bin`, then your `PATH`, then the extension's private copy |
| `codenotch.cli.autoInstall` | `prompt`, `always`, `never` | `prompt` | When a command needs the CLI and none is found: ask before installing a private copy, install it without asking, or never install it |
| `codenotch.cli.version` | A version | empty | The version of `@codenotch/cli` the private copy installs. Empty: the version the extension was built for |
| `codenotch.cli.checkUpdates` | `true`, `false` | `true` | At startup, offer to install a missing CLI; once a day, compare the installed one with npm and offer the update |
| `codenotch.runtime.checkUpdates` | `true`, `false` | `true` | At startup, offer to update the installed runtime when a newer release exists |
| `codenotch.watch.autoStart` | `true`, `false` | `true` | Run `cn watch` on the project as soon as it is found, so the generated files follow your sources |
| `codenotch.project.openPagesIn` | `editor`, `browser` | `editor` | Where **Open the index page** and **Open in portal** open: in a tab of VS Code, or in your browser |
| `codenotch.react.devPort` | 1 to 65535 | `5173` | The port of the first dev server. The next ones take the following free ports |
| `codenotch.tests.codeLens` | `true`, `false` | `true` | Show the links above your code: tests, processes, activities, tables, templates, parameters, manifest and queries |
| `codenotch.validate.enabled` | `true`, `false` | `true` | Underline what `cn validate` reports as you type |
| `codenotch.pdf.browser` | A path | empty | The Edge, Chrome or Chromium executable that **Print PDF** uses. Empty: the first one found in the usual places |
| `codenotch.cnql.languageService` | `true`, `false` | `true` | Completion, checks and navigation in `.cnql` files. `false` keeps only the colors |
| `codenotch.cnql.schemas` | Project name → path | `{}` | The schema files of other projects, for queries on their tables. A path is absolute, or relative to the workspace folder |
| `codenotch.cnql.trace.server` | `off`, `messages`, `verbose` | `off` | Writes the traffic of the CNQL language server to its output channel |
| `codenotch.workspace.recommendExtension` | `prompt`, `always`, `never` | `prompt` | Whether to add the extension to `.vscode/extensions.json`: ask once per project, add it without asking, or never |

The extension also contributes:

- the `cnql` language, for the `*.cnql` files;
- three editors: **Codenotch Project Manifest** (`codenotch.projectManifest`) for `manifest.json`
  and **Codenotch App Manifest** (`codenotch.appManifest`) for `*.manifest.json`, both opened on
  request; **Codenotch Translations** (`codenotch.i18n`), the default editor of `*.i18n.csv`.
  Change these defaults with `workbench.editorAssociations`;
- the JSON language for the `*.table` and `*.jschema` files;
- the `cn-` snippets, for TypeScript and TypeScript React files. See
  [Snippets](code-assistance.md#snippets).

## Tasks and problem matchers

The extension runs each long `cn` command as a task of type `codenotch`, in a terminal of its
own named after the command, such as `cn project start`. The task type has one property,
`command`: the `cn` sub-command, such as `project start`.

Two problem matchers read the output of these tasks and list its errors in the Problems panel:

| Problem matcher | Reads lines such as | For |
| --- | --- | --- |
| `$codenotch` | `<file>(<line>,<column>): error <code>: <message>`, with the severity `error`, `warning` or `info`, and an optional code | The messages of the validation and of the type check |
| `$codenotch-bundle` | `<file>:<line>: <message>`, reported as warnings | The messages of the bundler |

Both list the problems of the files that are not open: an open file already shows its problems
as you type. Use them in your own tasks to get the same list, for example in
`.vscode/tasks.json`:

```json
{
    "version": "2.0.0",
    "tasks": [
        {
            "label": "Compile the project",
            "type": "shell",
            "command": "cn project compile",
            "problemMatcher": ["$codenotch", "$codenotch-bundle"]
        }
    ]
}
```

## Output channels

The extension writes to four output channels. Open the Output panel with **View > Output**,
then pick the channel in the list at the top right of the panel.

| Channel | What it holds |
| --- | --- |
| **Codenotch** | What the extension did and what the CLI answered: runs started from the editor, followed runs, pushes, failures |
| **Codenotch Watch** | What `cn watch` reported |
| **Codenotch Runtime** | The console of the local runtime, after **Show Runtime Logs** |
| **CNQL Language Server** | The service behind the CNQL editor, and its traffic when `codenotch.cnql.trace.server` is on |

The output of a task stays in its terminal, and the output of a dev server in the terminal
`cn react dev <app>`.

## Troubleshooting

**The Project view shows "Open a folder" and "Create a project" instead of your project.**
The extension found no project in the folder you opened. Open the project folder itself, not
its parent: its `manifest.json` must be at the root and declare a `name`.

**Nothing of the extension works, and the status bar shows "Restricted Mode".**
The extension does not run in a folder you have not trusted, because it runs your project's
code. Click **Restricted Mode** and trust the folder.

**The Runtime row says `cn CLI not found`, or VS Code shows "Could not install the Codenotch
CLI. npm (Node.js 20+) must be available on PATH."**
Install the CLI with npm in a terminal, then run **Codenotch: Locate or Install the cn CLI**:

```bash
npm install -g @codenotch/cli
```

To use a `cn` installed elsewhere, set `codenotch.cli.path` to its path.

**A command fails with `error: unknown command` or `error: unknown option`.**
The `cn` in use is older than the extension. Run **Codenotch: Check for CLI Updates**, or set
`codenotch.cli.path` to a newer `cn`.

**A deployment fails with `503 license.required`.**
The local runtime has no license yet. Install it once, in a terminal with
`cn runtime license set @codenotch.license` or from the portal: see [Install your
license](../get-started/install.md#install-your-license).

**Types are missing or out of date in the editor.**
Check the **Watch** row of the Project view. Start it if it is stopped, and click it to read
what it reported.

**A CNQL query knows no table.**
The project has no `generated/db-schema.xml` yet: start the watcher, or declare a table. Check
that the `xmlns` of the query is the `name` of the project.

**The portal keeps asking you to sign in inside VS Code.**
Set `codenotch.project.openPagesIn` to `browser`.

**"'hello' is not deployed on the runtime yet.", or Push to Runtime refuses.**
Start the runtime, then deploy the project once with **Start**. When an image or a font of an
app changed, use **Refresh** instead of **Push to Runtime**.

**Nothing shows above your code about the runtime.**
The latest runs, the state of a table and the value of a parameter show only while the runtime
runs with the project deployed. The extension reads them again after each `cn` command, or a
minute later.

**"No Chromium-based browser (Edge, Chrome, Chromium) was found to print the pdf."**
Install one of them, or click **Set Its Path** and give the path of its executable in
`codenotch.pdf.browser`.

**VS Code asks "Recommend the Codenotch extension in "hello" so your team gets it
automatically?"**
**Add to workspace** adds the extension to `.vscode/extensions.json`: commit that file to share
it. **Never for this project** stops the question for this project, and
`codenotch.workspace.recommendExtension` set to `never` stops it everywhere.

**A message is too short to tell what failed.**
Open the **Codenotch** output channel: it has the detail. The terminal of the task has the whole
output of the CLI. For other problems, see [Troubleshooting](../appendix/troubleshooting.md).
