# Run a development runtime

A development runtime is a Codenotch runtime made for one developer: it stores its data in
SQLite, signs you in with one click, and needs nothing else to run. This page runs one from
the release executable or from the container image, and explains what development mode gives
you and what it does not.

The local runtime that `cn runtime install` installs is a development runtime too, managed by
the CLI. If you build projects with `cn`, use that one: see [Install the
tools](../get-started/install.md#install-the-local-runtime). Run a development runtime
yourself when you want another version beside it, a runtime in a container, or a runtime the
CLI does not manage.

## Before you begin

- To run the executable: a supported system (Linux on x64, macOS on Apple silicon, Windows on
  x64) and **Node.js 22.13 or later** on the `PATH`. The runtime runs your
  [activities](../build/processes/activities.md) with it. With an older Node.js, activities
  run without their sandbox and the runtime warns at startup; without Node.js, they fail.
  For a project that uses the `git` connector, `git` must be on the `PATH` too.
- To run the container: Docker. The image includes Node.js and `git`.
- A license. A developer license is free and runs any development runtime. See
  [License](license.md).

## Run the executable

1. Download the archive for your system from the [Codenotch
   releases](https://github.com/CodenotchSA/codenotch/releases), such as
   `codenotch-1.2.2-linux-x64.tar.gz`, and extract it in a folder of its own.
2. Start the runtime from that folder:

   ```bash
   ./codenotch
   ```

   On Windows, run `codenotch.exe`.

The runtime prints its progress, then `Codenotch is ready and listening on
http://localhost:5002`, and opens the portal in your browser, at
`http://127.0.0.1:5002/portal`. Stop it with Ctrl+C.

The runtime keeps its data in a `data` folder next to the executable: the SQLite database,
the installed packages and the stored files. `--data <folder>`, or `DATA_PATH`, puts that
`data` folder in another folder.

### Configure it

The runtime reads its configuration from environment variables. To keep them in a file, write
a `.env` file next to the executable, one `KEY=value` per line:

```dotenv
# .env
CODENOTCH_PORT=5010
TELEMETRY_LOG_LEVEL=debug
```

A variable set in your shell wins over the file, so `CODENOTCH_PORT=5020 ./codenotch` runs on
port 5020 whatever `.env` says. `--config <file>` reads another file instead of `.env`. Every
variable is listed in [Configuration variables](../reference/configuration.md).

## Run the container

```bash
docker run --name codenotch -p 5002:5002 -v codenotch-data:/data \
  ghcr.io/codenotchsa/codenotch:<version>
```

`<version>` is the version of Codenotch you want, such as `1.2.2`. Open
`http://127.0.0.1:5002/portal`. The container does not open a browser, and it prints a
warning at startup, because a container usually runs in production:

```text
WARNING: running in a container with CODENOTCH_ENV=development. Dev conveniences are active (dev login, permissive CORS, generated keys). Set CODENOTCH_ENV=production for real deployments.
```

The volume `codenotch-data` keeps the data when you remove the container. Give the
container its configuration with `-e KEY=value`, or with `--env-file <file>`.

## Install your license

Until it has a license, the runtime is restricted: you can sign in and open the portal's
License page, and every other request answers `503 license.required`.

1. Open `http://127.0.0.1:5002/portal` and sign in as **admin@example.com**.
2. Open **Configuration → License**.
3. Paste the license, or click **Pick file…** and choose the license file, then click
   **Install license**.

The runtime serves everything at once. To give the license without the portal, see [Install a
license](license.md#install-a-license).

## What development mode gives you

A runtime is in development mode unless `CODENOTCH_ENV` is `production`. In that mode:

| | What happens |
| --- | --- |
| **Sign-in** | The development login: no password. The sign-in page offers **admin@example.com**, an internal user with the portal's Admin role, and **user@example.com**, an external user. Type any other email to sign in as that user; the runtime creates an external user when no user has it. Sign-ins have no rate limit, unless `RATE_LIMIT_AUTH_PER_MINUTE` sets one |
| **Project roles** | The first time a project is installed, **admin@example.com** gets its `Admin` role, and none of its other roles. So a process that asks for the `Admin` role accepts it at once |
| **Links** | Without `CODENOTCH_PUBLIC_URL`, the addresses the runtime builds start with `http://127.0.0.1:<port>`: `ctx.project.baseUrl`, the links of user tasks, the portal it opens. Open the runtime at `127.0.0.1` too: a browser keeps the sign-in of `localhost` apart, and a link would ask you to sign in again |
| **Database** | SQLite, in the `data` folder, named after the tenant: `dev` unless `CODENOTCH_TENANT` says otherwise |
| **Files** | The `data` folder |
| **Encryption key** | Generated at the first start and kept in the `data` folder |
| **Sessions** | Last four hours: then you sign in again. Signed with a key generated at the first start and kept in the `data` folder, so sessions and the instance tokens of runs outlive a restart |
| **Cross-origin calls** | Allowed from every site, with a warning at startup, until you list origins in `CODENOTCH_ALLOWED_ORIGINS` |
| **PDFs** | Printed by Chrome, Edge or Chromium installed on the machine, or by Gotenberg when `GOTENBERG_URL` is set. The container has no browser: set `GOTENBERG_URL` to render PDFs there |
| **Test providers** | A test payment provider, for trying payments without a real service, and a **Local folder (dev only)** object storage, which keeps its objects in the `data` folder |
| **Project data** | A portal Admin reads every record of every table and document store, whatever the access policies grant their roles: in the Data explorer, which still marks what those roles read, with `cn project data` and `cn project query`, and through the MCP endpoint with an API token of theirs. Apps, the portal's assistant and the other API tokens get what the policies grant, as in production. See [Data](../portal/data.md) |
| **Dev tools** | A portal page that resets the runtime, below |

A development runtime signs people in with the development login only. With `AUTH_PROVIDER`
set to a real identity provider it refuses to start:

```text
Refusing to start: AUTH_PROVIDER is 'oidc' on a development host (CODENOTCH_ENV=development). A development host signs users in with the dev login only: set AUTH_PROVIDER=dev, or run a real identity provider in production (CODENOTCH_ENV=production, with its startup checks).
```

> [!WARNING]
> The development login is not authentication: anyone who reaches the runtime signs in as an
> administrator. Never make a development runtime reachable from a network you do not trust,
> and never put real data in it.

## Load on a development runtime

A development runtime keeps everything in one SQLite file, and SQLite writes one thing at a
time. The runtime's writers take turns: a write waits for its turn, and only a write that
waits more than 30 seconds fails, with `database is locked`, which a step of a run retries.
Under load, writes queue long before the processor is busy. When they wait too long, the
runtime refuses a share of the new runs: see [When the runtime is
overloaded](security.md#when-the-runtime-is-overloaded).

What writes:

- every step of a durable run, which records it in its journal;
- every signal, kept in the signal log with one delivery for each run and trigger it reaches;
- every change of a table or a document store with `signals: true`, which also records the
  signals it announces. A write that changes no such table records nothing more;
- your own writes.

Build and test on a development runtime; measure performance on a runtime with PostgreSQL or
SQL Server. For an HTTP route that many callers hit, prefer an [ephemeral
process](../build/processes/ephemeral-processes.md): it writes nothing but your own data.

The runtime does not wait for the disk at each write to SQLite. A power cut or a crash of the
machine can lose the last writes, the last steps of a durable run among them, and never
damages the file. A runtime that stops or crashes on its own loses nothing.

## Deploy projects at startup

`CODENOTCH_PROJECTS` installs compiled projects each time the runtime starts, which suits a
demo or a test machine. Each entry is `<name>=local:<folder>`, separated by `;`:

```dotenv
# .env
CODENOTCH_PROJECTS=expenses=local:./projects/expenses
```

`<name>` is the name the project is installed under. `<folder>` is a compiled project: the
folder `cn project compile -o <folder>` writes, or a package you unzipped. A relative folder
starts from the executable's folder; in a container, mount the folder and give its path
inside the container.

## Reset the runtime: Dev tools

On a development runtime, a portal Admin finds **Dev tools** in the portal.
Each reset asks for confirmation and cannot be undone:

| Reset | Deletes | Keeps |
| --- | --- | --- |
| **Purge all projects** | Every project, with its package, tables, document stores, runs and their journals, parameter bindings and project secrets | User tasks, stored files (rendered PDFs and uploads), signals, credits, meters, payments and subscriptions; users; the configuration |
| **Reset users** | Every user but `admin@example.com` and `user@example.com`, and every role, invitation and API token | The two development users, signed in as before |
| **Reset all** | Both of the above, then runs, waits, signals, webhook deliveries, stored files, user tasks, push subscriptions, credits, meters, payments and subscriptions | The configuration (parameters, secrets, connectors, webhooks, hosted files, the license), and the audit trail, which records the reset |

The projects of `CODENOTCH_PROJECTS` are installed again at the next start. A production
runtime has no Dev tools.

## Next steps

- [License](license.md): the developer license and how to install it.
- [Configuration variables](../reference/configuration.md): everything you can set.
- [Run in production with Docker Compose](docker-compose.md): a runtime for your team.
