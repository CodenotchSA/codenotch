# Install and manage projects

The **Projects** page of the portal installs project packages on the runtime, updates them, and
removes them. Each project has a page of its own, with its apps, its processes, its parameters,
its permissions, its files and the history of its deployments. This guide covers all of it.

## Before you begin

- The **Admin** role on the portal. See [Users, roles and invitations](users.md).
- A project package: the zip file that `cn project package` builds, in
  `.codenotch/build.zip`. See [Deploy your project](../build/deploy.md).

## The Projects page

**Projects** lists the installed projects and refreshes itself every few seconds:

| Column | What it shows |
| --- | --- |
| **Project** | The project's display name, else its title, then its name and its uri, such as `expenses · /expenses`. The error of a failed deployment shows under it |
| **Status** | **Ready**, **Removed** or **Not deployed**, and what is in progress or failed: **Installing v1.2.0…**, **Deployment v1.2.0 failed**, **Removing…**, **Purging…** |
| **Version** | The installed version |
| **Last change** | When the status last changed |
| **Apps** | The apps the project serves |

With more than three projects, a filter box finds one by its display name, title, name or uri.

Removed projects have a list of their own, **Removed**, folded below the others: click it to
unfold it. A removed project no longer runs but keeps its data, until you purge it.

When the first installation of a project fails, the project shows **Not deployed** with the
failed deployment, and holds neither its name nor its uri: another installation can take them.
Its page shows "Nothing installed yet" and two buttons:

- **Try again** opens the install page filled in with the same source: the same repository and
  branch, or the same package of the same store. For an uploaded package, choose the file again.
- **Delete** removes it, with the parameters entered for it and the tables its installation
  created.

## Install a project

1. On **Projects**, click **Install project**. You can also drop the `.zip` file anywhere on
   the **Projects** page.
2. Choose where the package comes from:
   - **Upload**: drop the `.zip` file, or click to choose it. It must be the compiled package,
     with `manifest.json` at its root, up to 256 MB.
   - **Package store**: with several stores, pick the **Store** to read. Each project it holds
     shows as a card: its title and description, its newest version, and how many apps,
     processes and parameters it has. Pick a version and click **Install**. **Manage stores**
     opens **Configuration → Package stores**. See [Serve project packages from a package
     store](../operate/package-stores.md).
3. Check **The package**: its title, description, version, name and uri, and how many apps and
   processes it has.
4. Under **Install as**, keep or change the **Name** and the **Uri**. The name never changes
   once installed: it names the project's database schema. It takes lowercase letters, digits
   and `_`, starting with a letter. The uri is where its apps and API answer, and you can
   change it later. It takes lowercase letters, digits and `-`, starting with a letter. The
   **Display name**, optional, is what the portal shows in place of the project's title: give
   one to tell apart two installations of the same project, such as `Expenses EU`. The page says
   when another project is already shown under that name.
5. Under **Parameters**, give a value to the parameters the project declares, or bind them to
   a connector. The required ones without a default block the deployment until they are bound;
   the others can wait, and a parameter left unbound takes its default. On a development
   runtime, **Set up mock providers** fills in the connector parameters a mock can take, and
   **Install** binds them. See [Bind a project's
   parameters](connectors.md#bind-a-projects-parameters).
6. Under **Permissions**, when the project asks for any, check what it may do beyond its own
   data: installing grants them. The required ones are ticked; tick an optional one to grant
   it too. See [Permissions](#permissions).
7. Click **Install**.

The portal goes back to **Projects**, where the project shows **Installing v1.2.0…** and then
**Ready**. The runtime checks the whole package before it changes anything: when a check
fails, the status shows a failed deployment, such as **Deployment v1.2.0 failed**, and the
project page lists every problem.

The runtime installs packages, never the sources of a project. For a project kept in a Git
repository, a pipeline builds the package and installs it, or publishes it to a package store:
see [Automate with CI](../build/ci.md).

## Update a project

To install a new version, follow the same steps with the new package. When a project of the
same identity is installed, **Install as** offers an **Instance** list:

- **Update expenses (v1.0.0, /expenses)** updates that project. It keeps its name, its uri and its display name,
  and **What this update changes** lists the new and removed processes, apps, roles,
  parameters and dependencies. A new required parameter shows there too: bind it before you
  click **Install**. The parameters already bound show **already bound** and keep their value,
  unless you type a new one. A permission the new version asks for, and the project does not
  hold yet, shows under **Permissions**.
- **A new instance** installs the package a second time, under another name and uri, with its
  own data.

The data stays through an update. If the update fails, the previous version keeps serving. The
runs in progress follow the versioning rule of their process: see [Deploy new code to running
processes](../build/processes/versioning.md).

## A project's page

Click a project to open its page. The header shows its version, **uploaded** when its package
was uploaded, its status, the description of the project when its manifest has one, and the
line "Installed as `expenses`, served under `/expenses`". A
failed deployment shows its errors here, and the version that keeps serving. The project's
apps follow as cards, grouped by who may open them: click one to open the app.

The tabs:

| Tab | What it shows |
| --- | --- |
| **Overview** | The deployment, the runs of the last 24 hours (started, in error, and in progress, the waiting ones included), what the project holds (processes, tables, document stores, roles) and whether every required parameter has a value, from its binding or its default |
| **Manifest** | The deployed manifest, its description under **General**. **View Raw JSON** shows it as a file |
| **Parameters** | The parameters and their bindings: see [Bind a project's parameters](connectors.md#bind-a-projects-parameters) |
| **Permissions** | What the project may do beyond its own data, when it asks for any: see [Permissions](#permissions) |
| **Processes** | The processes, what starts each one, who may start it, and a **Run** button |
| **Agent tools** | The project's MCP endpoint and the tools its processes declare |
| **Files** | Every file of the deployed package |
| **History** | Every deployment, removal and purge: **Deployed**, **Deploy failed**, **Removed**, **Purged**, with their errors and warnings |
| **API** | The project's HTTP API, from its OpenAPI description |

### Processes

The **Processes** tab lists the processes:

| Column | What it shows |
| --- | --- |
| **Process** | Its name, which opens its page: see [The process page](monitoring.md#the-process-page) |
| **Started by** | What starts it, with its detail: **Call** (its id), **API route** (`POST /orders`), **Agent tool**, **Timer**, **Signal**, **Data change**, **Connector event**, **Subscription**, **User task** or **Install**. A process that declares no trigger is started by its id. **nothing** marks one that nothing starts |
| **Scope** and **Roles** | Who may start it, from its `auth`. Empty for a process no person starts |
| **File** | The file that declares it |

**Started by** filters the list: **Anything**, or one kind of trigger. **Calls** opens the runs
of a process in **Monitoring**.

**Run** starts a process by hand, and shows only on a process started by its id: see [Start a
process by its id](../build/processes/triggers.md#start-a-process-by-its-id). The dialog builds
a form from the input type of the process; **Raw JSON** lets you type the input instead, and
**Prefill from a recent call** copies the input of a recent run. Click **Run**: the dialog
shows how the run ended and its output. You start a process with your own rights: when your roles are not enough, the
dialog says which role it asks, such as "Failed to start: Only Manager on expenses can run this
process."

A process with no `auth` is started by no person, on a development runtime as in production.
The dialog says so: "Failed to start: This process declares no auth: only processes start it."

### Permissions

A project works on its own data. To read or manage the users of the runtime, or the roles they
hold, it asks for permissions in its manifest:

| Permission | What it lets the project do |
| --- | --- |
| **Read every user of the tenant** (`users.read`) | Read every user, internal or external |
| **Create and edit users** (`users.write`) | Create and edit users, never their roles |
| **Delete users** (`users.delete`) | Delete users |
| **Give users roles on other projects** (`roles.projects`) | Give users the roles of other projects |
| **Give users portal roles, administrator included** (`roles.portal`) | Give users portal roles, **Admin** included |

You grant them when you install the project: see [Install a project](#install-a-project). A
required one blocks the deployment until it is granted; an optional one can be left out. The
permissions stay granted through updates. What a process does with them: see [Manage users from
a process](../build/processes/users.md).

The **Permissions** tab lists what the project asks for, with when each one was granted, or
**not granted**. **Withdraw** takes a permission back at once, without a deployment: the next
call that needs it fails. **Grant** gives it back, or grants an optional one left out. Each
change is recorded in the [audit trail](audit-trail.md).

> [!WARNING]
> **Give users portal roles, administrator included** lets the project's processes make anyone
> an administrator of the runtime. Grant it only to a project you trust as you trust an
> administrator.

### Agent tools

The **Agent tools** tab shows the address of the project's MCP endpoint, a command that
connects Claude Code to it, and the tools the deployed processes declare: their effect, their
process, and who may call them. A client connects with an API token: the **Agent on the
project** preset creates the right one. See [API tokens](api-tokens.md) and [Expose tools to AI
agents](../build/project-api/agent-tools.md).

### Files

The **Files** tab shows the deployed package exactly as the runtime stores it: the quickest way
to check what really runs. **Pretty print** formats a JSON file. On a development runtime,
**Edit** changes a file in place: a saved process or activity bundle is redeployed and applies
to the next run. The manifest and the schema are read at deployment only: redeploy to change
them.

## Change a project's uri

1. On the project page, click **Change uri** next to the uri.
2. Type the new uri.
3. Click **Change uri**.

The apps and the API answer under the new uri at once. Links to the old one stop working; the
runs in progress keep the uri they started with.

**Clear cache**, at the top of the page, reloads the project's files, schema and access
policies on every node of the runtime, as a deployment does.

## Rename a project

The portal shows a project under its title, from its manifest, unless you give it a display
name.

1. On the project page, click **Rename** next to the uri.
2. Type the name to show, or empty the field to show the title again.
3. Click **Rename**.

Only what the portal shows changes: the project's name, its uri and its data stay. A
deployment keeps the display name.

## Remove or purge a project

**Remove** stops the project: its processes stop and its endpoints stop answering. Its data
stays: install the project again to get it back.

**Purge data** appears on a removed project. It deletes every trace of it: the package, the
parameters, the runs and their history, the document stores, the tables and the schema. To
confirm, type the project's name, then click **Purge everything**.

> [!WARNING]
> A purge cannot be undone: the project's tables and documents are deleted with it.

## Next steps

- [Connectors, parameters and hosted files](connectors.md): give the project its settings and
  connectors.
- [Users, roles and invitations](users.md): give the project's roles to your team.
- [Monitor process runs](monitoring.md): follow what the project's processes do.
