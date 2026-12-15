# `cn react` and the other commands

This page covers `cn react`, the development server of a project's React apps, and the
commands outside the groups: `cn watch`, `cn validate`, `cn portal`, `cn info`, `cn update`,
`cn completion` and `cn help`. It lists every command with its main options;
`cn <command> --help` lists all of them, with examples.

## `cn react`

| Command | What it does | Main options |
| --- | --- | --- |
| `cn react dev [app]` | Starts the development server of an app, with hot reload on the sources of the project, and opens it in the browser. Without a name, the project's only app, or a menu when it has several | `-p <port>`, default `5173`; `-c <url>`, the runtime the app talks to, default the local runtime; `--no-open` |
| `cn react clean [app]` | Deletes the temporary folders the builds and the development servers left under `.codenotch`, for one app or for all | |

When the port is taken, `cn react dev` asks whether to stop the program that holds it or to
use a free port. Outside a terminal, it fails and lists the free ports.

The development server is for working on an app: `cn project start` and `cn project refresh`
build the apps and deploy them with the rest of the project. See [Build a React
app](../build/apps/react.md).

## `cn watch`

```bash
cn watch
```

`cn watch` brings the files of `generated/` up to date, then rebuilds them each time you save a
source they come from: a table, a document store, a process, the manifest, a translation file,
the schema history. It runs until you stop it with Ctrl+C, and deploys nothing: run
`cn project refresh` to deploy.

| Option | What it does |
| --- | --- |
| `-p <folder>` | The project folder. Default: the current folder |
| `--debounce <ms>` | How long to wait after a change before rebuilding. Default: `50` |
| `--json` | Prints one line of JSON for each batch of changes: the events, the files written, the warnings |

`cn watch --help` lists which file each change rebuilds. See [Tour of a
project](../get-started/project-tour.md#the-files-the-cli-generates).

## `cn validate`

```bash
cn validate
```

`cn validate [path]` checks a file, or every file of a folder, and prints hints, warnings and
errors. Without a path, it checks the current folder. It checks what a deployment would
refuse, before anything is sent: the manifest and the app manifests, the processes and the
packages they import, the names of the tables and processes, the translation files and the
schema history. A key the manifest does not take is reported with the key you most likely
meant. The command exits with code 1 when it finds an error.

It first regenerates the files of `generated/`, as `cn project compile` does, so the scripts
are checked against them even before the first compile. With `--stdin`, nothing is written.
These declarations, which a deployment would refuse, are errors in `cn validate` and in
`cn project compile` alike, with the file and the line:

- a table or a document store whose name is not written in place, is not an identifier, or is
  declared twice, whatever the letter case;
- a table whose name ends in `_rls` or starts with `cnql_`, in any letter case: the runtime
  keeps names of that form for itself;
- a column named exactly `Count`, `calc`, `case`, `bool` or `column`, the names of the helpers
  a query offers on every row: rename it, or, on a table of another source, leave it out of the
  declaration;
- a column of a type the schema does not know, or a `p.autoIncrement()` key: a table is keyed
  by its UUID `Id`;
- an ordinary column named `CreatedAt`, `UpdatedAt` or `Version`, in any letter case: declare
  them with `p.createdAt()`, `p.updatedAt()` and `p.version()`;
- a relation whose target is not a table of the project;
- a document store whose shape the deployment would refuse, such as a key the platform
  manages (`UpdatedAt`);
- an access policy, of a table or a document store, that the CLI cannot read from the sources
  or that `@codenotch/orm` refuses: deployed without it, the table would refuse everyone;
- a `signal()` trigger on a signal only the platform sends, under `connectors.`, `datastores.`,
  `subscriptions.`, `usertasks.` or `processes.`: use the typed trigger of that event instead.

The CLI reads the declarations from the sources, never runs them. A value written in place, a
`const` of the same file, or a value another file of the project exports and the declaration
imports with a relative path, such as `import { STAFF_ONLY } from '../lib/policies'`, is read.
A value built when the code runs, or taken from a package, is not: it is left out with a
warning, or fails as above when it is an access policy.

| Option | What it does |
| --- | --- |
| `--json` | Prints the messages as a JSON array, each with its `severity`, its `code`, its `message`, the key it is about as `target`, and its `line` |
| `--nolimit` | Checks every file of the folder. Default: the first 100 |
| `--stdin` | Checks the text read on the standard input as the content of the file at `path`, which is left untouched: how an editor checks a file it has not saved |

## `cn portal`

```bash
cn portal
```

Opens the portal of the local runtime in your browser, at `http://127.0.0.1:5005/portal`.
Offers to install or start the runtime when needed. See [The portal](../portal/README.md).

## `cn info`

```bash
cn info
```

```text
Codenotch CLI
- CLI version: 1.2.2
- Node.js version: v24.20.0
- Platform: darwin arm64
- Current directory: /Users/ada/expenses
Codenotch runtime
- Version: v1.2.2 at /Users/ada/.codenotch/codenotch
- Status: not running (http://127.0.0.1:5005)
```

Prints the versions of the CLI, of Node.js and of the local runtime, and whether the runtime
is running. `--json` prints the same as JSON. `cn runtime info` tells more about the runtime.

## `cn update`

```bash
cn update
```

Checks npm for a newer version of the CLI, and offers to install it with `npm install -g`.
Alias: `upgrade`. When your `cn` does not come from the global npm folder, the command prints
the command to run instead. `cn runtime update` updates the runtime.

| Option | What it does |
| --- | --- |
| `-c`, `--check` | Only tells whether a newer version exists |
| `-y`, `--yes` | Installs without asking. Required outside a terminal |
| `--json` | Prints the versions as JSON, and installs nothing |

## `cn completion`

```bash
cn completion --install
```

Sets up the completion of `cn` commands and options with the Tab key, in bash, zsh and
PowerShell. `--install` detects your shell and adds an activation line to its profile, after
asking; `-y` does not ask. Open a new terminal to use it.

`cn completion <shell>` prints the completion script of `bash`, `zsh` or `powershell`
instead. To install it yourself, add the activation line to the profile of your shell:

| Shell | Line | Profile |
| --- | --- | --- |
| bash | `eval "$(cn completion bash)"` | `~/.bashrc` |
| zsh | `eval "$(cn completion zsh)"` | `~/.zshrc` |
| PowerShell | `cn completion powershell \| Out-String \| Invoke-Expression` | `$PROFILE` |

## `cn help`

`cn help` lists the commands, and `cn help <command>` prints the help of one, as
`cn <command> --help` does.
