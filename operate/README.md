# Operate Codenotch

This section is for the people who install and run the Codenotch runtime for a team. This
page explains what a deployment is made of: the runtime and the services around it, the
difference between a development runtime and a production runtime, and between one runtime
alone and a cluster of them. The other pages of the section are the guides.

> [!WARNING]
> **Closed beta.** Codenotch is pre-release software, for testing only: do not use it in
> production or with real personal data. The Operate pages describe how a production runtime
> is configured, so that you can evaluate it in the setup you would use later.

## The parts of a deployment

```mermaid
flowchart LR
    browsers["Browsers · API clients"] -- "HTTPS" --> proxy["Reverse proxy<br/>TLS"]
    proxy -- "HTTP" --> rt
    subgraph rt["Codenotch runtime"]
        node["Activity workers<br/>Node.js"]
    end
    rt --> db[("Database<br/>PostgreSQL · SQL Server")]
    rt --> files[("File storage<br/>S3 · Azure Blob · folder")]
    rt -- "sign-in" --> idp["Identity provider<br/>OIDC · Keycloak · FusionAuth"]
    rt --> pdf["PDF renderer<br/>Gotenberg"]
    rt -. "optional" .-> otel["Telemetry collector<br/>OTLP"]
```

| Part | What it does | Required |
| --- | --- | --- |
| **Runtime** | The Codenotch server: one executable, or one container image, that deploys and runs projects, serves their apps and APIs, and serves the portal at `/portal`. It runs your projects' [activities](../build/processes/activities.md) in Node.js processes next to it, the activity workers | Always |
| **Database** | Keeps the projects' tables and documents, the journals of the runs, users, roles and settings. PostgreSQL or SQL Server in production; SQLite on a development runtime. A project that searches text by meaning needs PostgreSQL with the pgvector extension, 0.8.0 or later | Always |
| **File storage** | Keeps the installed project packages, large documents and rendered PDFs. An S3-compatible store, Azure Blob Storage, or a local folder | Always |
| **Identity provider** | Signs people in. Any OpenID Connect provider, Keycloak or FusionAuth in production; a built-in development login on a development runtime | Always |
| **Reverse proxy** | Terminates TLS. The runtime serves plain HTTP only, so a production runtime always sits behind one | In production |
| **PDF renderer** | Gotenberg, which turns rendered templates into PDF files. Without it, a process that renders a PDF fails | When your projects render PDFs |
| **Telemetry collector** | Receives logs, metrics and traces over OTLP. Without it, the runtime writes its logs to its console | Optional |
| **Embedding model** | Turns texts into vectors for the search by meaning: a server that speaks OpenAI's embeddings API, or an OpenAI, OpenAI-compatible or Gemini connector, named in the portal under **Configuration → Search** | When your projects search by meaning |
| **License** | A signed file that every runtime needs, a development runtime included | Always |

The [Docker Compose stack](docker-compose.md) runs all of these on one server, with
PostgreSQL, SeaweedFS as the S3-compatible store, Caddy as the reverse proxy, Gotenberg, and,
when you ask for them, Keycloak or FusionAuth and a monitoring stack.

## Development and production

The same runtime runs in two modes, chosen by `CODENOTCH_ENV`:

| | Development (`CODENOTCH_ENV=development`, the default) | Production (`CODENOTCH_ENV=production`) |
| --- | --- | --- |
| For | One developer on their own machine | A team, on a server or a cluster |
| Sign-in | The development login only: one click, no password. A real identity provider is refused | A real identity provider only. The development login is refused |
| Database | SQLite by default | PostgreSQL or SQL Server. SQLite is refused |
| Keys | Generated when missing | The encryption key and the session signing certificate are required |
| Public address | `http://127.0.0.1:<port>` | An `https://` address, required |
| License | A developer license (free) or a production license | A production license |
| Developer conveniences | The portal's Dev tools, test payment and object storage providers, cross-origin calls open to every site, `ctx.fetch` to any address, private ones included, no limit on sign-ins | None |

A production runtime refuses to start when its configuration is unsafe, and says why. See
[Secure a deployment](security.md#the-production-checks).

## One runtime or a cluster

The deployment profile, `DEPLOYMENT_PROFILE`, says how many replicas of the runtime work
together:

| Profile | What it is | Where it runs |
| --- | --- | --- |
| `standalone` | One runtime alone. Never start a second replica on the same database | Your machine, a server, a container. The default everywhere but in a Kubernetes pod |
| `kubernetes` | Several replicas that form one cluster and share the work, found through the Kubernetes API. Always applies the production checks | A Kubernetes cluster. The default in a Kubernetes pod |

One runtime, alone or as a cluster, serves one **tenant**: one organisation, with its users,
its projects and one database, named after `CODENOTCH_TENANT`. To serve several
organisations, run one runtime per organisation.

## What a release contains

Each version of Codenotch is published on the public releases of
[CodenotchSA/codenotch](https://github.com/CodenotchSA/codenotch/releases):

| What | Name |
| --- | --- |
| The runtime for Linux on x64 | `codenotch-<version>-linux-x64.tar.gz` |
| The runtime for macOS on Apple silicon | `codenotch-<version>-osx-arm64.tar.gz` |
| The runtime for Windows on x64 | `codenotch-<version>-win-x64.zip` |
| The container image, for Linux on x64 | `ghcr.io/codenotchsa/codenotch:<version>`, and `:latest` for the newest release |

Each archive holds the `codenotch` executable (`codenotch.exe` on Windows), its license
`LICENSE.md` and `THIRD-PARTY-NOTICES.txt`, the licenses of the software it includes. The
image holds the same files in `/app`, Node.js for the activities, and `git` and
`openssh-client` for the `git` connector. `SHA256SUMS.txt`, next to the archives, lists their
checksums.

## Ways to run it

| You want to… | Read |
| --- | --- |
| Run a runtime on your machine to build projects | [Run a development runtime](development-runtime.md) |
| Run a runtime for a team on one server | [Run in production with Docker Compose](docker-compose.md) |
| Run several replicas on Kubernetes | [Run on Kubernetes](kubernetes.md) |

Whatever you choose, the runtime is configured with environment variables. Every variable is
listed in [Configuration variables](../reference/configuration.md), and the command line of
the executable in [The `codenotch` executable](../reference/executable.md).

## Next steps

- [Run a development runtime](development-runtime.md), to try the runtime on your machine.
- [Run in production with Docker Compose](docker-compose.md), for a server.
- [License](license.md): what every runtime needs before it runs projects.
