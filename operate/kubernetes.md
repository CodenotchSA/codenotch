# Run on Kubernetes

On Kubernetes, several replicas of the Codenotch runtime form one cluster and share the work.
This page explains what the runtime's Kubernetes profile needs from your cluster, then
installs a runtime with the Codenotch Helm chart.

> [!WARNING]
> **Closed beta.** Codenotch is for testing only during the closed beta: do not use it in
> production or with real personal data. This page shows the production setup so that you can
> evaluate it.

## Before you begin

- A Kubernetes cluster, with `kubectl` and Helm 3.
- An ingress controller, and a way to get a TLS certificate for the runtime's name, such as
  cert-manager.
- A PostgreSQL or SQL Server database server reachable from the cluster. The runtime creates
  its database at its first start: its login must be allowed to. A project that searches text
  by meaning needs PostgreSQL with the pgvector extension, 0.8.0 or later: without it, its
  deployment is refused with `CNQL065`.
- An S3-compatible bucket or an Azure Blob Storage account, reachable from the cluster.
- An identity provider. See [Sign-in and identity providers](authentication.md).
- A production license. See [License](license.md).
- `openssl`, to generate the secrets.

## What the Kubernetes profile needs

A runtime takes the Kubernetes profile when it runs in a Kubernetes pod, or when
`DEPLOYMENT_PROFILE=kubernetes`. Its replicas then form one cluster, and the profile comes
with these rules:

- **The production checks always apply**, whatever `CODENOTCH_ENV` says: a real identity
  provider, PostgreSQL or SQL Server, `MASTER_KEY`, a session signing certificate and an
  `https://` public address. See [Secure a deployment](security.md#the-production-checks).
- **The replicas find each other through the Kubernetes API.** They keep the cluster's
  membership in two custom resources of their namespace, `clusterversions` and `silos`, of the
  API group `orleans.dot.net`. The cluster needs their definitions, and the pods' service
  account must be allowed to read and write them and to read the namespace's pods.
- **Each replica reaches the others on two ports**, 11111 and 30000, at its pod's address,
  which it reads from `POD_IP`. This traffic is plain TCP without authentication: only the
  replicas of the same runtime may reach these ports.
- **Every replica sees the same data.** Use S3 or Azure Blob Storage for files, never a
  folder, and keep the runtime's secrets in the database, the default. Give every replica the
  same `MASTER_KEY` and the same signing certificate.
- **The probes** are `GET /health/live`, which answers as soon as the process runs, and `GET
  /health/ready`, which answers healthy once the runtime has started, reaches its database and
  its cluster, and is not stopping.
- **A developer license is refused**: it runs a single development runtime only.

One runtime serves one tenant. Install each runtime in a namespace of its own.

## Install with the Helm chart

The Codenotch Helm chart, a folder named `codenotch`, creates the deployment and what it
needs: the custom resource definitions and the role of the replicas, a headless service for
the traffic between replicas, a network policy that keeps ports 11111 and 30000 to the
release's own pods, the HTTP service and an optional ingress, a configuration map, and
optionally Gotenberg for PDFs and an autoscaler.

The chart's defaults alone do not start a runtime: they sign people in with the development
login, which the Kubernetes profile refuses, and mount no signing certificate. Follow the
steps below to give it what it needs.

### Step 1: Create the secrets

Create the namespace and the session signing certificate:

```bash
kubectl create namespace codenotch
openssl req -x509 -newkey rsa:2048 -days 3650 -nodes \
  -subj "/CN=codenotch-jwt" -keyout jwt.key -out jwt.crt
openssl pkcs12 -export -inkey jwt.key -in jwt.crt \
  -out jwt-signing.pfx -passout pass:<certificate-password>
kubectl create secret generic codenotch-jwt -n codenotch \
  --from-file=jwt.pfx=jwt-signing.pfx \
  --from-literal=JWT_CERTIFICATE_PASSWORD=<certificate-password>
rm jwt.key jwt.crt
```

Then the other credentials, in one secret:

```bash
kubectl create secret generic codenotch-secrets -n codenotch \
  --from-literal=DB_PASSWORD=<database-password> \
  --from-literal=S3_ACCESS_KEY=<storage-access-key> \
  --from-literal=S3_SECRET_KEY=<storage-secret-key> \
  --from-literal=MASTER_KEY=<master-key> \
  --from-literal=OIDC_CLIENT_SECRET=<oidc-client-secret> \
  --from-file=CODENOTCH_LICENSE=codenotch.license
```

- `<certificate-password>`: a password for the signing certificate.
- `<database-password>`, `<storage-access-key>`, `<storage-secret-key>`: the credentials of
  your database and your bucket.
- `<master-key>`: the key that encrypts the secrets the runtime stores. Generate it once with
  `openssl rand -base64 32`, and keep a copy in your secret store: the stored secrets cannot
  be read without it.
- `<oidc-client-secret>`: the secret of the client you registered for Codenotch at your
  identity provider.
- `codenotch.license`: your license file.

### Step 2: Write the values

Write the values of your release in a file, `values.yaml`:

```yaml
tenant: acme
image:
  tag: "<version>"
replicaCount: 2

ingress:
  enabled: true
  className: nginx
  host: codenotch.example.com
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
  tls:
    enabled: true
    secretName: codenotch-tls

database:
  provider: postgres
  server: postgresql.databases.svc
  user: codenotch
  sslMode: require
  existingSecret: codenotch-secrets

storage:
  provider: s3
  endpoint: https://s3.eu-west-1.amazonaws.com
  bucket: acme-codenotch
  region: eu-west-1
  existingSecret: codenotch-secrets

auth:
  provider: oidc
  oidc:
    authority: https://idp.example.com/realms/main
    clientId: codenotch
    existingSecret: codenotch-secrets

secrets:
  existingSecret: codenotch-secrets
  jwtCertificate:
    enabled: true
    secretName: codenotch-jwt
  license:
    existingSecret: codenotch-secrets

gotenberg:
  enabled: true

telemetry:
  handler: console

extraEnv:
  - name: CODENOTCH_ADMIN_EMAIL
    value: admin@example.com
  - name: ASPNETCORE_FORWARDEDHEADERS_ENABLED
    value: "true"
```

`<version>` is the version of Codenotch to run, such as `1.2.2`: pin it, never `latest`. Adapt
the rest to your cluster:

- `tenant` names the runtime's database. Choose it once and never change it.
- `ingress.host` is the runtime's public name. The chart sets `CODENOTCH_PUBLIC_URL` to
  `https://<host>`; set `publicUrl` when browsers reach the runtime another way.
- `auth` names your identity provider: `oidc`, `keycloak` or `fusionauth`, each with its
  settings under the same key. The client at your provider has the redirect address
  `https://<host>/login/call-back`.
- `extraEnv` passes variables the chart has no value for: `CODENOTCH_ADMIN_EMAIL`, the
  account that becomes the first administrator, and `ASPNETCORE_FORWARDEDHEADERS_ENABLED`,
  so that the runtime sees the clients' addresses behind the ingress. Add any other variable
  of [Configuration variables](../reference/configuration.md) the same way.
- `telemetry.handler: console` writes the logs to the pods' console. To send them to an
  OpenTelemetry collector, set `otlp` and `telemetry.otlpEndpoint`. See [Logs, metrics and
  traces](telemetry.md).
- `gotenberg.enabled` runs Gotenberg next to the runtime, for PDFs. `gotenberg.url` points at
  one you already run instead.

### Step 3: Install the release

```bash
helm install codenotch ./codenotch --namespace codenotch -f values.yaml
kubectl get pods -n codenotch -w
```

A pod is ready when its readiness probe passes. When a pod does not start, read its log:
the production checks list every problem, with the variable that fixes it.

```bash
kubectl logs -n codenotch deployment/codenotch
```

Open `https://<host>/portal` and sign in with the account of `CODENOTCH_ADMIN_EMAIL`.

## Scale and update

- `replicaCount` sets the number of replicas, or `autoscaling.enabled` with
  `autoscaling.minReplicas`, `autoscaling.maxReplicas` and
  `autoscaling.targetCPUUtilizationPercentage` lets an autoscaler choose.
- Each replica opens up to 50 connections to PostgreSQL. Keep the number of replicas times 50
  under the server's connection limit, or lower it with `DB_MAX_POOL` in `extraEnv`.
- An update replaces the replicas one at a time and starts the new one before it stops an old
  one. A stopping replica first waits `lifecycle.preStop.drainSeconds` (15 by default), while
  the ingress stops sending it requests, then has `shutdown.timeoutSeconds` (90) to stop its
  work. Kubernetes kills it after `terminationGracePeriodSeconds` (120): keep the drain plus
  the timeout below that. See [Start, stop and update](maintenance.md).
- The network policy, `networkPolicy.enabled`, works only on clusters whose network plugin
  enforces network policies. HTTP stays open to every source: `networkPolicy.httpFrom`
  narrows it, for example to the ingress controller's namespace.

## Next steps

- [Sign-in and identity providers](authentication.md): Keycloak and FusionAuth, invitations.
- [Secure a deployment](security.md): what to check before people use the runtime.
- [Start, stop and update](maintenance.md): updating the release to a new version.
