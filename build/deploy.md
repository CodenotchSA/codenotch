# Deploy your project

To deploy is to send your project to a runtime as a package: the runtime checks it, updates
the project's tables and serves the new version. This page covers deploying to your local
runtime with `cn`, the version check, the permissions a project asks for, building a package,
publishing a package to a package store, and installing a package on a server, with the
address it answers at and the changes that remove data.

## Before you begin

- A project: see the [Quickstart](../get-started/quickstart.md).
- The local runtime installed, with its license: see [Install the tools](../get-started/install.md).
- To install on a server: a runtime run by your organisation, and an administrator account on
  it. See [Operate](../operate/README.md).

## What a deployment does

The CLI compiles your project and packs it into one zip file, the package. The runtime that
receives it checks all of it before it changes anything: a problem anywhere refuses the whole
deployment, with every problem listed, and the version already installed keeps running. When
everything is valid, the runtime updates the database, registers the processes and serves the
new apps.

- A parameter the manifest declares `required` must have a value on the runtime, or a
  `default` in its declaration, or the deployment is refused. See
  [Parameters](integrations/parameters.md).
- A permission the manifest declares, and that is not `optional`, must be granted to the
  installed project or accepted by the deployment, or the deployment is refused. See [Accept
  the project's permissions](#accept-the-projects-permissions).
- The package must hold its files themselves: a symbolic link among them refuses the
  deployment. A package that `cn` builds has none, but a folder you install from may.
- The runs in progress keep the code they started with, unless their process says otherwise.
  See [Deploy new code to running processes](processes/versioning.md).
- The database only grows on its own: new tables and columns. Renames and removals are
  described [below](#changes-that-remove-data).

## Deploy to your local runtime

| Command | What it does |
| --- | --- |
| `cn project start` | Compiles the project, deploys it and opens it in your browser. Offers to install or start the runtime when needed |
| `cn project refresh` | Compiles the project and deploys your changes. Refuses when the compilation reports errors, unless `--ignore-errors`. Names the version it deploys and the one it replaces |
| `cn project package`, then `cn project deploy` | Builds the package, then deploys it. `cn project deploy` takes the package of `.codenotch/` unless you name one |
| `cn project push-file <path>` | Replaces one file of the deployed project, such as a process bundle, without a full deployment. For quick tries only |

`cn project start` deploys even when the compilation reports errors: it lists them, then goes
on. Read its output, or run `cn project compile` first.

After a deployment, `cn project status` shows the state of the project, and the errors and
warnings of its last deployment. It exits with code 1 when the last deployment failed.

To check a project before you deploy it:

| Command | What it checks |
| --- | --- |
| `cn validate` | The files of the project, on your machine: the manifest, the app manifests, the processes, and the declarations of tables and document stores a deployment would refuse. It regenerates `generated/` first |
| `cn project compile` | That the whole project compiles, with the same checks of the declarations. Nothing is deployed |
| `cn project verify` | What the runtime would refuse in the package, such as a uri another project already uses. Nothing is deployed |

## The version check

A project deploys only to a runtime of the same version as the `@codenotch/process` package
of its `package.json`. Before it sends anything, the CLI compares the two and stops when they
differ:

```text
The runtime is version 1.2.2 but the project is written against @codenotch/process 0.1.13 (package.json): the two must match. Install the package of the runtime ('npm install -D @codenotch/process@1.2.2'), or the runtime of the package.
Nothing was deployed. Run with '--skip-version-check' to go on anyway.
```

Install the Codenotch packages of the runtime's version in your project, `<version>` being
the version the message names:

```bash
npm install -D @codenotch/process@<version> @codenotch/sdk@<version>
npm install @codenotch/react@<version> @codenotch/orm@<version>
```

When the project is the newer of the two, update the local runtime instead:
`cn runtime update` installs the latest release. `cn project start`, `refresh`, `deploy` and
`push-file` make this check against the running runtime; `cn project test` makes it against
the installed one.

The runtime itself does not make this check. Before you install a package on a server, build
it with the Codenotch packages of that server's version.

## Accept the project's permissions

A project that works with the users of the runtime, beyond its own data, declares the
permissions it needs in the [`permissions`](../reference/manifest.md#permissions) of its
manifest: see [Manage users from a process](processes/users.md). Whoever installs the project
accepts them, and the runtime grants them to the installed project.

- **`cn project start`, `refresh` and `deploy`** list the permissions the installed project does
  not hold yet, and ask once for all of them together:

  ```text
  Expenses requires the following permissions:
    - users.write: The Team page adds colleagues.
    - users.read (optional): The Team page lists who has access.
  Do you accept? [Y/n]
  ```

  Answering yes accepts them all, the optional ones included. Answering no stops the command
  before anything is deployed when one of them is required, and deploys without them when all
  are optional. `-A`, `--accept-permissions`, accepts them without asking. Outside a terminal,
  such as in a pipeline, nothing is asked: without `-A`, it goes on as if you answered no.
- **The portal's Install project page** lists them. Installing grants the required ones; tick
  an optional one to grant it too.
- **The platform API** takes `acceptPermissions`: see [From a script](#from-a-script).
- **A project the runtime deploys when it starts**, from `CODENOTCH_PROJECTS`, gets every
  permission its manifest declares.

The permissions belong to the installed project, not to the package. They stay granted when you
deploy a new version. A new version that declares one more permission needs that one accepted,
and a permission the new version no longer declares is withdrawn. An administrator also grants
and withdraws them on the project's **Permissions** tab in the portal, without a deployment:
see [Install and manage projects](../portal/projects.md).

A required permission that is neither granted nor accepted refuses the deployment, with
`the permission 'users.write' is required and was not accepted`.

## Build a package

```bash
cn project package
```

```text
✓ Compilation complete
Project built successfully at /Users/ada/expenses/.codenotch/build.zip
```

`-o <file>` writes the package elsewhere. The package holds your compiled processes and
activities, your built apps, your templates and the schema of your tables. It holds no test
file, no `.env` file, no hidden folder such as `.vscode` or `.claude`, and no setting of your
machine: the same package installs on any runtime of its version. A runtime refuses a
package over 256 MB.

The package leaves out the hidden folders of the project, such as `.git`, `.claude` or
`.vscode`, `node_modules`, a subfolder that holds its own `manifest.json`, and the `.env` files
at the root of the project, such as `.env` and `.env.local`. `.env.example` stays.

## Publish to a package store

A package store is a folder, an S3 bucket or an Azure Blob container where runtimes find
packages to install: their portal's install page lists them. `cn project publish` packages
your project and writes it there:

```bash
cn project publish --to s3://acme-releases/stable
```

```text
→ Packaging the project
…
✓ Compilation complete
→ Publishing expenses@1.1.0 to s3 acme-releases/stable
expenses@1.1.0 published to s3 acme-releases/stable (412 KB)
```

The package is written as `<name>/<version>.zip` under the store's prefix, with the `name` and
the `version` of `manifest.json`. `--to` takes:

| Store | `--to` |
| --- | --- |
| A folder | Its path, such as `/srv/codenotch/packages` |
| An S3 bucket | `s3://<bucket>[/<prefix>]`. For an S3-compatible service, add `--endpoint <url>`, and `--region <region>` when it needs one; `--path-style` puts the bucket in the path |
| An Azure Blob container | `https://<account>.blob.core.windows.net/<container>[/<prefix>]` |

`--local` publishes to the store of your local runtime instead, to try it: its portal's install
page lists the package. `CODENOTCH_PUBLISH_TO` sets the store when you give neither `--to` nor
`--local`.

The rules of a publication:

- **A published version never changes.** Publishing the same package again succeeds and writes
  nothing. Other content under a version already published is refused, with exit code 1. A
  package built again counts as other content, since each build gives other bytes: raise the
  version with `cn project bump` before you publish a new one. There is no option to replace a
  version.

  ```text
  Aborted: expenses@1.1.0 is already published in s3 acme-releases/stable with other content: a published version never changes. Raise the version ('cn project bump') and publish again
  ```

- **The project must compile without an error**, and its version must be an exact version,
  such as `2.3.0` or `2.4.0-rc.1`, without build metadata (`+…`).
- **A package over 256 MB gets a warning**: a runtime refuses the upload of a package over
  256 MB.
- `--package <zip>` publishes a package built earlier, such as the one your pipeline tested,
  instead of packaging the project. `--dry-run` checks everything and writes nothing.
- `--json` prints the `reference` (`expenses@1.1.0`), its `name` and `version`, the `key` in
  the store, the store's `location`, the `size` and `sha256` of the package, `alreadyPublished`,
  `true` when the store held this version with the same content, and `dryRun`.

### The credentials of a store

The credentials come from the environment, never from an option. `--to` refuses a connection
string, a SAS token or a SAS URL, and says which variable it goes to.

| Store | Variables |
| --- | --- |
| An S3 bucket | `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, with `AWS_SESSION_TOKEN` for temporary credentials. `aws configure export-credentials --format env` prints them for a profile or an SSO sign-in |
| An Azure Blob container | `AZURE_STORAGE_SAS_TOKEN`, the SAS token of the container or of the account, or `AZURE_STORAGE_CONNECTION_STRING`, the account's connection string with its key or a `SharedAccessSignature` |

The Azure portal shows a SAS as a token and as a SAS URL. The token is the part of the URL
after `?`; the part before it is the container's address, for `--to`. A SAS that may create
blobs is enough to publish. With the read permission too, publishing the same version again
succeeds instead of being refused.

Set a variable for the session of your shell:

```bash
export AZURE_STORAGE_SAS_TOKEN='sv=...&sig=...'
```

In PowerShell, write `$env:AZURE_STORAGE_SAS_TOKEN = 'sv=...&sig=...'`; in `cmd`,
`set "AZURE_STORAGE_SAS_TOKEN=sv=...&sig=..."`.

A runtime reads the store once its operator adds it: see [Serve project packages from a
package store](../operate/package-stores.md).

## Install on a server

`cn` deploys to your local runtime only. To install a package on another runtime, use its
portal, its platform API, or its configuration, or [publish it to a package
store](#publish-to-a-package-store) the runtime reads.

### From the portal

1. Sign in to the portal of the runtime, at `https://<your-runtime>/portal`, as an
   administrator.
2. Open **Projects** and click **Install project**.
3. Choose **Upload** and drop the `.zip` file.
4. Under **Install as**, choose **A new instance**, with its **Name** and its **Uri**, or the
   installed project the package updates.
5. Give the required parameters a value. Under **Permissions**, the page lists the permissions
   the project asks for and does not hold yet: tick the optional ones you grant.
6. Click **Install**.

See [Install and manage projects](../portal/projects.md).

### From a script

`POST /project/upload` installs a package with an [API token](../platform-api/api-tokens.md).
The token must act as an administrator of the runtime: a service account with the portal's
`Admin` role, or your own user if you are an administrator. Give it the scope
`tenant:projects:read,write`.

```bash
curl -X POST "https://<your-runtime>/project/upload" \
  -H "Authorization: Bearer <api-token>" \
  -F "file=@.codenotch/build.zip" \
  -F "serviceName=expenses"
```

| Form field | What it is |
| --- | --- |
| `file` | The package |
| `serviceName` | The name to install the project under. An installed project of that name is updated |
| `uri` | The uri of a first install. Left out, the uri of the manifest |
| `allowDestructiveChanges` | `true` to allow the changes that remove data, see [below](#changes-that-remove-data) |
| `acceptPermissions` | The [permissions](#accept-the-projects-permissions) accepted, among those the manifest declares: their names separated by commas, or `*` for all of them |

A token accepts a permission only when its own scopes cover what the permission opens:
`tenant:users:read` for `users.read`, `tenant:users:write` for the others. `POST /project`, the
install from a package store, takes `acceptPermissions` in its JSON body: a list of names, or
`["*"]`.

The runtime answers `202 Accepted` and deploys in the background. `GET /<name>/project`, with
the same token, returns the state of the project: its `operation.status` is `IN_PROGRESS`,
then `SUCCEEDED` or `FAILED`, with the reasons in `operation.errors`. [Automate with
CI](ci.md) shows a pipeline that waits for it.

### When the runtime starts

A runtime you start yourself deploys the folders that `CODENOTCH_PROJECTS` names, at every
start: `<name>=local:<folder>`, several separated by `;`. The folder holds an unzipped
package, on the runtime's machine. A relative path starts from the folder of the runtime's
executable. Such a project gets every permission its manifest declares. See [Configuration variables](../reference/configuration.md).

## Choose the uri

The uri is the first segment of the project's addresses: its apps answer at `/<uri>/<app>/`
and its API at `/<uri>/api/…`. A first install takes the uri of the manifest, unless you give
another one: `cn project deploy --uri <uri>`, the `uri` form field, or the portal's **Uri**
field. Installing the same package twice, under two names and two uris, gives two independent
projects.

A deployment never changes the uri of an installed project. To change it, run
`cn project uri <uri>` on your machine, or click **Change uri** on the project's page in the
portal. The links to the former uri stop working, and the runs already in progress keep the
uri they started with.

## Changes that remove data

On its own, a deployment never removes anything from the database. Every rename, drop or
narrowing of a table or a column goes through the project's schema history, which you write
with `cn project history`: see [Change a table safely](data/schema-changes.md).

Dropping a table or a column, narrowing the type of a column, or making the retention of a
table or a document store stricter also needs a deployment that allows it. A development
runtime, such as your local runtime, allows it by default. A production runtime refuses it,
unless the deployment allows it explicitly.

| Where | To allow | To refuse |
| --- | --- | --- |
| `cn project start`, `refresh`, `deploy` | `--allow-destructive-changes` | `--no-allow-destructive-changes` |
| `POST /project/upload` | `allowDestructiveChanges=true` | `allowDestructiveChanges=false` |

The portal's **Install project** page has no such option: on a production runtime, install a
package that drops or narrows something through the platform API.

> [!WARNING]
> A drop erases the data of the table or the column for good, on every runtime the package is
> installed on.

## Next steps

- [Automate with CI](ci.md): test, package and install the project from a pipeline.
- [Change a table safely](data/schema-changes.md): rename and remove tables and columns.
- [Install and manage projects](../portal/projects.md): what an administrator does with your
  project.
