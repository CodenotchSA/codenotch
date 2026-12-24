# Start, stop and update

A Codenotch runtime stops without losing work, and updates to a new version by replacing its
executable or its image. This page explains how a runtime stops, how to update it, what
happens to installed projects and to runs in progress, how the runtime tells you about new
versions, what it deletes on its own, and what to back up.

## Before you begin

- A runtime you operate: see [Run in production with Docker Compose](docker-compose.md), [Run
  on Kubernetes](kubernetes.md) or [Run a development runtime](development-runtime.md).
- For the local runtime that `cn` installs, `cn runtime update` does everything on this page:
  see [Install the tools](../get-started/install.md#keep-your-tools-up-to-date).

## Start and stop

| The runtime runs as | Start | Stop |
| --- | --- | --- |
| The executable | `./codenotch` | Ctrl+C, or a stop signal |
| The Compose stack | `docker compose up -d` | `docker compose stop` |
| A Helm release | `helm install` | Scale it to zero, or let Kubernetes replace its pods |

A runtime is ready when `GET /health/ready` answers healthy. On a stop signal, it stops in
three stages:

1. It answers `/health/ready` unhealthy at once, so that a load balancer stops sending it
   requests.
2. It waits `SHUTDOWN_PREDRAIN_SECONDS`, 5 by default, while requests already sent finish.
3. It stops its work: each run in progress saves where it is. `SHUTDOWN_TIMEOUT_SECONDS`, 90 by
   default, bounds this stage.

Give the runtime that long before you kill it. The Compose stack waits up to 120 seconds; the
Helm chart sets `terminationGracePeriodSeconds` to 120.

A runtime that is killed, or whose machine fails, loses no recorded work: each run resumes
from its journal, the record of the steps it already took. A run that waits, for a timer, a
signal or a person, goes on when what it waits for comes. A run the stop caught in the middle
of a step is taken back:

- on a runtime alone, within about 30 seconds of its next start;
- on a cluster, where another replica may still be at work on it, 15 to 20 minutes after the
  stop.

`PUT /instances/<id>/resume` takes one back at once: see [Stop or resume a
run](../platform-api/following-runs.md#stop-or-resume-a-run). A run of an [ephemeral
process](../build/processes/ephemeral-processes.md) has no journal and does not survive. On a
development runtime, a crash of the machine can lose the last steps written to SQLite: see
[Load on a development runtime](development-runtime.md#load-on-a-development-runtime).

## Update the runtime

Before you update:

1. **Read the release notes** of every version between yours and the new one, above all their
   upgrade notes: they say what to do before you install it, such as letting the durable runs
   in progress finish. See [Release notes](../appendix/release-notes.md).
2. **Check your license.** A license pinned to a version does not cover the next minor or
   major version. See [Update to another version](license.md#update-to-another-version).
3. **Back up** the database and the file storage: see [below](#back-up-a-runtime).

Then replace the runtime:

- **The Compose stack.** Set `CODENOTCH_IMAGE_TAG` in `.env` to the new version, then:

  ```bash
  docker compose pull app
  docker compose up -d
  ```

  Docker replaces the `app` container: the runtime is unavailable while the new one starts.
- **A Helm release.** Set `image.tag` in your values to the new version, then:

  ```bash
  helm upgrade codenotch ./codenotch --namespace codenotch -f values.yaml
  ```

  Kubernetes replaces the replicas one at a time, starting each new one before it stops an old
  one. For a while, old and new replicas run together on the same database: a new version of
  the runtime only adds to its own tables.
- **The executable.** Stop the runtime, extract the new archive over the old files, keeping the
  `data` folder and `.env`, and start it.

At its first start, the new version updates the runtime's own tables, then serves. Installed
projects stay installed, with their data. To deploy a project to the new version from `cn`,
its developers update its `@codenotch/process` package to the same version: see [Deploy your
project](../build/deploy.md).

## Runs in progress

A run waiting for a timer, a signal or a person continues after an update: the new runtime
replays its journal, as after any restart, and goes on from there. When a new version records
some steps differently, a run whose journal holds such a step halts at its first replay, with
`engine.diverged`: its upgrade notes say so, and ask you to let those runs finish first. See
[When a replay takes another path](../build/processes/durable-execution.md#when-a-replay-takes-another-path).

Deploying a new version of a project is a different matter: each process decides whether its
runs in progress keep their code or move to the new one. See [Deploy new code to running
processes](../build/processes/versioning.md).

## Schema changes when a project is deployed

When a new version of a project is installed, the runtime compares the database with the
project's tables and applies the difference as one change, before the new version serves.
Several replicas never apply it twice. New tables, columns and indexes apply on their own. A
change that removes data, such as a dropped column, is refused unless the project's schema
history records it and the deployment allows it: production runtimes refuse it by default. A
stricter retention, which deletes records sooner, needs the deployment's permission too. A
table changed by hand since the last deployment refuses the deployment with `CNQL050`, which
names each change and how to undo it. A refused or failed change fails the deployment, and
the previous version keeps serving. See [Change a table safely](../build/data/schema-changes.md).

## Know when a new version is out

- **The portal's Overview page** shows the published releases of Codenotch with their notes,
  and says when a version newer than yours is available. It reads them from a public release feed
  on the internet; on a network without internet access, it says `The release feed could not
  be reached from this network.` and everything else works.
- **The daily update check.** Once a day, the runtime reads the same feed and, when a newer
  stable release exists, logs a warning: `A newer Codenotch release is available: v1.3.0
  (this instance runs v1.2.4). The release notes are on the portal's Overview page.` The check
  sends nothing about your runtime. `CODENOTCH_UPDATE_CHECK=off` turns it off.

## What the runtime deletes on its own

The runtime deletes what it no longer needs, most of it in a daily cleanup, which runs even
when the runtime restarts more often than once a day.

| What | Deleted |
| --- | --- |
| Runs that ended, with their journals: their input and the result of every step | `HISTORY_TTL_DAYS` after their end, 30 days by default |
| The signal log, the webhook deliveries and the API token usage log | After `HISTORY_TTL_DAYS` |
| What undoes the table writes of a run | After `JOURNAL_TTL_DAYS`, 7 days by default: an older write is never undone |
| The audit trail | After `AUDIT_TTL_DAYS`, 365 days by default |
| A project's deployment log | Beyond its last 50 entries |
| A file uploaded to a run that did not keep it | When its run ends, or at once when the request starts no run. The daily cleanup deletes one left behind a day later |
| A file a run deleted with `ctx.files.delete` | At once for any other run; its bytes when that run ends |
| The clones the `git` connector makes | 30 days after their last use |
| The records of a table or a document store whose project declares a retention | Once they expire, while retention is on |

The variables are in [Configuration variables](../reference/configuration.md#data-retention).

### Retention of project records

A project declares how long the records of its tables and document stores live: you do not
set the periods. One switch, on by default, decides whether the daily sweep deletes the
expired records on the whole runtime. Set it in the portal under **Configuration →
Retention**, or with the platform API:

```bash
curl -X PUT "https://<your-runtime>/tenant/retention" \
  -H "Authorization: Bearer <api-token>" \
  -H "Content-Type: application/json" \
  -d '{"enabled":false}'
```

`<your-runtime>` is the runtime's address and `<api-token>` an [API
token](../platform-api/api-tokens.md) of an administrator, with the scope `tenant:admin:write`.
`GET /tenant/retention` reads the switch. Off, every record is kept, the expired ones too;
switched on again, the next sweep deletes everything that expired in the meantime. Each change
is recorded in the audit trail as `system.retention.set`, and each sweep leaves a
`retention.sweep` event per project. A production runtime lists the switch under **Needs
attention** on the portal's Overview page while it is off.

## Back up a runtime

Codenotch has no backup feature: back up the runtime's data with your own tools. A runtime's
state is in these places:

| What | Holds | In the Compose stack |
| --- | --- | --- |
| The database | Tables and documents, run journals, users, roles, settings, and the stored secrets, encrypted | The `postgres_data` volume. Dump it with `pg_dump` |
| The file storage | Installed packages, large documents, rendered PDFs | The `seaweedfs_data` volume. Copy the bucket with an S3 client, on `127.0.0.1:9000`, or snapshot the volume |
| `MASTER_KEY` | The key without which the stored secrets cannot be read | `.env` |
| The data folder | Local files of the runtime | The `app_data` volume |
| Caddy's data | TLS certificates, and the certificate authority your clients trust with `CADDY_TLS_ISSUER=internal` | The `caddy_data` volume |

Back up the database and the file storage together, and keep `MASTER_KEY` in your secret
store, apart from them. Protect the backups as you protect the database: they hold your
projects' data. Test a restore before you rely on it.

The portal's **Configuration → Backup & restore** page exports the runtime's configuration as
a document. It is not a backup: it holds no data, no users and no secrets.

## Next steps

- [Release notes](../appendix/release-notes.md): what changed in each version.
- [License](license.md): licenses pinned to a version.
- [Logs, metrics and traces](telemetry.md): watch the runtime after an update.
