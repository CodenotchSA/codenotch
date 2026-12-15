# Logs, metrics and traces

The runtime reports what it does as logs, metrics and traces. By default it writes its logs to
its console; pointed at an OpenTelemetry collector or service, it sends all three there. This
page configures where telemetry goes, the monitoring stack of the Compose stack, the log
level, and how much of your data reaches the logs.

## Before you begin

- A running runtime: see [Operate](README.md).
- To keep and search telemetry: the monitoring stack of the [Compose
  stack](docker-compose.md#monitoring), or any service that receives OTLP over HTTP.

## Choose where telemetry goes

`TELEMETRY_HANDLER` decides:

| `TELEMETRY_HANDLER` | What the runtime does |
| --- | --- |
| `console` (default) | Writes its logs to its console. Metrics and traces stay inside |
| `otlp` | Sends logs, metrics and traces to `OTLP_ENDPOINT`, with the OpenTelemetry protocol (OTLP) |
| `none` | Sends no telemetry |

Any other value stops the startup: `Unknown TELEMETRY_HANDLER 'otel'. Expected one of:
console, otlp, none.`

With `otlp`, every log line, metric and trace carries the service name `codenotch`, the
runtime's version, the `tenant` and the `node`, the name of the machine or pod, so that you
can tell runtimes and replicas apart.

## Send telemetry to an OTLP service

Any service that receives OTLP works: an OpenTelemetry collector of your own, Grafana Cloud,
Datadog, New Relic, Honeycomb, Seq. Set:

```dotenv
TELEMETRY_HANDLER=otlp
OTLP_ENDPOINT=https://otlp.example.com
OTLP_HEADERS=Authorization=Bearer <token>
TELEMETRY_UI_URL=https://grafana.example.com
```

- `OTLP_ENDPOINT` is the base address of the service. The runtime sends over HTTP with
  protobuf, the only protocol it uses, and adds `/v1/logs`, `/v1/metrics` and `/v1/traces` to
  that address: never include one of these paths yourself.
- `OTLP_HEADERS` holds the headers the service asks for, as `name=value` pairs separated by
  commas. `<token>` is the access token your service gives you.
- `TELEMETRY_UI_URL` is the address of your dashboards. The portal's **System** page links to
  it with **Open Telemetry UI**. Without it, the page says that telemetry goes to the console
  only.

The runtime sends its metrics every 5 minutes. `TELEMETRY_EXPORT_INTERVAL_MILLISECONDS`
changes that, for example `60000` for one minute, which suits a dashboard better.

## Use the monitoring stack

The Compose stack's `monitoring` profile runs an OpenTelemetry collector, Loki for the logs,
Prometheus for the metrics (kept 7 days), Tempo for the traces and Grafana to see them. The
stack connects the runtime to it: see [Monitoring](docker-compose.md#monitoring).

Grafana answers at `http://127.0.0.1:3002`, on the server only. Sign in as `admin` with
`GRAFANA_ADMIN_PASSWORD`. Its home page is the **Codenotch Overview** dashboard: CPU, memory,
open HTTP connections, errors in the logs, and the most recent errors and warnings.

You can run the same monitoring stack next to a runtime you start yourself, from the
`telemetry_stack` folder of the Compose stack. Put a Grafana password in
`telemetry_stack/.env`, start it, then point the runtime at it:

```bash
echo "GRAFANA_ADMIN_PASSWORD=<grafana-password>" > telemetry_stack/.env
docker compose -f telemetry_stack/compose.telemetry.yml --profile monitoring up -d
```

```dotenv
TELEMETRY_HANDLER=otlp
OTLP_ENDPOINT=http://localhost:4318
TELEMETRY_UI_URL=http://127.0.0.1:3002
TELEMETRY_EXPORT_INTERVAL_MILLISECONDS=60000
```

`<grafana-password>` is the password of Grafana's `admin` account. Restart the runtime to
apply its new configuration.

To use the dashboard in a Grafana of your own, import
`telemetry_stack/dashboards/codenotch-overview.json`: in Grafana, open **Dashboards → New →
Import**, upload the file, then choose your Prometheus and Loki data sources at the top of the
dashboard.

## What the runtime reports

| Signal | Content |
| --- | --- |
| Logs | Everything the runtime writes to its console: startup, deployments, runs that fail, security refusals, warnings |
| Metrics | The process's CPU and memory, its thread pool, its exceptions, the open HTTP connections, counters of the process engine, and the new runs refused under overload |
| Traces | Deployments, schema migrations and some data operations |

The process runs themselves are not in the telemetry: follow them in the portal's
**Monitoring** page, step by step. See [Monitor process runs](../portal/monitoring.md).

The meter `Codenotch.Admission` says whether the runtime refuses new runs because it is
overloaded (see [When the runtime is
overloaded](security.md#when-the-runtime-is-overloaded)):

| Metric | What it measures |
| --- | --- |
| `codenotch.admission.refused` | The new runs refused, by `surface`: `api`, a project's API route; `mcp`, a project's tool; `platform`, a start through the platform API |
| `codenotch.admission.refused_share` | The share of the new runs refused now, from 0 to 1 |
| `codenotch.admission.thread_pool_wait` | How long work waits for a thread, in milliseconds |
| `codenotch.admission.database_wait` | How long work waits for the runtime's database, in milliseconds |
| `codenotch.admission.memory_load` | The memory in use, from 0 to 1 |

## Change the log level

`TELEMETRY_LOG_LEVEL` sets the log level at startup: `trace`, `debug`, `information` (the
default), `warning`, `error`, `critical` or `none`. To change it while the runtime runs, for
example to debug a problem, ask the platform API as an administrator:

```bash
curl -X POST "https://<your-runtime>/tenant/logging?level=debug" \
  -H "Authorization: Bearer <api-token>"
```

`<your-runtime>` is the runtime's address and `<api-token>` an [API
token](../platform-api/api-tokens.md) with the scope `tenant:admin:write`. The new level
applies to the replica that answers the request, until it restarts; `GET /tenant/logging`
reads it. For a lasting change, set `TELEMETRY_LOG_LEVEL` and restart.

## Keep your data out of the logs

The runtime's logs can carry the payloads it handles: API response bodies, records it reads,
sample rows of queries, the inputs and outputs of runs. `TELEMETRY_PAYLOADS` says how much of
them reaches the logs:

| `TELEMETRY_PAYLOADS` | Payloads in the logs | Default |
| --- | --- | --- |
| `off` | None | In production |
| `redacted` | Up to 20 KB each, with every field named like a secret, and the value of every secret parameter, masked | In development |
| `full` | As they are. Refused in production | Never |

What a process writes to its own log is not concerned: never log personal data or secrets
from your processes.

## Health probes

Two endpoints tell an orchestrator or a monitoring tool how the runtime is:

| Endpoint | Answers healthy when |
| --- | --- |
| `GET /health/live` | The runtime's process runs |
| `GET /health/ready` | The runtime has finished starting, reaches its database and its cluster, and is not stopping |

## Next steps

- [Memory and activity workers](memory.md): read the memory the **System** page shows.
- [Secure a deployment](security.md#the-audit-trail): the audit trail, which can also go to
  the logs.
- [Configuration variables](../reference/configuration.md#telemetry): every telemetry
  variable.
