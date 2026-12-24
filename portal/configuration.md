# System and configuration

Two pages of the portal concern the runtime itself. **System** shows how it runs: its version,
its database, its storage and each of its nodes. **Configuration** holds its settings: tenant
parameters, hosted files, package stores, a backup of its configuration, its license, its
assistant, the search by meaning and the retention of data. This guide covers both, and the
license in detail.

## Before you begin

- The **Admin** role on the portal.

## The System page

**System** refreshes itself while you look at it. From top to bottom:

- **Tenant**: the name of the runtime's tenant. **Environment**: `development` or `production`,
  and the deployment profile, such as `Standalone`. **Instances**: how many nodes are active,
  out of how many configured. **License**: its state and its end date, with **Manage
  license →**.
- The telemetry: "The recent logs and metrics are kept in the portal, until the host
  restarts.", with **Open Telemetry**; "Telemetry configured: logs, metrics and traces are
  collected.", with **Open Telemetry UI ↗**; or "Telemetry goes to the console only." with a
  link to [Logs, metrics and traces](../operate/telemetry.md).
- **Version**, **Database** (its name, provider and server) and **Storage**: where each kind of
  data lives, such as the database, files on this node or an object storage.
- **Running instances**: one card per node of the runtime, with its status, memory, CPU,
  uptime, process id, version, start time and system. **Memory split** estimates how the memory
  divides between the runtime itself (**Host**), the processes (**Scripts**), the Node.js
  processes that run activities (**NodeJs**) and the **Caches**. On a development runtime, it
  also warns about what looks out of place.

See [Memory and activity workers](../operate/memory.md) for what to do when memory runs short.

## The Configuration page

**Configuration** has eight tabs:

| Tab | What it holds | Guide |
| --- | --- | --- |
| **Parameters** | The tenant parameters and secrets projects reference | [Tenant parameters and secrets](connectors.md#tenant-parameters-and-secrets) |
| **Files** | The files the runtime serves at fixed routes | [Host a file](connectors.md#host-a-file) |
| **Package stores** | Where the runtime finds the project packages it installs, in search order | [Serve project packages from a package store](../operate/package-stores.md#add-a-store-in-the-portal) |
| **Backup & restore** | The configuration as one document | Below |
| **License** | The runtime's license | Below |
| **Assistant** | The LLM connector of the portal's assistant | [The assistant](assistant.md) |
| **Search** | The embedding model of the search by meaning | Below |
| **Retention** | Whether the expired records of the projects are deleted | Below |

## Back up and restore the configuration

**Backup & restore** saves the runtime's configuration as one JSON file, and applies such a file
to a runtime. Use it to copy a configuration to another runtime, or to keep a copy of your
settings.

To save it, click **Download**: the file is named after the tenant, such as
`codenotch-configuration-acme.json`. The page lists what the document holds:

- restored as well as saved: **Parameters and connectors**, **Hosted files**, **Package
  stores**, **Ad tag**, **Assistant**, **Search**;
- saved only, marked **(export only)**: **Installed projects**, **Webhooks**, **License**,
  **Retention**.

To apply it, click **Restore…** and choose the file. The page says how many changes it applied
and which it skipped. The document never holds a secret value: it lists the **credentials to
provide**, the secrets and connector credentials to type again on the target runtime.

> [!IMPORTANT]
> **Backup & restore** is not a backup of your data. The document holds no secret values, no
> users or roles, no API tokens, and none of the projects' data.

## The Search tab

A text column declared searchable by meaning is searched with vectors that an AI embedding model
makes from its text: see [Search text by words and by
meaning](../build/data/text-search.md#search-by-meaning). **Search** names that model, for every
project of the runtime. Until one is named, a project with such a column cannot be deployed, and
its searches by meaning are refused.

1. Open **Configuration → Search**.
2. Under **Vectors made by**, choose what makes the vectors:
   - **An OpenAI-compatible server**: a server that speaks OpenAI's embeddings API, such as
     Ollama or vLLM. Type its **Base URL**, such as `http://localhost:11434/v1`, and its **API
     key (optional)**.
   - **An LLM connector**: an OpenAI, OpenAI-compatible or Gemini connector, which gives its
     address and key. Choose the **Connector**. See [Register a
     connector](connectors.md#register-a-connector).
3. Type the **Embedding model**, such as `nomic-embed-text` or `text-embedding-3-small`.
4. Click **Save**.

On PostgreSQL, a vector holds at most 2,000 numbers, and `gemini-embedding-001` makes vectors of
3,072. With this model, set **Embedding dimensions** to `768` on the Gemini connector first.

Saving makes one vector, to check the setting. The tab then shows the model and how many numbers
each of its vectors holds. A stored API key is never shown again: leave the field empty to keep
it, as long as the base URL stays the same. **Off** names no model.

The vectors are made after each write, in the background. They and the searches count on the
`llm.tokens.input` meter of the project: see [Monetization](monetization.md#metering).

A project keeps the model that made its vectors. When you name another model, **Rebuild
needed** lists the projects whose vectors another model made, with that model: their searches by
meaning are refused until the setting names their model again, or until you rebuild them.
**Rebuild** lays the vectors of each listed project again for the model the setting names, then
makes them in the background: a search finds a row once its vector is made. Save a changed
setting before you rebuild. `cn runtime search rebuild <project>` does the same from a terminal.

## The Retention tab

A project can declare how long the records of its tables and document stores live. Once a day,
the runtime deletes the records that expired. **Retention** is the one switch of the whole
runtime: you do not set the periods, the projects do.

**Enabled**, on by default, lets the daily sweep run. Clear it and click **Save** to keep every
record, the expired ones included. Switched on again, the next sweep deletes everything that
expired in the meantime. Each change is recorded in the [audit trail](audit-trail.md), and a
configuration restore never changes it.

On a production runtime, while the switch is off, the tab and **Needs attention** on
**Overview** say "Retention is off: expired records are kept."

## The License tab

Every runtime needs a license, the local runtime too. The **License** tab shows it:

- A strip with its state and what it means, such as **Valid**.
- **Current license**: the **Licensee**, the **Kind** (`developer` or `production`), the
  **Runtime version** it covers when it is pinned to one, such as `1.2.x`, its **Expires** date
  and **Grace period**, its **Verification**, and its **Source**.
- **Installation**: the **Installation id** of the runtime. Quote it when you ask for a license
  bound to this runtime.
- **Sources**: where the runtime looks for a license: **Environment (CODENOTCH_LICENSE)**, **File
  (CODENOTCH_LICENSE_FILE)** and **Installed from the portal**, each **active**, **valid**,
  **rejected** or **empty**. The valid license that expires last wins.

### Install a license

1. Open **Configuration → License**. On a runtime without a license, **Manage license** in the
   strip at the top of every page leads there.
2. Paste the license into the box, or click **Pick file…** and choose the license file.
3. Click **Install license**, or **Replace license** when one is installed from the portal.

The portal reloads, and the runtime serves everything at once. **Re-check now** reads the
sources again; **Remove installed license** removes the one installed from the portal. The
operator can also provide the license through the environment: see [License](../operate/license.md).
On a local runtime, `cn runtime license set` installs it from the terminal.

### License states

| State | What it means |
| --- | --- |
| **Valid** | The runtime runs normally |
| **Expiring soon** | It expires within 30 days. A strip on every page says so |
| **Expired, in grace period** | It has expired, and the runtime runs normally until the grace period ends |
| **Expired**, **Invalid** | The runtime is restricted |
| **No license** | The runtime is restricted |

A developer license runs a development runtime only: the development sign-in on a single node.
A license pinned to a version, such as `1.2.x`, covers every patch of that version and no other.

### Restricted mode

A runtime without an operational license is **restricted**. It answers sign-in, the **License**
tab, the health probes and the documentation; every other request answers `503`, with the
error `license.required`, `license.invalid` or `license.expired`, deployments included. See
[License](../operate/license.md). Administrators see, above every page: "This host
has no operational license: only sign-in and the License page answer." Install a license to
lift it.

## Next steps

- [License](../operate/license.md): the kinds of license, and how operators provide them.
- [Connectors, parameters and hosted files](connectors.md): the **Parameters** and **Files**
  tabs.
- [The assistant](assistant.md): the **Assistant** tab.
- [Data explorer and files](data.md): export and import the records of a project.
