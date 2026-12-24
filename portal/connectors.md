# Connectors, parameters and hosted files

A project never contains its credentials or its settings: it declares the parameters and the
connectors it needs, and you provide them on the runtime. This guide shows how to register
connectors and tenant parameters in the portal, how to bind a project's parameters to them, and
how to host public files such as `robots.txt`.

## Before you begin

- The **Admin** role on the portal.
- The credentials of the services you connect: an SMTP account, a Stripe key, an LLM API key,
  an access token for a git repository or an HTTP API.
- To know what a project declares, see [Parameters](../build/integrations/parameters.md) and
  [Connectors](../build/integrations/README.md).

## How the pieces fit

The runtime keeps a registry of **tenant entries**, shared by every project:

- **Connectors**: a connection to an external service, with its provider, settings and
  credentials. They are on the **Connectors** page.
- **Tenant parameters**: plain values and secrets, on **Configuration → Parameters**.

Each project **binds** the parameters its manifest declares: to a raw value of its own, or to a
tenant entry by reference. A connector parameter is always bound to a registered connector. You
register an entry once, and every project that needs it binds to it.

## Register a connector

1. Open **Connectors** and click **New connector**.
2. Choose the **Kind**: **Payment**, **Email**, **SMS**, **Chat**, **LLM**, **Decision
   model**, **Object storage**, **File transfer**, **Signing key**, **HTTP API**, **Git
   repository** or **Database**.
3. Choose the **Provider**, such as **SMTP** or **SendGrid** for email. The form lists what the
   provider can do under **Capabilities**.
4. Type a **Name**, such as `mailer`, and optionally a **Description**. The name cannot change
   later. For a database, it is the source name the project's queries use.
5. Fill in the provider's fields. Required ones have a red `*`; the ones most entries leave
   alone are folded under **Advanced options**.
6. Click **Create**, then **Test** on the new connector.

On any field, **Use a tenant parameter** takes the value from a tenant parameter instead: a
plain one for a setting, a secret for a credential. The connector reads it at every use, so
changing the parameter changes every connector that uses it: an SMTP password shared by three
connectors is changed once.

Some fields hold a list of named values, such as the **Default headers** of an **HTTP API**
connector, sent with every call. **Add** adds an entry: type its name, then its **Value**, or
click **Use a tenant parameter** to take it from one, such as a secret for an API key. **Enter
a value instead** goes back to a value, and **Remove** deletes the entry. Each entry needs a
name, used once.

A development runtime also offers mock providers that need no account, such as **Mock
payment**, which shows a test payment page instead of charging anyone, and **Local folder (dev
only)**, an object storage with no field to fill, which keeps its objects in the runtime's data
folder. Its download links work until they expire or the runtime restarts. **Mock Git
repository (dev only)** keeps a Git repository in the data folder, and **Mock signing key (dev
only)** makes a key of its own: see [Read and write files in a Git
repository](../build/integrations/git-repositories.md) and [Sign with a private
key](../build/integrations/signing-keys.md).

## Test and manage connectors

**Connectors** groups the entries by kind. Each shows its provider, when it was updated, and
which projects use it.

**Test** checks the connector against the real service and answers "Success" or "Failed", with
the reason and the time it took. The last result stays on the entry as **Test passed** or **Test
failed**, with its time.

**Edit** changes the provider's fields. Credentials are never shown: leave one empty to keep
it. For a database connector, **Discover schema** reads the tables of the database and gives the
schema file to add to the project: see [Query an external
database](../build/integrations/external-databases.md).

**Delete** removes a connector. When a project still uses it, the dialog lists the projects and
offers **Force delete**, which leaves them with a reference that no longer resolves until you
bind them again.

## Tenant parameters and secrets

**Configuration → Parameters** lists the plain values and secrets projects can reference. To
add one:

1. Click **New parameter**.
2. Type the **Name**, choose the **Type** (`string`, `number`, `boolean` or `secret`) and
   optionally a **Description**.
3. Type the **Value**, or the **Secret value** for a secret.
4. Click **Create**.

A secret is never shown again: the list shows `••••••`. Open a parameter to change its value
or delete it; its page lists, under **Referenced by**, the project bindings and the connector
fields that use it.

**Dangling references**, at the bottom of the list, finds the bindings and connector fields
whose parameter no longer exists: click **Check now**. **Overview** lists them under **Needs
attention** too.

## Entries from the environment

The operator can provide parameters, secrets and connectors through environment variables, such
as `CODENOTCH_SECRET_<name>`. The portal shows them with an **environment** badge, read-only: to
change one, the operator changes or removes the variable and restarts the runtime. See
[Configuration variables](../reference/configuration.md).

The runtime refuses every change to such an entry with "Tenant parameter '…' is provided by the
host's environment (…): change or remove the variable and restart the host."

## Bind a project's parameters

Open the project and its **Parameters** tab. Each parameter shows its **Type**, whether it is
**required**, **client** when its value is sent to the project's apps, and its **Binding**:
`ref → <entry>`, `••••••` for a secret, or the value. The type of a connector parameter is the
kind of connector it takes, such as **Email**. A parameter without a binding shows the default
its declaration gives, marked **(default)**, or **not bound** when it declares none. **Show**
→ **Not bound** keeps only the parameters without a value, with their count.

1. Click **Bind** on the parameter, or **Edit** to change its binding.
2. Choose **Raw value** and type it, or **Tenant parameter ref** and pick the entry. A connector
   parameter lists the connectors of its kind: when there is none, create one first.
3. For a secret, tick the box that says "This project's code can read this secret's value. Only
   bind credentials you trust this project's authors with."
4. Click **Save**.

On a development runtime, the tab shows **Set up mock providers** when the project has
connector parameters without a binding of a kind that has a mock: payment, object storage, Git
or signing key. One click binds each of them to the mock of its kind:

- Every project shares one entry per kind: `mock-payment`, `mock-object-storage`, `mock-git` and
  `mock-signing-key`. An entry of the kind that already uses the mock provider is used instead,
  whatever its name. A missing one is created. An entry of that name that uses another provider
  is never replaced: the parameters of its kind stay unbound, and the page says so.
- Parameters of other kinds, and those already bound, are left as they are. To bind a parameter
  to another entry, create the entry on the **Connectors** page and bind it as above.
- Creating an entry and binding a parameter need the **Admin** role.

**Unbind** removes a binding: the parameter takes its default again, when it declares one. A
required parameter that is not bound and has no default blocks the deployments of the project:
the tab says so in red, and so does the **Overview** tab. You can also bind the
parameters while you install a project: see [Install and manage projects](projects.md).

> [!IMPORTANT]
> A **client** parameter is sent to the project's apps: anyone who can open them can read its
> value. Never bind a secret to it.

## Host a file

Some files must answer at a fixed address of your domain: `robots.txt`, `ads.txt`, a domain
verification file. **Configuration → Files** serves them:

1. Click **Host a file**.
2. Type the **Route**, such as `/robots.txt`: letters, digits, `-`, `_`, `.`, `~` and `/`.
3. Paste the **Content** as **Text**, or choose **Upload** to send a file.
4. Optionally, set the **Content type**. By default it comes from the route.
5. Click **Save**.

The file answers at once, to anyone, without sign-in. A hosted file answers before the apps of
the projects: never use a route an app needs. A file holds 5 MB at most, and a runtime hosts 100
files at most. **Edit** changes a text file, **Replace** a binary one, and **Delete** stops
serving it.

## Next steps

- [Install and manage projects](projects.md): bind the parameters at installation.
- [Use an LLM](../build/integrations/llm.md): what a project does with an LLM connector.
- [Call an HTTP API through a connector](../build/integrations/http-apis.md), [Read and write
  files in a Git repository](../build/integrations/git-repositories.md) and [Ask a decision
  model](../build/integrations/decision-models.md): what a project does with the **HTTP API**,
  **Git repository** and **Decision model** connectors.
- [Run a program of the runtime's machine through a connector](../build/integrations/commands.md):
  what a **Command** connector lets a project run, and what its settings expose the machine to.
- [The assistant](assistant.md): use an LLM connector for the portal's assistant.
