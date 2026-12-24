# Secure a deployment

A production runtime checks its own configuration at startup and refuses to run unsafe. This
page lists those checks, explains the two secrets every production runtime needs and how to
provide secrets from files, and covers what you add around the runtime: a reverse proxy,
cross-origin rules, request limits and network rules for your projects' code. It also explains
what the runtime does when it is overloaded.

## Before you begin

- A runtime configured for production: see [Run in production with Docker
  Compose](docker-compose.md) or [Run on Kubernetes](kubernetes.md).
- Sign-in through your identity provider: see [Sign-in and identity
  providers](authentication.md).

## The production checks

The checks are active when `CODENOTCH_ENV=production`, and always with the Kubernetes
profile. The runtime refuses to start when one of them fails:

| The runtime refuses | Because | Fix |
| --- | --- | --- |
| `AUTH_PROVIDER=dev`, or no `AUTH_PROVIDER` | The development login gives an administrator session to anyone | Set `oidc`, `keycloak` or `fusionauth`: see [Sign-in and identity providers](authentication.md) |
| SQLite or SQL Server LocalDB, including a missing `DB_SERVER` | They are file databases for one developer | Set `DB_PROVIDER=postgres` or `sqlserver`, and `DB_SERVER` |
| No `MASTER_KEY` | The stored secrets would be lost with the machine | Provide a master key, [below](#the-master-key) |
| No session signing certificate | Every restart would end every session | Provide a certificate, [below](#the-session-signing-certificate) |
| `TELEMETRY_PAYLOADS=full` | Request and record contents would reach the logs unmasked | Set `off`, the default, or `redacted` |
| No `CODENOTCH_PUBLIC_URL`, or one that is not `https://` | Session cookies and sign-in redirects need the real, secure address | Set the public address, such as `https://codenotch.example.com` |

The runtime lists every problem at once, each with the variable that fixes it:

```text
Refusing to start: 2 production configuration problem(s) found (production checks are active because CODENOTCH_ENV=production or the profile is Kubernetes):
 - AUTH_PROVIDER is 'dev': the built-in dev login issues admin tokens to anyone, without authentication. Set AUTH_PROVIDER=oidc, keycloak or fusionauth.
 - CODENOTCH_PUBLIC_URL is missing: cookies and OIDC redirect URLs would be built against http://localhost. Set it to the canonical public origin, e.g. https://codenotch.example.com.
```

With PostgreSQL, the runtime also warns, without refusing, when the database connection is not
required to be encrypted:

```text
WARNING: DB_SSL_MODE is not set (or 'prefer'): database traffic is encrypted only if the server offers TLS. Set DB_SSL_MODE=require (or verify-full) when the database is not on a private network.
```

A production runtime also behaves differently from a development one: it has no Dev tools and
no test providers, refuses cross-origin browser calls you did not declare, refuses to install
a project from a folder of its machine, and refuses a deployment that drops data unless the
deployment allows it. See [Change a table safely](../build/data/schema-changes.md).

## The master key

`MASTER_KEY` encrypts the secrets the runtime keeps in its database: secret parameters,
connector credentials, webhook signing keys. It is 32 random bytes in base64:

```bash
openssl rand -base64 32
```

- Give every replica the same key, and keep it for the life of the runtime: the stored
  secrets cannot be read with another one.
- Keep a copy in your secret store, apart from the database backups.
- A value that is not base64 stops the startup: `The 'MASTER_KEY' secret is not valid base64.
  It must be the base64 encoding of a 32-byte key.`

## The session signing certificate

The runtime signs the session tokens of signed-in people. With a certificate, sessions
survive restarts and every replica accepts the tokens of the others. Without one, which only a
development runtime allows, the runtime generates a key at its first start and keeps it in its
`data` folder.

`JWT_CERTIFICATE_PATH` names the certificate file: a `.pfx` or `.p12` file, with its password in
`JWT_CERTIFICATE_PASSWORD`, or a `.pem` file holding the certificate and its private key. The
[Docker Compose guide](docker-compose.md#step-3-create-the-session-signing-certificate) shows
how to create one with `openssl`. Replacing the certificate ends every session: people sign in
again.

## Provide secrets from files

Each variable that holds a credential can also come from a file, the way container platforms
mount secrets. For such a variable, the runtime looks, in this order, at:

1. `<NAME>_FILE`, the path of a file whose content is the value, such as
   `DB_PASSWORD_FILE=/run/secrets/db-password`;
2. the variable itself;
3. a file named after the variable, as written or in lower case, in the folder `SECRETS_DIR`
   names, then in `/run/secrets` and `/var/run/secrets`.

The credential variables are `MASTER_KEY`, `DB_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`,
`AZURE_STORAGE_CONNECTION_STRING`, `OIDC_CLIENT_SECRET`, `KEYCLOAK_ADMIN_CLIENT_SECRET`,
`FUSIONAUTH_API_KEY`, `JWT_CERTIFICATE_PASSWORD`, `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY` and
`VAPID_PRIVATE_KEY`.

A `_FILE` variable that names a missing file stops the startup, rather than falling back to
another value:

```text
DB_PASSWORD_FILE points to '/run/secrets/db-password' but the file does not exist. Fix the mount/path or unset the variable to use another source.
```

## Behind a reverse proxy

The runtime serves plain HTTP only. In production, put a reverse proxy in front of it that
terminates TLS, such as Caddy, nginx, a load balancer or a Kubernetes ingress. The Compose
stack and the Helm chart do it for you. Outside them, a two-line Caddyfile is enough:

```text
codenotch.example.com {
    reverse_proxy localhost:5002
}
```

Then:

- **Forward the client's address.** The proxy sends `X-Forwarded-For` and
  `X-Forwarded-Proto`; set `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` so that the runtime
  reads them. Without it, the request limits, the audit trail and the logs see the proxy's
  address instead of the client's, and every client shares one request limit.
- **Let only the proxy reach the runtime.** With forwarded headers on, the runtime believes
  them from any sender: never expose its port, 5002 by default, to anyone but the proxy.
- **Set `CODENOTCH_PUBLIC_URL`** to the address browsers use.
- **Do not buffer event streams.** Apps receive live updates as server-sent events
  (`text/event-stream`): the proxy must pass them through as they come. Caddy does by default.

## Cross-origin calls

The portal and the apps the runtime serves call it from the same origin: nothing to declare.
A web page served from another origin, such as your own site calling a project's API, gets its
answers only when that origin is declared in `CODENOTCH_ALLOWED_ORIGINS`; otherwise the
browser blocks them. Server-to-server calls are never concerned.

```dotenv
CODENOTCH_ALLOWED_ORIGINS=https://www.example.com;*.partners.example.com
```

| An entry like | Allows |
| --- | --- |
| `https://www.example.com` | That origin exactly: scheme, host and port |
| `www.example.com` | That host, on any scheme or port |
| `*.example.com` | The domain and every subdomain |

Entries are separated by `;` or `,`. An allowed origin may use any method and any header, and
may send the browser's credentials. The runtime reads the list at startup: restart it after a
change.

- In production, an empty list refuses every cross-origin browser call.
- In development, an empty list allows every origin, with a warning at startup.

The same list declares the other addresses the runtime answers sign-ins on: see [Serve several
addresses](authentication.md#serve-several-addresses). A project can also open its own API
routes to other sites, without credentials, from its code: see [Call your API from another
site](../build/project-api/cors.md).

## Request limits

The runtime limits the requests of each client address per minute. A request over a limit is
answered `429`, with a `Retry-After` header that gives the seconds to wait, logged, and
recorded in the audit trail:

| Variable | Default | Limits |
| --- | --- | --- |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `60` in production, `0` on a development runtime | The sign-in endpoints |
| `RATE_LIMIT_API_PER_MINUTE` | `1200` | The query and record APIs. Raise it when many users share one address |
| `RATE_LIMIT_WEBHOOK_PER_MINUTE` | `600` | The webhooks connectors receive from external services |

`0` removes a limit. A development runtime has no limit on sign-ins unless you set one, so
that a test suite can sign in again and again. The forms of the user task links people receive
are limited to 120 requests per minute and per address, a limit you cannot change.

Each replica also keeps at most `SIGNAL_STREAM_MAX_CONNECTIONS` event streams open, 5000 by
default, for all clients together. Above that, a new stream is answered `503` with
`Retry-After: 5`.

A project can also limit the requests of one of its own API routes, for all callers together:
see [Limit the requests of a route](../build/project-api/routes.md#limit-the-requests-of-a-route).

### When the runtime is overloaded

Beyond its capacity, a runtime refuses a share of the new runs, so that the runs it takes
still answer in time. Nothing is started for a refused request:

- a request to a project's API route, and a start through the platform API, `POST
  /<uri>/processes/<process-id>/instances`, are answered `503` with a `Retry-After` header, from
  1 to 5 seconds;
- an agent's call of a project's tool gets an error result: `The host is overloaded: nothing
  was started, try again in <n> s`.

Runs already started, signals, the submissions of user tasks, connector events and the portal
are never refused. The runtime judges its own load ten times a second, from three readings:
how long work waits for a thread, how long it waits for the database, and the memory in use.
It takes every run again within a second or two once the load falls. No setting changes this
or turns it off.

Each replica judges its own load, and stays ready on its health probes while it refuses. It
logs a warning when it starts refusing, `The host is overloaded: it refuses a share of the new
runs`, another every 30 seconds while it refuses, `The host is still overloaded: it refuses a
share of the new runs`, and `The host takes every new run again` at the end. Its metrics show
the share refused and the three readings: see [What the runtime
reports](telemetry.md#what-the-runtime-reports). A runtime that refuses under its usual load
needs what the reading at fault points to: processor time, a faster database or more
connections to it (`DB_MAX_POOL`), memory, or another replica.

## What your projects' code can reach

Projects run code you may not have written. What it can reach:

- **Processes** reach the outside world only through `ctx`. On a production runtime, `ctx.fetch`
  and the webhooks the runtime calls refuse loopback, private, link-local and other non-public
  addresses, checked on the resolved address and again at each redirect: `ctx.fetch` then
  fails with the code `fetch.blockedUrl`. On a development runtime, `ctx.fetch` reaches any
  address.
- **Activities** run in Node.js processes under Node's permission model: no file system, no
  child processes, no worker threads, no native modules. They see a few environment variables
  only: the path, home and temporary folders, the locale and time zone, `NODE_ENV`, and the
  proxy and certificate variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `ALL_PROXY`,
  `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `SSL_CERT_DIR`). Never the runtime's settings or
  secrets.
- **Activities have network access**, without the address check of `ctx.fetch`: an activity can
  reach every address the runtime's network reaches, internal services included. Limit the
  runtime's outgoing traffic with your firewall or a Kubernetes network policy, or route it
  through a proxy with `HTTPS_PROXY`.
- **Connectors** reach the services an administrator configures for them, without the address
  check of `ctx.fetch`: the base address of an `http` connector entry may be on a private
  network. A process reaches only the entries its project's parameters are bound to.

The permission model needs Node.js 22.13 or later. With an older Node.js, activities run
without these restrictions and the runtime logs a warning at startup. The container image
includes a suitable Node.js.

## The audit trail

The runtime keeps a tamper-evident record of sign-ins, administrative changes and security
refusals, which the portal's **Audit trail** page verifies and exports. `AUDIT_TTL_DAYS` sets
how long it is kept, 365 days by default. `AUDIT_TELEMETRY_MIRROR=true` also writes every
event to the logs, for a security monitoring tool fed from your telemetry. Keep the logs off the
runtime's machine: the record's proof depends on them. See [Audit trail](../portal/audit-trail.md).

## Before people use the runtime

- [ ] `CODENOTCH_ENV=production`, and the runtime starts.
- [ ] A real identity provider, and `CODENOTCH_ADMIN_EMAIL` on an account you own.
- [ ] `MASTER_KEY` kept in your secret store.
- [ ] A session signing certificate.
- [ ] TLS at the proxy, `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`, and the runtime's port
  reachable by the proxy only.
- [ ] `DB_SSL_MODE=require` or stricter when the database is not on a private network.
- [ ] Only the origins you need in `CODENOTCH_ALLOWED_ORIGINS`.
- [ ] Backups of the database and the file storage: see [Start, stop and
  update](maintenance.md#back-up-a-runtime).

## Next steps

- [License](license.md): the production license.
- [Logs, metrics and traces](telemetry.md): what the runtime reports.
- [Configuration variables](../reference/configuration.md): every variable.
