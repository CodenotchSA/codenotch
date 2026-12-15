# Run in production with Docker Compose

The Codenotch Docker Compose stack runs a production runtime on one server: the runtime behind
a reverse proxy that handles TLS, with its database, its file storage and a PDF renderer, and,
when you ask for them, an identity provider and a monitoring stack. This page sets it up, from
an empty server to your first sign-in to the portal.

> [!WARNING]
> **Closed beta.** Codenotch is for testing only during the closed beta: do not use it in
> production or with real personal data. This page shows the production setup so that you can
> evaluate it.

## Before you begin

- A Linux server on x64 with Docker Engine and Docker Compose 2.24 or later.
- A DNS name for the runtime, such as `codenotch.example.com`, that points at the server. For
  certificates from Let's Encrypt, the name must be public and ports 80 and 443 reachable from
  the internet.
- An identity provider that speaks OpenID Connect, or the Keycloak or FusionAuth the stack can
  run for you, under a second name, `auth.<domain>`. On this page, `<domain>` is the
  runtime's name. See [Sign-in and identity providers](authentication.md).
- A production license. See [License](license.md).
- `openssl`, to generate the secrets.

## What the stack runs

| Service | What it is | Runs |
| --- | --- | --- |
| `caddy` | The reverse proxy: terminates TLS and forwards to the runtime. The only service reachable from other machines, on ports 80 and 443 | Always |
| `app` | The Codenotch runtime, image `ghcr.io/codenotchsa/codenotch` | Always |
| `postgres` | PostgreSQL 16 with the pgvector extension, the database | Always |
| `seaweedfs` | SeaweedFS, the S3-compatible file storage, on a network only the runtime joins | Always |
| `gotenberg` | Gotenberg, the PDF renderer | Always |
| `keycloak` | Keycloak, an identity provider at `https://auth.<domain>` | With the `keycloak` profile |
| `fusionauth` | FusionAuth, an identity provider at `https://auth.<domain>` | With the `fusionauth` profile |
| `otel-collector`, `loki`, `prometheus`, `tempo`, `grafana` | The monitoring stack: collects the runtime's logs, metrics and traces, and shows them in Grafana | With the `monitoring` profile |

The data lives in Docker volumes: `postgres_data` (the database), `seaweedfs_data` (the
files), `app_data` (the runtime's own folder), `caddy_data` (certificates), and one volume per
optional service.

## Step 1: Get the stack

The stack is a folder named `compose`: `compose.yml`, the configuration template
`.env.example`, `tenant.env.example`, and the folders `caddy`, `certs`, `license`, `keycloak`,
`fusionauth` and `telemetry_stack`. Copy the folder of your Codenotch version to the server,
for example to `/opt/codenotch`, and work in it.

## Step 2: Write the configuration

The stack reads its configuration from a `.env` file next to `compose.yml`. Create it from the
template, and keep it readable by you only:

```bash
cp .env.example .env
chmod 600 .env
```

Open `.env` and set at least these values. The template explains each one:

```dotenv
CODENOTCH_IMAGE_TAG=<version>
COMPOSE_PROFILES=monitoring
DOMAIN=codenotch.example.com
CADDY_TLS_ISSUER=<your-email>
CODENOTCH_ENV=production
CODENOTCH_TENANT=acme
CODENOTCH_ADMIN_EMAIL=<admin-email>

AUTH_PROVIDER=oidc
OIDC_AUTHORITY=https://idp.example.com/realms/main
OIDC_CLIENT_ID=codenotch
OIDC_CLIENT_SECRET=<oidc-client-secret>

MASTER_KEY=<master-key>
DB_PASSWORD=<database-password>
S3_ACCESS_KEY=<storage-access-key>
S3_SECRET_KEY=<storage-secret-key>

JWT_CERTIFICATE_PATH=/certs/jwt-signing.pfx
JWT_CERTIFICATE_PASSWORD=<certificate-password>

CODENOTCH_LICENSE_FILE=/license/codenotch.license
TELEMETRY_HANDLER=otlp
GRAFANA_ADMIN_PASSWORD=<grafana-password>
```

- `<version>`: the version of Codenotch to run, such as `1.2.2`. Pin a version: never
  `latest`.
- `<your-email>`: your email address, for Let's Encrypt. Write `internal` instead on an
  intranet: see [Step 5](#step-5-choose-how-tls-works).
- `<admin-email>`: the email of your account at the identity provider. That account becomes
  the first administrator of the portal. See [The first
  administrator](authentication.md#the-first-administrator).
- `OIDC_*`: the client you registered for Codenotch at your identity provider, with the
  redirect address `https://<domain>/login/call-back`. To run Keycloak or FusionAuth in the
  stack instead, see [Run the identity provider in the
  stack](#run-the-identity-provider-in-the-stack).
- `<master-key>`: the key that encrypts the secrets the runtime stores. Generate it once
  with `openssl rand -base64 32`.
- `<database-password>`: generate it with `openssl rand -base64 24`.
- `<storage-access-key>` and `<storage-secret-key>`: letters and digits only. Generate each
  with `openssl rand -hex 20`.
- `<certificate-password>`: the password you give the certificate in step 3.
- `<grafana-password>`: the password of Grafana's `admin` account.

`CODENOTCH_TENANT` names the runtime's database: choose it once and never change it.

> [!IMPORTANT]
> Keep a copy of `MASTER_KEY` in your password manager or secret store. The secrets the
> runtime stores, connector credentials among them, cannot be read without it, and never
> change it once the runtime has started.

## Step 3: Create the session signing certificate

The runtime signs its session tokens with a certificate, so that sessions survive a restart.
Create one in the `certs` folder:

```bash
openssl req -x509 -newkey rsa:2048 -days 3650 -nodes \
  -subj "/CN=codenotch-jwt" -keyout jwt.key -out jwt.crt
openssl pkcs12 -export -inkey jwt.key -in jwt.crt \
  -out certs/jwt-signing.pfx -passout pass:<certificate-password>
rm jwt.key jwt.crt
```

`<certificate-password>` is the value of `JWT_CERTIFICATE_PASSWORD` in `.env`.

## Step 4: Add the license

Copy your license file to `license/codenotch.license`. The runtime reads it there, and reads
it again every hour, so you renew it by replacing the file.

You can also start without it and install the license from the portal later. Until then the
runtime is restricted: see [License](license.md).

## Step 5: Choose how TLS works

Caddy obtains the certificate of `DOMAIN` according to `CADDY_TLS_ISSUER`:

| `CADDY_TLS_ISSUER` | Certificate | Use it when |
| --- | --- | --- |
| An email address | From Let's Encrypt, renewed automatically | The name is public and ports 80 and 443 are reachable from the internet |
| `internal` | Signed by Caddy's own certificate authority | The server is on an intranet, or you evaluate the stack on one machine |

With `internal`, browsers warn until you trust Caddy's root certificate on each client machine.
Once the stack has started, copy the certificate out of it, then import it into the system or
browser certificate store of each client:

```bash
docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
```

To evaluate the stack on your own machine, set `DOMAIN=codenotch.localhost` and
`CADDY_TLS_ISSUER=internal`: browsers resolve any `*.localhost` name to your machine without a
DNS entry.

## Step 6: Start the stack

```bash
docker compose up -d
```

Docker starts the services and the profiles of `COMPOSE_PROFILES`. The first start takes a
minute or two. Follow the runtime's console:

```bash
docker compose logs -f app
```

The runtime is ready when it prints:

```text
Codenotch is ready and listening on http://0.0.0.0:5002
```

`docker compose ps` then shows the `app` service as `healthy`.

If a value is unsafe or missing, the runtime refuses to start and lists every problem, each
with the variable that fixes it:

```text
Refusing to start: 1 production configuration problem(s) found (production checks are active because CODENOTCH_ENV=production or the profile is Kubernetes):
 - MASTER_KEY is missing: encrypted runtime secrets would be unrecoverable after an instance replacement. Generate one with 'openssl rand -base64 32' and provide it via MASTER_KEY, MASTER_KEY_FILE or a mounted secret.
```

Fix `.env` and run `docker compose up -d` again. Every check is listed in [Secure a
deployment](security.md#the-production-checks).

## Step 7: Sign in

Open `https://<domain>/portal` and sign in with the account of `CODENOTCH_ADMIN_EMAIL`. The
runtime gives it the portal's Admin role at sign-in, since no user holds that role yet. If you
did not add the license in step 4, install it now on **Configuration → License**.

Your runtime is ready for projects: install one from the portal's **Projects** page, as
[Step 8 of the tutorial](../tutorials/deploy.md) shows.

## Run the identity provider in the stack

The stack can run Keycloak or FusionAuth for you, set up from `.env` on their first start. The
provider answers at `https://auth.<domain>`: create that DNS name too. Add the provider to
`COMPOSE_PROFILES`, for example `COMPOSE_PROFILES=monitoring,keycloak`, and replace the
`OIDC_*` lines of `.env`.

For Keycloak:

```dotenv
AUTH_PROVIDER=keycloak
AUTH_UPSTREAM=keycloak:8080
KEYCLOAK_URL=https://auth.codenotch.example.com
KEYCLOAK_INTERNAL_URL=http://keycloak:8080
KEYCLOAK_ADMIN_CLIENT_SECRET=<generated-secret>
KEYCLOAK_ADMIN_PASSWORD=<admin-password>
KEYCLOAK_DB_PASSWORD=<generated-secret>
```

On its first start, Keycloak creates the `codenotch` realm, open to sign-up so that the people
you invite can create their account, and an account for `CODENOTCH_ADMIN_EMAIL` with the
password `<admin-password>`, at least 12 characters. That account is your first administrator,
and also administers the realm at `https://auth.<domain>/admin/codenotch/console/`.

For FusionAuth:

```dotenv
AUTH_PROVIDER=fusionauth
FUSIONAUTH_URL=https://auth.codenotch.example.com
FUSIONAUTH_INTERNAL_URL=http://fusionauth:9011
FUSIONAUTH_API_KEY=<generated-secret>
FUSIONAUTH_ADMIN_EMAIL=<admin-email>
FUSIONAUTH_ADMIN_PASSWORD=<admin-password>
FUSIONAUTH_DB_PASSWORD=<generated-secret>
```

On its first start, FusionAuth creates the API key Codenotch uses and an administrator
account, `<admin-email>` with `<admin-password>`, which signs in to FusionAuth's admin
interface at `https://auth.<domain>/admin`. Give `CODENOTCH_ADMIN_EMAIL` the same address to
make that account your first Codenotch administrator.

Generate each `<generated-secret>` with `openssl rand -hex 24`. The provider creates its
accounts and keys from these values on its first start only. To change one later, change it
in the provider's admin interface, and in `.env` too when the runtime uses it:
`KEYCLOAK_ADMIN_CLIENT_SECRET` or `FUSIONAUTH_API_KEY`.

## Monitoring

With the `monitoring` profile, the runtime sends its logs, metrics and traces to the stack's
collector, and Grafana shows them at `http://127.0.0.1:3002`, on the server only. From your
machine, open a tunnel, then browse to `http://127.0.0.1:3002`:

```bash
ssh -L 3002:127.0.0.1:3002 <user>@<server>
```

`<user>` and `<server>` are your account on the server and its name. The portal's **Open
Telemetry UI** link on the **System** page opens the same address, so it works while the
tunnel is open.

Without the `monitoring` profile, set `TELEMETRY_HANDLER=console` and an empty
`TELEMETRY_UI_URL=` in `.env`: the runtime then writes its logs to its console, which
`docker compose logs app` shows. See [Logs, metrics and traces](telemetry.md).

## Give your projects their parameters

The values and secrets your projects need are usually set in the portal. You can provide them
from a second file instead, `tenant.env`, which keeps them apart from the stack's own
settings:

```bash
cp tenant.env.example tenant.env
chmod 600 tenant.env
```

In it, `CODENOTCH_PARAM_<name>` provides a plain parameter, `CODENOTCH_SECRET_<name>` a
secret and `CODENOTCH_CONNECTOR_<name>` a connector. They appear in the portal as read-only
entries. Run `docker compose up -d` after each change. See [Connectors, parameters and hosted
files](../portal/connectors.md).

## Set other runtime variables

`.env` reaches the runtime only through the variables `compose.yml` names for the `app`
service. Any other variable of [Configuration variables](../reference/configuration.md), such
as `RATE_LIMIT_API_PER_MINUTE`, `HISTORY_TTL_DAYS` or `TELEMETRY_LOG_LEVEL`, has no effect in
`.env`, even where `.env.example` shows it. Put it in `tenant.env` instead: the stack passes
that file to the runtime whole. Then run `docker compose up -d`.

## What the stack leaves to you

- **Backups.** The stack makes none. See [Start, stop and update](maintenance.md#back-up-a-runtime).
- **Database and storage.** The stack runs its own PostgreSQL and SeaweedFS: it cannot use a
  database or a store that runs elsewhere.
- **Encryption at rest.** SeaweedFS writes files unencrypted in its volume. Encrypt the
  server's disk when your data requires it.
- **Local ports.** PostgreSQL (`127.0.0.1:5432`) and the S3 port of SeaweedFS
  (`127.0.0.1:9000`) are published on the server's loopback address, for your own tools. On a
  hardened server, remove those two port mappings from `compose.yml`.
- **Embedding.** Caddy sends security headers with every answer, among them
  `X-Frame-Options: SAMEORIGIN`, which stops other sites from showing your apps in a frame.
  Remove that line from `caddy/Caddyfile` if an app must appear in another site.

## Next steps

- [Sign-in and identity providers](authentication.md): invitations, several addresses, other
  providers.
- [Secure a deployment](security.md): what the production checks guard, and what to add.
- [Start, stop and update](maintenance.md): updating the stack to a new version.
