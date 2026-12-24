# Configuration variables

Every environment variable the Codenotch runtime reads, grouped by topic, with its default and
what it does. The guides of [Operate](../operate/README.md) explain how to use them together.

## Where the values come from

The runtime reads its environment, then a configuration file for what the environment does not
set: `.env` next to the executable, or the file given with `--config <path>`. A variable set
in the environment always wins over the file. At startup, the runtime prints how many
variables the file set and which ones the environment kept.

The file holds one `KEY=value` per line. A line that starts with `#` is a comment. A value is
taken as written: no quotes are removed and nothing is expanded. A line with an empty value is
ignored.

General rules:

- A variable that takes a list of values refuses any other value: the runtime does not start,
  and its message names the variable and the values it accepts.
- A number that does not read, or that is out of range, is ignored: the default applies,
  unless the table says otherwise.
- `true` and `false` are the values of the variables that take a boolean.
- In the Compose stack, `.env` reaches the runtime only for the variables `compose.yml` names;
  put the others in `tenant.env`. See [Run in production with Docker
  Compose](../operate/docker-compose.md#set-other-runtime-variables).

### Credentials from files

The variables marked **file** in the tables below hold a credential, and can also come from a
file. For each of them the runtime looks, in this order, at:

1. `<NAME>_FILE`, the path of a file whose content is the value. A path that does not exist
   stops the startup.
2. The variable itself.
3. A file named after the variable, as written or in lower case, in the folder `SECRETS_DIR`
   names, then in `/run/secrets` and `/var/run/secrets`.

## Runtime

| Variable | Default | What it does |
| --- | --- | --- |
| `CODENOTCH_ENV` | `development` | `development` or `production`. Production applies the production checks: see [Secure a deployment](../operate/security.md#the-production-checks) |
| `DEPLOYMENT_PROFILE` | Detected | `standalone`, one runtime alone, or `kubernetes`, replicas that form a cluster through the Kubernetes API. Unset, a runtime in a Kubernetes pod takes `kubernetes`, any other `standalone`. `kubernetes` always applies the production checks |
| `CODENOTCH_TENANT` | `dev` | The name of the tenant the runtime serves. It names the database: never change it once the runtime has started |
| `CODENOTCH_PORT` | `5002` | The port the runtime listens on, for plain HTTP |
| `CODENOTCH_HOSTNAME` | `localhost` | The address the runtime listens on. The container image sets `0.0.0.0` |
| `CODENOTCH_PUBLIC_URL` | `http://127.0.0.1:<port>` | The public origin of the runtime, such as `https://codenotch.example.com`. It sets the security of session cookies, the addresses the identity provider sends people back to, and the start of the absolute links processes build, such as `ctx.project.baseUrl`. Required in production, where it must be `https://`. A value that is not an absolute `http` or `https` address stops the startup |
| `CODENOTCH_ALLOWED_ORIGINS` | None | The origins allowed to call the runtime from a browser, and the other addresses it answers sign-ins on, separated by `;` or `,`. Full origins, bare hosts or `*.domain` wildcards. Read at startup. See [Cross-origin calls](../operate/security.md#cross-origin-calls) |
| `DATA_PATH` | The executable's folder | The folder that holds the runtime's `data` folder: the SQLite database, the files when `STORAGE_PROVIDER=file`, the generated encryption key of a development runtime. `--data` wins. The container image sets `/data` |
| `CODENOTCH_PROJECTS` | None | Projects installed at each start, as `<name>=local:<folder>` entries separated by `;`. `<folder>` holds a compiled project; a relative folder starts from the executable's folder. See [Run a development runtime](../operate/development-runtime.md#deploy-projects-at-startup) |
| `START_URL` | `/portal` | The page a development runtime opens in the browser once ready, when the executable runs directly. Never in a container, never in production. Empty opens nothing |
| `CODENOTCH_UPDATE_CHECK` | `on` | `off` stops the daily check for a newer release. See [Start, stop and update](../operate/maintenance.md#know-when-a-new-version-is-out) |
| `PROCESS_REPLAY_CHECK` | `true` | On a development runtime, a run that took several steps in a row is replayed once before it waits or ends, and halts if the replay takes another path. `false` turns this check off. A production runtime never makes it, whatever the value. See [When a replay takes another path](../build/processes/durable-execution.md#when-a-replay-takes-another-path) |
| `CODENOTCH_IN_CONTAINER` | Not set | `true` tells the runtime it runs in a container: it opens no browser, and warns when it runs in development mode. The container image sets it. A value other than `true` or `false` stops the startup |

## License

| Variable | Default | What it does |
| --- | --- | --- |
| `CODENOTCH_LICENSE` | None | The license, as its text |
| `CODENOTCH_LICENSE_FILE` | None | The path of a license file, read at startup, every hour and on **Re-check now** |

With several licenses, from these variables and the portal, the runtime uses the valid one
that expires last. See [License](../operate/license.md).

## Database

| Variable | Default | What it does |
| --- | --- | --- |
| `DB_PROVIDER` | From `DB_SERVER` | `postgres`, `sqlserver`, `sqlite` or `localdb` (SQL Server LocalDB, on Windows, for development). Unset, the runtime takes `sqlite` when `DB_SERVER` is empty or `sqlite`, `localdb` when it is `localdb`, and SQL Server for any other value: set `postgres` for PostgreSQL |
| `DB_SERVER` | None | The address of the database server |
| `DB_PORT` | `5432` for PostgreSQL, `1433` for SQL Server | The port of the database server |
| `DB_USER` | None | The database login. Not used with SQLite |
| `DB_PASSWORD` | None | Its password. **file** |
| `DB_SSL_MODE` | Encrypted when the server offers it | PostgreSQL: `prefer`, `require`, `verify-ca` or `verify-full`. Use `require` or stricter for a database outside a private network |
| `DB_TRUST_SERVER_CERTIFICATE` | `false` | `true` accepts a server certificate that cannot be validated, such as a self-signed one |
| `DB_MAX_POOL` | `50` on PostgreSQL | The most connections one replica opens to the database. Keep the number of replicas times this value under the server's connection limit |
| `DB_POOL` | None | A name for the connection pool, shown on the portal's **System** page. It has no other effect |

The runtime creates its database, named after `CODENOTCH_TENANT`, when it does not exist.

## File storage

| Variable | Default | What it does |
| --- | --- | --- |
| `STORAGE_PROVIDER` | `file` | Where the runtime keeps packages, large documents and rendered files: `file` (the `data` folder), `s3` (Amazon S3 or a compatible store) or `azureblob` |
| `S3_ENDPOINT` | Amazon S3 | The address of an S3-compatible store |
| `S3_BUCKET` | `codenotch` | The bucket. The runtime creates it on first use |
| `S3_REGION` | `us-east-1` | The region |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY` | None | The credentials. **file** |
| `S3_FORCE_PATH_STYLE` | `true` | Addresses the bucket in the path, as self-hosted stores expect. `false` addresses it in the host name |
| `S3_SERVER_SIDE_ENCRYPTION` | `none` | The encryption asked of the store on every upload: `none`, `aes256` or `aws:kms` |
| `S3_KMS_KEY_ID` | The account's default key | The key used with `aws:kms` |
| `S3_PRESIGNED_URL_MINUTES` | `60` | The lifetime of the download links the runtime signs |
| `AZURE_STORAGE_CONNECTION_STRING` | None | The connection string of the storage account. Required with `azureblob`. **file** |
| `DOCUMENT_INLINE_THRESHOLD_BYTES` | `1048576` | A document larger than this, in bytes, is kept in the file storage instead of the database |

## Authentication

| Variable | Default | What it does |
| --- | --- | --- |
| `AUTH_PROVIDER` | `dev` | Who signs people in: `dev`, the development login, refused in production; `oidc`, `keycloak` or `fusionauth`, refused on a development runtime. See [Sign-in and identity providers](../operate/authentication.md) |
| `CODENOTCH_ADMIN_EMAIL` | None | While no user holds the portal's Admin role, the person who signs in with this email gets it and becomes an internal user. Once a user holds Admin, it grants nothing. See [The first administrator](../operate/authentication.md#the-first-administrator) |
| `OIDC_AUTHORITY` | None | With `oidc`: the issuer address of the provider, such as `https://idp.example.com/realms/main`. Required |
| `OIDC_CLIENT_ID` | None | With `oidc`: the client registered for Codenotch. Required |
| `OIDC_CLIENT_SECRET` | None | The client's secret, for a client that has one. **file** |
| `OIDC_SCOPE` | `openid profile email offline_access` | The scopes asked of the provider |
| `OIDC_REQUIRE_HTTPS` | `true` | `false` accepts a provider served over plain HTTP, for a test setup only |
| `KEYCLOAK_URL` | None | With `keycloak`: Keycloak's public address, without `/realms`. Required |
| `KEYCLOAK_INTERNAL_URL` | `KEYCLOAK_URL` | The address the runtime reaches Keycloak on, when it differs from the public one |
| `KEYCLOAK_REALM` | `codenotch` | The realm |
| `KEYCLOAK_ADMIN_CLIENT_ID` | `codenotch-admin` | The realm's service-account client, allowed to manage clients, with which the runtime maintains its own client |
| `KEYCLOAK_ADMIN_CLIENT_SECRET` | None | Its secret. Required with `keycloak`. **file** |
| `FUSIONAUTH_URL` | None | With `fusionauth`: FusionAuth's public address. Required |
| `FUSIONAUTH_INTERNAL_URL` | `FUSIONAUTH_URL` | The address the runtime reaches FusionAuth on, when it differs from the public one |
| `FUSIONAUTH_API_KEY` | None | An API key of the FusionAuth tenant. Required with `fusionauth`. **file** |

## Secrets and sessions

| Variable | Default | What it does |
| --- | --- | --- |
| `MASTER_KEY` | Generated on a development runtime | The key that encrypts the secrets the runtime stores: 32 random bytes in base64, from `openssl rand -base64 32`. The same on every replica, for life. Required in production. A development runtime without one generates it and keeps it in its `data` folder. **file** |
| `SECRET_REPOSITORY` | `sql` | Where the runtime stores those secrets: `sql`, the database, shared by every replica, or `file`, the `data` folder, for one runtime alone |
| `JWT_CERTIFICATE_PATH` | None | The certificate that signs session tokens: a `.pfx` or `.p12` file, or a `.pem` file with the certificate and its private key. Without it, a development runtime generates a key at its first start and keeps it in its `data` folder. Required in production |
| `JWT_CERTIFICATE_PASSWORD` | None | The password of a `.pfx` or `.p12` certificate. **file** |
| `CERTIFICATE_THUMBPRINT` | None | Instead of `JWT_CERTIFICATE_PATH`: the thumbprint of a certificate in the machine's certificate store that signs session tokens. `JWT_CERTIFICATE_PATH` wins when both are set |
| `CERTIFICATE_PATH`, `CERTIFICATE_PASSWORD` | None | A certificate file, and its password, that the runtime imports into the certificate store at startup, for `CERTIFICATE_THUMBPRINT` to find. `CERTIFICATE_PASSWORD` is **file** |
| `SECRETS_DIR` | None | A folder of credential files, searched before `/run/secrets` and `/var/run/secrets` |
| `SECRET_SOURCE` | `env` | Where the runtime reads its credentials: `env`, its environment and files, the only source. Leave it unset: any other value stops the startup with `Unknown SECRET_SOURCE '<value>'. Expected: env.` |

## Parameters and connectors from the environment

| Variable | What it provides |
| --- | --- |
| `CODENOTCH_PARAM_<name>` | The plain parameter `<name>` of the runtime |
| `CODENOTCH_SECRET_<name>` | The secret parameter `<name>` |
| `CODENOTCH_CONNECTOR_<name>` | The connector entry `<name>`: its descriptor in JSON, `{ "kind", "provider", "settings", "references" }`. A descriptor never holds a credential: each one is named, under `references`, as a secret parameter |
| `CODENOTCH_PARAM_<name>_FILE`, `CODENOTCH_SECRET_<name>_FILE`, `CODENOTCH_CONNECTOR_<name>_FILE` | The same, with the value read from a file |

They appear in the portal as read-only entries, marked **environment**. The runtime reads them
at each start: an entry whose variable is gone is removed, and an entry created in the portal
with the same name is never replaced. See [Connectors, parameters and hosted
files](../portal/connectors.md).

## Request limits

| Variable | Default | What it does |
| --- | --- | --- |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `60` in production, `0` otherwise | Requests per minute and per client address on the sign-in endpoints. `0` removes the limit |
| `RATE_LIMIT_API_PER_MINUTE` | `1200` | The same, on the query and record APIs |
| `RATE_LIMIT_WEBHOOK_PER_MINUTE` | `600` | The same, on the webhooks connectors receive |
| `SIGNAL_STREAM_MAX_CONNECTIONS` | `5000` | The most event streams one replica keeps open, all clients together. Above it, a new stream is answered `503` |
| `UPLOAD_MAX_MB` | `25` | The most the files of one request may weigh together, in whole megabytes, from `1` to `2000`. Above it, the request is answered `413`. See [Receive files](../build/project-api/uploads.md) |

A request over a limit is answered `429`, with a `Retry-After` header that gives the seconds to
wait. An overloaded runtime also refuses new runs, with `503`, and no variable changes that:
see [When the runtime is overloaded](../operate/security.md#when-the-runtime-is-overloaded).

## Data retention

These variables cover what the runtime keeps of its own work. How long the records of a
project's tables and document stores live is declared by the project, and no variable changes
it: see [Retention of project records](../operate/maintenance.md#retention-of-project-records).

| Variable | Default | What it does |
| --- | --- | --- |
| `HISTORY_TTL_DAYS` | `30` | Days the runtime keeps finished runs with their journals, the signal log, and the webhook and API token access logs. A daily sweep deletes what is older |
| `JOURNAL_TTL_DAYS` | `7` | Days the runtime keeps what undoes the writes of a run. A run that fails, or a process's own rollback, never undoes a table write older than that |
| `AUDIT_TTL_DAYS` | `365` | Days the audit trail is kept |
| `AUDIT_TELEMETRY_MIRROR` | `false` | `true` also writes every audit event to the logs |

## Telemetry

| Variable | Default | What it does |
| --- | --- | --- |
| `TELEMETRY_HANDLER` | `builtin` in development, `console` in production | `builtin`, the logs to the console and the recent logs and metrics to the portal's **Telemetry** page; `console`, the logs to the console; `otlp`, logs, metrics and traces to `OTLP_ENDPOINT`; or `none` |
| `TELEMETRY_BUILTIN_MEMORY_MB` | `32` | With `builtin`: how many megabytes of log lines the runtime keeps, from `1` to `1024`. The oldest lines go first |
| `OTLP_ENDPOINT` | None | With `otlp`: the base address of the collector or service. The runtime sends over HTTP with protobuf, to `/v1/logs`, `/v1/metrics` and `/v1/traces` under it |
| `OTLP_HEADERS` | None | Headers sent with the telemetry, as `name=value` pairs separated by commas |
| `TELEMETRY_UI_URL` | None | The address of your dashboards, linked from the portal's **System** page |
| `TELEMETRY_EXPORT_INTERVAL_MILLISECONDS` | `300000` | How often metrics are sent |
| `TELEMETRY_LOG_LEVEL` | `information` | The log level at startup: `trace`, `debug`, `information`, `warning`, `error`, `critical` or `none` |
| `TELEMETRY_PAYLOADS` | `off` in production, `redacted` otherwise | How much of the payloads the runtime handles reaches the logs: `off`, `redacted` or `full`, which production refuses |

See [Logs, metrics and traces](../operate/telemetry.md).

## PDFs and web push

| Variable | Default | What it does |
| --- | --- | --- |
| `GOTENBERG_URL` | None | The address of the Gotenberg service that renders PDFs. Without it, a development runtime prints with a local Chrome, Edge or, on macOS and Linux, Chromium, and a production runtime cannot render PDFs: a render fails with `render.pdfUnavailable` |
| `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Generated | The web push key pair. The runtime generates one on first use: set these only to bring your own, and keep it, since every subscription is bound to the public key. **file** |

## Memory and activity workers

| Variable | Default | What it does |
| --- | --- | --- |
| `NODEJS_PROCESSES` | `1` | How many Node.js processes run activities. At least `1` |
| `NODEJS_IDLE_TIMEOUT_SECONDS` | `600` | Seconds without an activity after which the Node.js processes stop. `0` keeps them running |
| `NODEJS_MAX_HEAP_MB` | `512` | The memory, in MB, each Node.js process may give its JavaScript objects. An activity that needs more fails, and the process is replaced. `0` leaves the limit to Node.js |
| `DOTNET_gcServer` | `0` | `1` runs the .NET garbage collector in server mode. Set it in the process environment, not in the `.env` file next to the executable, which is read too late |
| `NODE_ENV` | None | Passed on to the Node.js processes that run activities |

See [Memory and activity workers](../operate/memory.md).

## Stopping

| Variable | Default | What it does |
| --- | --- | --- |
| `SHUTDOWN_PREDRAIN_SECONDS` | `5` | Seconds a stopping runtime waits, already reporting itself not ready, before it stops its work. From `0` to `300` |
| `SHUTDOWN_TIMEOUT_SECONDS` | `90` | Seconds a stopping runtime gives its work to finish. From `5` to `3600` |

See [Start, stop and update](../operate/maintenance.md#start-and-stop).

## Cluster

For runtimes with the Kubernetes profile. See [Run on Kubernetes](../operate/kubernetes.md).

| Variable | Default | What it does |
| --- | --- | --- |
| `ORLEANS_CLUSTER_ID` | `CODENOTCH_TENANT` | The name of the cluster the replicas form |
| `ORLEANS_SILO_PORT` | `11111` | The port replicas reach each other on |
| `ORLEANS_GATEWAY_PORT` | `30000` | The second port replicas reach each other on |
| `POD_IP` | Detected | The address the replica gives the others: its pod's IP, from the Kubernetes downward API |
| `CODENOTCH_WAIT_AGENT_PARTITIONS` | `1` | How many parts, from `1` to `256`, the dispatch of waiting runs is split into. Every replica of a cluster must use the same value |
| `KUBERNETES_SERVICE_HOST`, `KUBERNETES_SERVICE_PORT` | Set by Kubernetes | The first one's presence tells the runtime it runs in a Kubernetes pod. Both give the address of the cluster's API server |

## Package stores

See [Serve project packages from a package store](../operate/package-stores.md).

| Variable | Default | What it does |
| --- | --- | --- |
| `CODENOTCH_PACKAGE_STORES` | None | Package stores, as a JSON array searched in order, before the stores added in the portal. The runtime's own storage, under `packages/`, is always a store, named `host`, searched last unless an entry `{ "name": "host" }` places it. One problem in it stops the startup |
| `CODENOTCH_PACKAGE_STORES_FILE` | None | A file that holds that JSON array, read when `CODENOTCH_PACKAGE_STORES` is not set |

## Variables of the platform

The runtime also obeys these variables, which belong to .NET, ASP.NET Core or Node.js:

| Variable | What it does |
| --- | --- |
| `ASPNETCORE_FORWARDEDHEADERS_ENABLED` | `true` makes the runtime read `X-Forwarded-For` and `X-Forwarded-Proto` from a reverse proxy. See [Behind a reverse proxy](../operate/security.md#behind-a-reverse-proxy) |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `ALL_PROXY` | Passed on to the activity workers, with `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE` and `SSL_CERT_DIR`. No other variable of the runtime reaches an activity |
