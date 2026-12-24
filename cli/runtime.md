# `cn runtime`

The `cn runtime` commands manage the local runtime: they install, update, start and stop it,
read its logs, and manage what it holds for all its projects: parameters and connectors, API
tokens, signals and webhooks, its configuration. This page lists every command with its main
options; `cn runtime <command> --help` lists all of them, with examples.

The commands act on the runtime the CLI installed in `~/.codenotch`, or in the folder
`CODENOTCH_PATH` names, as its administrator. What concerns one project, such as its runs, its
tasks or its parameters, is under [`cn project`](project.md). Where the CLI keeps the runtime,
and how to run a second one, is on [The `cn` command](README.md#where-the-cli-keeps-the-runtime).

## Install and update

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime update` | Installs the latest runtime release, or updates the installed runtime to it. Alias: `install` | `-f`, `--force` reinstalls the latest release; `--ignore-license`, see below |
| `cn runtime latest` | Shows the latest runtime release | `--json` |

The CLI downloads the runtime for your system from the public Codenotch releases on GitHub,
and checks it against the SHA-256 the release lists in its `SHA256SUMS.txt` before it installs
anything. A release without that file, an archive that does not match it, or an archive holding
a link or an entry that leads out of its folder is refused: the installed runtime stays as it
is, and the command exits with code 1. No option skips the check.

### Licenses pinned to a version

A license can be limited to one version of the runtime, such as `1.2.x`: it covers every patch
of that version, and no other. When the latest release is of another version,
`cn runtime update` warns:

```text
The latest release is v1.3.0, but the license of this runtime covers 1.2.x only: on v1.3.0 the runtime would run restricted until a license covering it is installed.
```

It then asks which release to install: the latest release your license covers, the latest
release anyway, or nothing. Outside a terminal, it installs the release your license covers.
`--ignore-license` installs the latest release without asking. The CLI reads the license from
the running runtime, or, when it is stopped, from the license file its `.env` names.

### Install a license

`cn runtime license set` installs a license on the running runtime, as the **License** page of
the portal does. Give the license itself, `@<file>` to read it from a file, or `-` to read it
from the standard input:

```bash
cn runtime license set @codenotch.license
```

The runtime checks the license and keeps it. A license it refuses ends the command with exit
code 1 and the reason. `cn runtime start --license @codenotch.license` starts the runtime and
installs the license at once; on a runtime that already runs, it installs the license. See
[License](../operate/license.md).

## Start, stop and monitor

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime start` | Starts the runtime in the background and waits until it is ready. Offers to install it first when it is missing | `-p <port>`: the port, which the next starts keep, `5005` at first; `-a`, `--attach` runs it in the foreground, its console in the terminal, until Ctrl+C; `-d <path>`, `--data-path <path>`: the data folder; `-l <license>`, `--license <license>`: installs a license once the runtime runs, as `cn runtime license set`, refused with `--attach` |
| `cn runtime stop` | Stops the runtime, giving its runs in progress time to save where they are. On Windows, the runtime stops at once, and its runs resume from their journal at the next start | |
| `cn runtime info` | The state of the runtime: its version, its address, and when it runs, its database, its license, its log level and its projects. Alias: `status` | `--json` |
| `cn runtime logs` | The console of the runtime | `-n <n>`, the last lines, default 100; `-a`, `--all`; `-f`, `--follow` until Ctrl+C; `--previous`, the console of the previous start |
| `cn runtime logging [level]` | Shows or changes the log level of the running runtime, until its next restart: `trace`, `debug`, `information`, `warning`, `error`, `critical`, `none` | `--json` |
| `cn runtime clear` | Erases all the data of the runtime: projects, users, tokens, and the license you installed in the portal. Keeps the runtime installed. Stops it first when it runs. Asks for a confirmation | `-y` |
| `cn runtime projects` | The projects deployed on the runtime and their state | `--history`, the past deployments of every project; `--json` |
| `cn runtime apps` | The apps of every deployed project, with their scope and their address | `--json` |
| `cn runtime monitor` | The health counters of the runtime over the last 24 hours. Same as `cn runtime monitor summary` | `--hours <n>`, `--json` |
| `cn runtime monitor inputs <project> <process>` | The inputs the last runs of a process started with, secrets masked | `-n <n>`, `--json` |
| `cn runtime monitor cluster` | The nodes of the runtime: host, version, uptime, CPU and memory | `--json` |
| `cn runtime monitor versions` | The version of the runtime and of each deployed project | `--json` |
| `cn runtime monitor wait-agents`, `tune` | The agents that wake the waiting runs, and their settings until the next restart | `--json` |
| `cn runtime monitor db-frag` | The tables of the database that may need defragmenting, on SQL Server only | `--json` |

`cn runtime clear` erases the data folder only. A runtime started with `--data-path` keeps
its data in the folder you gave, which the command does not erase.

## Parameters and connectors

`cn runtime params` holds the values, secrets and connectors the projects of the runtime can
bind their parameters to, with `cn project params set <name> --ref <entry>`. See
[Parameters](../build/integrations/parameters.md) and
[Connectors](../build/integrations/README.md).

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime params` | Lists the entries. Secret values are never shown. Same as `cn runtime params list` | `--json` |
| `cn runtime params get <name>` | Shows one entry | `--json` |
| `cn runtime params set <name> [value]` | Creates or changes an entry: a value, a secret or a connector. A value `-` is read from the standard input | `-t <type>`: `string`, `number`, `boolean`, `secret` or `connector`; `-d <text>`; `--connector <json>`, the connector's `kind`, `provider` and `settings`; `--secrets <json>`, its credentials; `--json` |
| `cn runtime params unset <name>` | Deletes an entry. Refused while a project parameter is bound to it | `--force` |
| `cn runtime params references <name>` | The project parameters bound to an entry | `--json` |
| `cn runtime params test <name>` | Checks that a connector reaches its service | `--json` |
| `cn runtime params providers [kind]` | The connector providers the runtime supports, and the settings and credentials each one takes | `--json` |
| `cn runtime params events <name>` | The address where a connector receives the events of its provider, such as a payment provider's webhooks | `--enable` prints the address to give the provider; `--disable` |
| `cn runtime params discover <name>` | Reads the schema of the database behind a connector, as CNQL, to add it to a project | `-o <file>`, `--include <patterns>`, `--exclude <patterns>`, `--infer-relations` |
| `cn runtime params dangling` | The bindings and connector fields whose entry is missing | `--json` |

## API, tokens, signals and webhooks

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime token` | Prints a token for the API of the local runtime: the CLI's own session token, valid for four hours | `--json` |
| `cn runtime token --pat` | Creates an [API token](../platform-api/api-tokens.md) that acts as the administrator, and prints its secret once | `--name <name>`; `--expires <date>`; `--scope <kind:target:actions>`, repeatable, default `*`; `--projects <list>`; `--json` |
| `cn runtime tokens` | Lists the API tokens. Same as `cn runtime tokens list` | `--user <id>`, `-n <n>`, `--json` |
| `cn runtime tokens show`, `update`, `rotate`, `revoke`, `usage` `<id>` | Shows a token; changes its name, scopes or expiry; gives it a new secret; revokes it; lists what it was used for | `update`: `--name`, `--expires`, `--no-expires`, `--scope`, `--projects`. `revoke`: `-y` |
| `cn runtime api <method-or-path> [path]` | Calls an endpoint of the runtime's API with the session token, and prints the answer. A refusal prints its status and the reason the runtime gives, and exits with code 1. See [below](#call-the-api-with-cn-runtime-api) | `-b <json>`, the body; `-H <header>`; `-i` prints the status and headers; `--raw` |
| `cn runtime signals send <ref> [payload]` | Sends a signal: the runs waiting for it continue, the processes it starts start, the webhooks listening to it are called | `--json` |
| `cn runtime signals` | The signals received, newest first. Same as `cn runtime signals list` | `--ref <prefix>`, `-n <n>`, `--json` |
| `cn runtime signals deliveries`, `retry <delivery-id>`, `subscriptions` | The webhook deliveries of the signals; a failed delivery queued again; who listens to which signal | `deliveries`: `--state <state>`, `--signal <id>` |
| `cn runtime webhooks` | Lists the webhooks the runtime calls on its signals. Same as `cn runtime webhooks list` | `--json` |
| `cn runtime webhooks add <url>`, `show`, `delete`, `logs` `<id>` | Registers a webhook, its secret shown once; shows, deletes one, or lists its deliveries | `add`: `--events <list>`, `--name <name>`. `delete`: `-y` |

A scope is written `kind:target:actions`, such as `process:*@expenses:start`,
`table:Expense@expenses:read` or `tenant:projects:read,write`. See [API
tokens](../platform-api/api-tokens.md).

### Call the API with `cn runtime api`

`cn runtime api` sends the body of `-b` as JSON. A body that is not valid JSON goes as
`text/plain`, unless you give a `Content-Type` header. When the endpoint then answers `415`,
the command says why after the status, with the message of the JSON parser. For
`-b "{name: 'x'}"`, where JSON needs double quotes:

```text
The body is not valid JSON (Expected property name or '}' in JSON at position 1 (line 1 column 2)): it went as text/plain, which this endpoint does not take.
```

From Git Bash on Windows, write the path without its leading `/`: `cn runtime api projects`.
Git Bash turns an argument that starts with `/` into a Windows path, such as
`C:/Program Files/Git/projects`, and the command refuses it:

```text
Aborted: 'C:/Program Files/Git/projects' is a Windows path, not an endpoint: Git Bash rewrites an argument starting with '/'. Leave out the leading '/' ('cn runtime api projects'), or set MSYS_NO_PATHCONV=1.
```

## Configuration of the runtime

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime cors` | The web origins allowed to call the runtime from a browser: `list` (default), `add <origin>`, `remove <origin>`, `set <origins…>`, `clear`. The runtime reads them when it starts: restart it to apply a change. Without any, the local runtime allows every origin | |
| `cn runtime files` | The files the runtime serves at a route of its own, such as `robots.txt`: `list` (default), `get <route>`, `put <route> <content>`, `delete <route>` | `put`: `--text`, `--type <content-type>` |
| `cn runtime config` | The configuration of the runtime as one JSON document: `export` (default), `sections`, `import <file>`. Secrets are never exported | `export`: `--section <key>`, `-o <file>`. `import`: `-y` |
| `cn runtime assistant` | The LLM connector the portal's assistant answers with: `show` (default), `set <connector>`, `off` | |
| `cn runtime search` | The search by meaning: `show` (default) what makes the vectors, the model and the projects whose vectors another model made; `rebuild <project>` lays a project's vectors again for the current model, made anew in the background | `--json` |

## Monetization

See [Payments and monetization](../build/monetization/README.md).

| Command | What it does | Main options |
| --- | --- | --- |
| `cn runtime credits` | The credit accounts and their balance: `list` (default), `show <id>`, `create <name>`, `grant <id> <amount>`, `transactions <id>`. An account cannot be deleted | `create`: `--project <name>`, `--user <id>`. `grant`: `--reference <text>`, `--promotional` |
| `cn runtime metering` | The usage the meters counted, per month: `list` (default), `breakdown <project> <meter> <period>` per user, `caps`, `cap <project> <meter> [cap]` | `--project`, `--meter`, `--period <yyyy-mm>`; `cap`: `--clear` |
| `cn runtime monetization` | The payment connectors and the ad tag: `summary` (default), `payments`, `ads show`, `ads set` | `payments`: `--summary`, `--status <status>`, `--from <date>`, `--to <date>` |
| `cn runtime subscriptions` | The subscriptions to the plans of the projects: `list` (default), `summary`, `show <id>`, `cancel <id>`, `grace list`, `grace set <project> <plan> [days]` | `list`: `--project`, `--plan`, `--state`; `cancel`: `--at-period-end`, `-y` |

The commands that delete or change something for good ask for a confirmation; `-y` skips it.
