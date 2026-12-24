# Glossary

The terms of Codenotch, in alphabetical order, each with the page that explains it.

**Access policy.** The part of a table's declaration that says who, besides the project's own
processes, may read, create, update or delete its rows: per audience, and for staff per role.
See [Control who can read your data](../build/data/access-policies.md).

**Activity.** Node.js code that a process calls to do what a process cannot: use an npm
package, run CPU-heavy work. It runs outside the process, and its result is recorded in the
process's journal. See [Activities](../build/processes/activities.md).

**Agent tool.** A process an AI agent can call through the project's MCP endpoint, at
`/<uri>/mcp`. A process becomes one with the `mcp.tool` trigger. See [Expose tools to AI
agents](../build/project-api/agent-tools.md).

**API token.** A long-lived credential, `CN_…`, with which a machine calls a runtime: a CI
pipeline, a partner system. It acts as a user or as a service account, limited by its scopes.
See [API tokens](../platform-api/api-tokens.md).

**App.** A React app of a project, served by the runtime at `/<uri>/<app>/`. See
[Apps](../build/apps/README.md).

**App manifest.** The `<app>.manifest.json` file next to an app: its name, its page title,
who may open it, and what makes it installable. See [Control who opens an
app](../build/apps/access-and-sign-in.md).

**Audience.** One of the four kinds of callers an access policy names: `public`, `external`,
`internal` and `system`, or `everyone` for all four at once.

**CNQL.** The query language of Codenotch. Queries written in TypeScript compile to CNQL;
you can also write it by hand. See [CNQL](../reference/cnql.md).

**Connector.** A connection to an external service (email, SMS, chat, payment, LLM, decision
model, object storage, file transfer, database, signing key, HTTP API, Git repository) that a
project declares as a parameter and an administrator registers on the runtime as a connector
entry. See [Connectors](../build/integrations/README.md).

**Connector entry.** One connector registered on a runtime, such as the company's SMTP
server: a kind, a provider and its settings. A project's connector parameter is bound to an
entry. See [Connectors, parameters and hosted files](../portal/connectors.md).

**Connector event.** A message an external service sends through its connector, such as a
payment that succeeded or a chat message. It can start a process or wake a waiting run.

**Credits.** Prepaid balances that a project grants to its users and spends when they consume
a service. See [Credits](../build/monetization/credits.md).

**Development runtime.** A runtime in development mode: SQLite, a one-click sign-in without
password, a free developer license. The local runtime that `cn` installs is one. See [How Codenotch
works](../introduction/how-it-works.md#the-runtime).

**Document store.** Storage for JSON documents read and written by id, each of the shape
the store declares with `defineDocument()`. See
[Document stores](../build/data/document-stores.md).

**Durable execution.** The way the runtime runs a process: it records every step, so a run
survives restarts and new deployments, and resumes where it stopped. See [Durable
execution](../build/processes/durable-execution.md).

**Ephemeral process.** A process that runs once, without a journal, for quick reads: it does
not survive a restart. See [Ephemeral processes](../build/processes/ephemeral-processes.md).

**External user.** A signed-in user outside your organisation: a customer, a partner.

**Generated files.** The files the CLI derives from your sources, in the `generated/` folder:
the database schema, types, translation classes. Never edit them. See [Tour of a
project](../get-started/project-tour.md#the-files-the-cli-generates).

**Instance.** The portal's word for a run of a process.

**Internal user.** A user of your organisation, with roles on your projects.

**Journal.** The record of every step a run took. The runtime replays it to resume a run, and
the portal shows it as the run's timeline.

**License.** The signed document a runtime needs to run projects: a free developer license
for a development runtime, a production license otherwise. Without one, a runtime is
restricted to sign-in and the portal's License page. See [License](../operate/license.md).

**Manifest.** The `manifest.json` file at the root of a project: its names, its version, its
languages, its roles, its parameters and its permissions. See [Manifest
reference](../reference/manifest.md).

**Meter.** A counter of usage per user and per month, which a project reads to bill, and
which an administrator can cap. See [Usage meters](../build/monetization/meters.md).

**Name.** The identifier of a project on a runtime, such as `shop`: lowercase letters, digits
and `_`. It never changes once installed.

**Package.** The zip file that `cn project package` builds from a project, and that a runtime
installs.

**Package store.** A storage location, such as a folder or a bucket, that holds project
packages by name and version, and from which a runtime installs them. `cn project publish`
writes a package to one. See [Serve project packages from a package
store](../operate/package-stores.md).

**Parameter.** A value a project declares in its manifest and each deployment provides: a
text, a number, a boolean, a secret or a connector. See
[Parameters](../build/integrations/parameters.md).

**Permission.** What a project asks of the tenant beyond its own data, such as reading its
users (`users.read`). The project declares it in its manifest, and an administrator accepts it
when the project is installed. See [Manage users from a
process](../build/processes/users.md#the-permissions).

**Platform API.** The HTTP API of a runtime itself: everything the portal does. See [Platform
API](../platform-api/README.md).

**Portal.** The administration web app of a runtime, at `/portal`. See [Portal
guide](../portal/README.md).

**Process.** The server-side logic of a project: a `process()` declaration with its triggers,
the `auth` that says which people may start it, and a `run` function. See
[Processes](../build/processes/README.md).

**Project.** What you build: a folder of TypeScript sources with a `manifest.json`, which the
runtime deploys as one package.

**Rendering.** A document a process produced from a template. PDFs are stored on the runtime, as
stored files; emails are sent, not stored. See [Render emails and PDFs](../build/renderings.md).

**Replay.** What the runtime does to resume a run: it executes the run's code again from the
top and hands back the recorded result of each step it already took.

**Retention.** How long the records of a table or a document store live. The runtime deletes
the expired ones once a day. See [How long rows live](../build/data/tables.md#how-long-rows-live).

**Restricted mode.** The state of a runtime without a valid license: it answers sign-in, the
portal's License page and the health probes, and refuses everything else with `503`. See
[License](../operate/license.md#without-a-license-restricted-mode).

**Role.** A name a project declares, such as `Manager`, that an administrator gives to
users. Processes, apps and tables can require one. The portal has roles of its own, **Admin**
and **Manager**, which act on the runtime and give nothing on a project.

**Room.** Where the pages of an app and the processes of its project exchange live messages. A
project declares types of rooms, and a process decides who joins. See [Exchange live messages in
a room](../build/apps/rooms.md).

**Row-level security (`rls`).** An access level that limits a caller to the rows granted to
them.

**Run.** One execution of a process, from its trigger to its end.

**Runtime.** The Codenotch server that deploys and runs projects. The local runtime is the
one on your machine.

**Schema history.** The `schema-history.json` file next to the manifest: the renames, drops
and narrowed types of a project's tables, in order, which every deployment replays on a
database that has not seen them. `cn project history` writes it. See [Change a table
safely](../build/data/schema-changes.md).

**Scope.** Who may start a process or open an app: `public`, `external` or `internal`. For an
API token, a scope is one of the rights it is limited to, such as `process:*@shop:start`.

**Service account.** The identity of an API token that does not act as a person, with the
roles an administrator gives it.

**Signal.** A named message a process broadcasts with `ctx.sendSignal`, which can start
processes, wake waiting runs and be streamed to apps. See [Wait, signal and
combine](../build/processes/waits-and-signals.md).

**Stored file.** A file the runtime keeps for a project: a PDF a process rendered, or a file a
caller uploaded to a route. A process holds it as a `StoredFile`, a reference, never as its
bytes. See [Receive files](../build/project-api/uploads.md).

**Subscription.** A customer's recurring term on a plan, which the runtime moves through
renewal, grace and expiry. See [Subscriptions](../build/monetization/subscriptions.md).

**Table.** Rows and columns with a schema, declared with `defineEntity()`. See [Declare a
table](../build/data/tables.md).

**Template.** A file of the `templates/` folder that turns data into an email or a PDF.

<a id="tenant"></a>**Tenant.** One runtime deployment and everything it holds: its database, its
users, its connectors, its configuration and its projects. Its name, `dev` unless the operator
sets `CODENOTCH_TENANT`, names its database and shows on the portal's **Overview** page, such
as "Tenant dev". See [Configuration variables](../reference/configuration.md#runtime).

**Tenant parameter.** A value or a secret an administrator stores on a runtime, once, for
several projects or connector entries to use. See [Parameters](../build/integrations/parameters.md).

**Trigger.** What starts a process: an HTTP request, an agent's tool call, a timer, a
signal, a data change, a connector event, a subscription event, a task's end, a deployment, or
a start by its id, `call()`. A process starts only through the triggers it lists; one that
lists none is started by its id. See [Triggers](../build/processes/triggers.md).

**Uri.** The first segment of a project's addresses, such as `shop` in `/shop/api/orders`:
lowercase letters, digits and `-`. An administrator can change it.

**User task.** A piece of work a process gives to a person, with a form, and waits for. See
[User tasks](../build/user-tasks.md).

**Versioning.** What a new deployment does to the runs already in flight: `pinned`,
`try-upgrade`, `upgrade` or `restart`. See [Deploy new code to running
processes](../build/processes/versioning.md).
