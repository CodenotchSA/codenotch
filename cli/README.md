# The `cn` command

`cn` is the command-line tool of Codenotch. It creates projects, runs them on the local
runtime, tests, packages and deploys them, and installs and manages the local runtime. This
page covers how to install it, how its commands are organised, the options and environment
variables they share, how to call it from a Node.js script, command completion, and where the
CLI keeps the runtime.

## Before you begin

- Node.js 22.13 or later, with npm. See [Install the tools](../get-started/install.md).

## Install and update

```bash
npm install -g @codenotch/cli
```

Check the installation with `cn info`: it prints the versions of the CLI, of Node.js and of the
local runtime, and whether the runtime is running. `cn update` offers to install the latest
version of the CLI, and `cn runtime update` installs the latest version of the runtime.

## The commands

| Commands | What they work on | Page |
| --- | --- | --- |
| `cn project …` | A project: create, run, test, package and deploy it, and read what the runtime holds of it | [`cn project`](project.md) |
| `cn runtime …` | The local runtime: install, start and stop it, its logs, its parameters, its API tokens | [`cn runtime`](runtime.md) |
| `cn generate …` | The files of a project: starter files to complete, and the files derived from the sources | [`cn generate`](generate.md) |
| `cn react …` | The React apps of a project: a development server with hot reload | [`cn react` and the other commands](other-commands.md) |
| `cn watch`, `cn validate`, `cn portal`, `cn info`, `cn update`, `cn completion`, `cn help` | The project's derived files, its checks, the portal, the CLI itself | [`cn react` and the other commands](other-commands.md) |

Every command has its own help, with examples:

```bash
cn project test --help
```

`cn help <command>` prints the same help. This documentation names every command and its main
options; the help of each command lists all of them.

## Options

| Option | Where | What it does |
| --- | --- | --- |
| `-h`, `--help` | Everywhere | Prints the help of the command |
| `-V`, `--version` | `cn` alone | Prints the version of the CLI |
| `-q`, `--quiet` | Everywhere | Prints only the results, the warnings and the errors, without the progress |
| `-p`, `--project-path <path>` | `cn project …`, `cn watch` | The project folder. Default: the current folder |
| `-s`, `--service <name>` | The `cn project` commands that read the deployed project | Another project deployed on the runtime, by its name. Default: the `name` of the project's `manifest.json` |
| `--json` | Most commands | Prints the result as JSON, for a script or an agent |
| `-y`, `--yes` | The commands that ask for a confirmation | Confirms without asking |
| `--skip-version-check` | `cn project start`, `refresh`, `deploy`, `push-file`, `test` | Goes on when the version of the runtime differs from the project's. See [the version check](../build/deploy.md#the-version-check) |

`-p` is the project folder only for `cn project` and `cn watch`. Elsewhere it means something
else: the port for `cn runtime start` and `cn react dev`, and the destination folder for
`cn generate table`, `document`, `process` and `app`. The commands of `cn generate` that
rebuild derived files take the project folder as `-f`.

## JSON arguments

The commands that take JSON, such as the input of `cn project run`, the data of
`cn project preview` or the connector of `cn runtime params set`, take it in three forms:

- the JSON itself, in single quotes: `cn project run Greet '{"name":"Grace"}'`;
- `@<file>`, to read it from a file: `cn project run Greet @greet.json`;
- `-`, to read it from the standard input.

In PowerShell, the double quotes inside an argument do not always reach `cn`, and an argument
that starts with `@` means something else. Pipe the JSON to the command and give `-` in its
place, or put `@<file>` in quotes:

```powershell
# PowerShell
'{"name":"Grace"}' | cn project run Greet -
cn project run Greet "@greet.json"
```

A command takes one argument from the standard input: when it takes two JSON arguments, such
as `--connector` and `--secrets`, read the other one from a file.

## Results and exit codes

- Results go to the standard output, progress and messages to the standard error: redirect a
  result to a file without the progress.
- A command that fails exits with code 1. So do the checks: `cn validate` and
  `cn project compile` on an error, `cn project test` when a test fails or no test runs, the
  project not compiling included, `cn project status` when the project is not deployed or its
  last deployment failed, `cn project run` when the run ends in error.
- A call the runtime refuses prints its status and the reason the runtime gives, such as
  `503 - license.required: This host has no license installed. …`.
- Outside a terminal, in a script or a pipeline, every question gets its default answer: the
  CLI installs or starts the runtime when a command needs it, and never confirms a deletion.
  Pass `--yes` to confirm.

## Call `cn` from a Node.js script

On Windows, `cn` is a `cn.cmd` file, which Node.js starts only through a shell:
`spawn('cn', args, { shell: true })` works, but Node.js warns (`DEP0190`) and the arguments go
through the quoting rules of the shell. Start the script of the CLI with Node.js itself instead.
It works the same way on every system:

```js
// scripts/list-notes.mjs
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// The CLI installed in the project: npm install --save-dev @codenotch/cli
const cli = createRequire(import.meta.url).resolve('@codenotch/cli/dist/bin/cli.js');

const result = spawnSync(process.execPath, [cli, 'project', 'data', 'Note', '--json'], { encoding: 'utf8' });
if (result.status !== 0) {
    throw new Error(result.stderr);
}
const page = JSON.parse(result.stdout);
```

With the CLI installed globally instead, its script is `@codenotch/cli/dist/bin/cli.js` under
the folder that `npm root -g` prints.

## Environment variables

| Variable | What it does |
| --- | --- |
| `CODENOTCH_PATH` | The folder of the local runtime. Default: `~/.codenotch` |
| `CODENOTCH_DEBUG` | Set to `1` to print the stack trace of a failure and the debug lines |
| `SHUTDOWN_TIMEOUT_SECONDS` | How long `cn runtime stop` lets the runtime save its runs in progress before it stops it. Default: `90` |
| `CODENOTCH_ALLOWED_ORIGINS` | The web origins the local runtime allows, when none is declared with `cn runtime cors` |
| `CODENOTCH_PUBLISH_TO` | The package store `cn project publish` writes to when you give neither `--to` nor `--local` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | The credentials `cn project publish` uses for an S3 bucket. `AWS_REGION` and `AWS_ENDPOINT_URL_S3` stand for `--region` and `--endpoint` |
| `AZURE_STORAGE_SAS_TOKEN`, `AZURE_STORAGE_CONNECTION_STRING` | The credentials `cn project publish` uses for an Azure Blob container: a SAS token, else the account's connection string |

## Command completion

Completion lets your terminal complete commands and options with the Tab key, in bash, zsh
and PowerShell:

```bash
cn completion --install
```

The command detects your shell and adds one line to its profile. Open a new terminal to use
it. `cn completion <shell>` prints the script instead, to install it yourself.

## Where the CLI keeps the runtime

The CLI installs one local runtime for all your projects, in `~/.codenotch`, or in the folder
`CODENOTCH_PATH` names.

| In the folder | What it is |
| --- | --- |
| `codenotch` (`codenotch.exe` on Windows) | The runtime |
| `data/` | Its data: the database, the stored files, the license you installed in the portal, and in `data/packages/` the packages `cn project publish --local` writes. `cn runtime clear` erases it |
| `runtime.json` | What the CLI remembers of the runtime: its address, its port, its version, the web origins it allows |
| `runtime.pid` | The process id of the runtime the CLI started. The CLI takes the runtime for running only while that process runs the runtime |
| `runtime.log`, `runtime.previous.log` | The console of the runtime, and of its previous start. `cn runtime logs` reads them |
| `.env` | Optional: configuration variables the runtime reads when it starts |

The runtime answers at `http://127.0.0.1:5005`, or on the port of its last
`cn runtime start -p <port>`.

The `cn` commands only see the runtime the CLI started in the background, with
`cn runtime start`, `cn project start` or another command that starts it. They do not see a
runtime started with `cn runtime start --attach`, in Docker, or by running the executable
yourself.

### Run a second runtime

To try two customers or two versions side by side, run a second local runtime beside the
first. Each runtime lives in its own folder: set `CODENOTCH_PATH` to another folder, and every
`cn` command run with it set works on the runtime of that folder, with its own port, data,
license and projects. Install it, then start it on a port of its own:

```bash
# bash, zsh
export CODENOTCH_PATH=~/.codenotch-second
cn runtime install
cn runtime start -p 5010 --license @codenotch.license
```

```powershell
# PowerShell
$env:CODENOTCH_PATH = "$HOME\.codenotch-second"
cn runtime install
cn runtime start -p 5010 --license "@codenotch.license"
```

In that terminal, `cn project start` deploys to the second runtime, `cn portal` opens its
portal. In another terminal, without the variable, `cn` works on the first one.
`cn runtime start -d <path>` also moves the data of a runtime to another folder.

Two runtimes on the same machine are two separate runtimes, not a cluster: each one runs its
own projects and knows nothing of the other.

## Next steps

- [`cn project`](project.md): every command on a project.
- [Install the tools](../get-started/install.md): install the CLI and the runtime step by step.
- [Work with a coding agent](../build/coding-agents.md): let an agent drive `cn`.
