# Release notes

Each version of Codenotch comes with release notes: what is new, what changed, and what to do
when you update. A version covers everything at once: the runtime, the portal, the CLI, the
npm packages and the VS Code extension share one version number, such as `1.1.0`.

## Read the version numbers

A version number has three parts, `major.minor.patch`:

| A change of… | Means |
| --- | --- |
| The last number, `1.1.0` to `1.1.1` | Fixes only |
| The middle number, `1.1.0` to `1.2.0` | New features; your projects keep working |
| The first number, `1.1.0` to `2.0.0` | Changes that can break existing projects: read the notes before you update |

## Update

- On your machine: `cn update` updates the CLI and `cn runtime update` the local runtime. A
  project deploys only to a runtime of the same version as its `@codenotch/process` package:
  update the package in your projects too. See [Install the
  tools](../get-started/install.md#keep-your-tools-up-to-date).
- On a server: see [Start, stop and update](../operate/maintenance.md).

## Versions

### 1.2.3

Released on 30 October 2026. The full notes are with the
[Codenotch releases](https://github.com/CodenotchSA/codenotch/releases).

What is new:

- **New projects deploy as they are created.** A new project's Codenotch packages take the
  version of the CLI that creates it, so a project created with the CLI 1.2.3 deploys on a
  1.2.3 runtime as it is.
- **Publish to a package store.** `cn project publish` writes a project to a folder, an S3
  bucket or an Azure Blob container, where runtimes install it from. A runtime adds its stores
  in the portal, on **Configuration → Package stores**. See [Publish to a package
  store](../build/deploy.md#publish-to-a-package-store).
- **Answers in any format.** `ctx.respond` answers JSON, text, bytes, a stored rendering or an
  object of storage. See [Requests, responses and
  errors](../build/project-api/requests-and-responses.md).
- **Development runtimes need less setup.** No limit on sign-ins, the `Admin` and `Dev` roles
  of each new project for `admin@example.com`, links on `127.0.0.1`, and an object storage in
  a local folder. See [Run a development runtime](../operate/development-runtime.md).
- **Data.** `p.enum` types a column as the union of its values. A row created without a column
  that has a default takes the default. See [Declare a table](../build/data/tables.md).
- **Checks before the deployment.** The compile refuses what a deployment would refuse, such
  as a table declared twice or a relation to a table the project does not have. See
  [`cn validate`](../cli/other-commands.md#cn-validate).
- **Parameters.** A default satisfies a required parameter, and `cn` and the portal show the
  defaults. The manifest takes a `description`, which the portal shows.
- **Apps.** In `@codenotch/react`, a failed run gives `errorCode`, `status`, `details` and
  `state`, and `startProcess` takes a `timeout`. See [Build a React app](../build/apps/react.md).
- **Security.** The MySQL driver of the runtime fixes
  [GHSA-473q-m89c-ghf8](https://github.com/advisories/GHSA-473q-m89c-ghf8). Update every runtime
  that connects to MySQL.

Before you update:

- **A project created with the CLI 1.2.2** pins older Codenotch packages, and `cn project start`
  refuses it. Set `@codenotch/orm`, `@codenotch/process` and `@codenotch/react` to `1.2.3` in
  its `package.json`.
- **Code that writes a plain `string` to an enum column no longer compiles**, a default
  outside the values included. Write one of the column's values.
- **`@codenotch/react` gives the error of a run as fields.** Read the code from `errorCode`:
  `errorMessage` holds the message alone. `first()` may resolve to `undefined`, and its type
  says so.
- **The compile fails on declarations it used to warn about**: fix the declaration it names.
- **A relation that names its target by its table enters the schema** at the next deployment,
  with its `onDelete`. With `'cascade'`, deleting the parent deletes its children: check these
  relations before you deploy.
- **`run.sentSignals` refuses a `*` that is not at the end of its pattern.** Use a trailing `*`.
- **`ctx.respond` checks its body at the call**, and the journal records a response in a new
  shape. A tool that reads the responses of a downloaded journal must read the new shape.
- **Development runtimes** have no limit on sign-ins and build their links on `127.0.0.1`. Set
  `RATE_LIMIT_AUTH_PER_MINUTE` or `CODENOTCH_PUBLIC_URL` to keep another behaviour.
