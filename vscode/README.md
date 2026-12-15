# Overview and installation

The Codenotch extension for VS Code lets you build, run and test a Codenotch project without
leaving your editor. This page explains what the extension does, installs it, and runs your
first project with it.

## What the extension does

The extension recognises the Codenotch project you open in VS Code and gives you:

| What | What it is for | See |
| --- | --- | --- |
| The Codenotch panel | Your project, the local runtime, your apps, processes and tables, and the runs on the runtime, with their actions one click away | [The Codenotch panel](panel.md) |
| Editors | A form for `manifest.json` and the app manifests, a grid for the translation files, and a query editor for CNQL | [Editors: manifests, translations, CNQL](editors.md) |
| Help while you code | Generated files kept up to date, mistakes underlined as you type, navigation on process ids, tables, parameters and translation keys, actions above your code, and commands that create files | [Help while you code](code-assistance.md) |
| Tests | The tests of your project in the Test Explorer of VS Code | [Run tests](tests.md) |

Everything the extension does goes through the `cn` command-line tool: it runs the same
commands you would type in a terminal. You can use both at the same time. See [The `cn`
command](../cli/README.md).

## Before you begin

- VS Code 1.90 or later.
- Node.js 22.13 or later, with npm.
- The `cn` CLI and the local runtime, with your developer license installed. See [Install the
  tools](../get-started/install.md). The extension can install the CLI and the runtime for you,
  but not the license.

## Install the extension

During the closed beta, the Codenotch team sends you the extension as a `.vsix` file.

1. In VS Code, open the command palette: Ctrl+Shift+P, or Cmd+Shift+P on macOS.
2. Run **Extensions: Install from VSIX…** and choose the file.

The Extensions view lists it as **Codenotch SDK**.

## Open a project

The extension works on the folder you open in VS Code. It recognises a Codenotch project by
the `manifest.json` at the root of that folder, when the manifest declares a `name`.

1. Choose **File > Open Folder…** and open the folder that holds `manifest.json`. Open the
   project folder itself, not its parent.
2. If VS Code asks whether you trust the authors of the files in this folder, trust them. The
   extension runs your project's code through `cn`, so it stays off in Restricted Mode.
3. Click the Codenotch icon in the activity bar. The **Project** view shows your project, the
   state of the local runtime, and the actions of the project.

The status bar shows the name of your project and where it stands on the local runtime:
`hello · not deployed`, `hello · runtime stopped`, or the version deployed, such as
`hello 0.0.0`. Click it for a list of the main actions.

No project yet? Open the folder where you keep your projects, then click **Create a project**
in the Project view. The extension runs `cn project new` in a terminal, which asks for the
template and the name and creates the project in a new folder. When it is done, click **Open
Folder…** in the message and open that new folder.

## Run your project

1. In the Project view, click **Start**. The extension runs `cn project start` in a terminal:
   it compiles the project and deploys it to the local runtime. When the runtime is stopped or
   not installed, the terminal offers to start or install it.
2. When the terminal says the project is running, the **Start** row becomes **Refresh**, with
   the version on the runtime: `v0.0.0 on the runtime`.
3. Click **Open the index page**. Your app opens in a tab of VS Code.

After you change your sources, click **Refresh** to send the changes to the runtime. The
[Quickstart](../get-started/quickstart.md) works the same way: each `cn` command it uses has
its button or its command in VS Code.

## How the extension finds the CLI and the runtime

The extension looks for the `cn` command in this order:

1. the path in the `codenotch.cli.path` setting;
2. the project's own copy, in `node_modules/.bin`;
3. the `cn` on your `PATH`, which `npm install -g @codenotch/cli` installs;
4. a private copy the extension installed for itself.

When it finds none at startup, it asks: "The Codenotch CLI (cn) is not installed on this
machine. Install @codenotch/cli?" Choose **Install globally (npm -g)**: the same install as in
[Install the tools](../get-started/install.md#install-the-cli).

When a command needs the CLI and none is found, the extension asks instead: "The Codenotch CLI
is required to run this project. Install a private copy for this extension?" Install the CLI
with npm in a terminal, then run **Codenotch: Locate or Install the cn CLI**; or choose
**Locate manually…** and pick the `cn` executable.

Once a day, the extension compares your CLI with the latest version on npm and offers the
update. At startup, it also checks for a newer runtime and offers to install it. The runtime
comes from the public Codenotch releases: you don't need a GitHub account or a sign-in.

Apart from npm and the Codenotch releases, the extension talks to your local runtime only, and
it collects no telemetry. A token you paste to test a route is kept in the secret storage of
VS Code, never in a file of your project.

## Next steps

- [The Codenotch panel](panel.md): every view and every action of the panel.
- [Help while you code](code-assistance.md): what the extension does while you write.
- [Commands, settings and troubleshooting](settings.md): every command and setting.
