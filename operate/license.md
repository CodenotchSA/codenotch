# License

Every Codenotch runtime needs a license, a development runtime included. This page explains
the two kinds of licenses, what a runtime does without one, the three ways to install one, and
how to check a license before you update the runtime.

## Before you begin

- A license file from Codenotch. Developer licenses are free: during the closed beta, the
  Codenotch team sends you one. A production license comes with your contract.
- A runtime to install it on: see [Run a development runtime](development-runtime.md) or
  [Run in production with Docker Compose](docker-compose.md).

## Kinds of licenses

A license is a signed text, usually kept in a file named `codenotch.license`. Codenotch signs
it, and the runtime checks the signature itself: an offline license never makes the runtime
call anyone.

| Kind | Runs | How you get it |
| --- | --- | --- |
| **Developer** | A development runtime only: one that signs people in with the development login (`AUTH_PROVIDER=dev`), as one runtime alone (`DEPLOYMENT_PROFILE=standalone`) | Free, from Codenotch |
| **Production** | Any runtime: development or production, alone or as a cluster | With your contract |

A developer license on a runtime that uses an identity provider, or that runs as a cluster, is
refused: the runtime stays restricted, and the License page and the log say which of the two
is the reason: `This host signs users in with another identity provider.` or `This host runs
as a cluster.` A license never changes the runtime's configuration: change the configuration,
or use a production license.

A license can also be limited:

- **To one installation.** The portal's License page shows the runtime's **Installation id**.
  A license bound to an installation is refused on any other.
- **To one version** of the runtime, major and minor. The License page shows it as `1.2.x`: the
  license covers every patch of that version, such as `1.2.0` and `1.2.3`, and no other. On
  another version, the license is refused at once, without a grace period. See [Update to
  another version](#update-to-another-version).

## Without a license: restricted mode

A runtime without a valid license starts **restricted**. These keep working: the health probes,
sign-in, the portal and its **Configuration → License** page, the platform API description at
`/openapi` and the documentation at `/docs`. Every other request, deployments included, is
answered `503` with the reason:

```json
{"error":"license.required","message":"This host has no license installed. Install one in the portal: Configuration → License (/portal/configuration/license).","contact":"Codenotch"}
```

The `cn` commands print this reason after the status, and name the command that installs a
license from the terminal: `cn runtime license set`.

| `error` | The runtime has |
| --- | --- |
| `license.required` | No license |
| `license.invalid` | A license it refuses: altered, for another installation or another version, or a developer license on a runtime it does not fit. `message` says why |
| `license.expired` | A license past its expiry date and its grace period |

At startup, a restricted runtime also writes to its log:

```text
This host is RESTRICTED: no license is installed. Install a license from the portal (Configuration > License) or set CODENOTCH_LICENSE_FILE.
```

The portal shows a banner to administrators while the license needs attention: restricted,
expiring within 30 days, in its grace period, expired or invalid.

## Install a license

Choose one of three ways. They can be combined: the runtime then uses the valid license that
expires last.

### From the portal

1. Sign in to the portal as an administrator. On a development runtime, sign in as
   **admin@example.com**.
2. Open **Configuration → License**.
3. Paste the license in the box, or click **Pick file…** and choose the file.
4. Click **Install license**.

The runtime keeps the license in its database: every replica uses it, and it survives
restarts. **Replace license** installs a new one; **Remove installed license** removes it.

On your machine, `cn runtime license set @codenotch.license` does the same from the terminal,
and `cn runtime start --license @codenotch.license` starts the local runtime and installs the
license. See [`cn runtime`](../cli/runtime.md#install-a-license).

### From a file

```dotenv
CODENOTCH_LICENSE_FILE=/license/codenotch.license
```

The runtime reads the file at startup, every hour, and when you click **Re-check now** on the
License page: to renew the license, replace the file. The Compose stack reads
`license/codenotch.license` this way: see [Run in production with Docker
Compose](docker-compose.md#step-4-add-the-license).

### From the environment

```dotenv
CODENOTCH_LICENSE=<license-text>
```

`<license-text>` is the content of the license file. Use this from a container platform's
secret: the Helm chart sets it from `secrets.license`, see [Run on
Kubernetes](kubernetes.md).

The **Sources** section of the License page shows what the runtime found in each of the three
places, and the **Current license** section which one it uses.

## Expiry and grace period

Each license has an expiry date and a grace period, both shown on the License page:

1. **Expiring.** In the last 30 days before expiry, the portal's banner says so.
2. **Grace period.** After the expiry date, everything keeps working for the days of the grace
   period, with a banner in the portal.
3. **Expired.** After the grace period, the runtime is restricted, with `license.expired`,
   until you install a new license.

Turning the machine's clock back does not bring an expired license back: the runtime
remembers the latest time it has seen.

## Check a license

`codenotch license inspect` checks a license with the executable, without a runtime:

```bash
codenotch license inspect codenotch.license
```

```text
Status:       valid
License id:   3f6c2a1e-8d4b-4c2a-9f1e-2b7d5c9a0e14
Licensee:     ACME SA
Kind:         production
Issued:       2026-09-01 08:00:00Z
Valid from:   2026-09-01 08:00:00Z
Expires:      2027-09-01 08:00:00Z (grace 14 days, until 2027-09-15 08:00:00Z)
Installation: any
Version:      1.2.x (this executable is 1.2.2)
Partner:      -
Vendor:       -
Key id:       Xq3d9Lw0aB7cK2mPz5tR8vN1yH4sJ6eF0gU2iO9kT3w
Online:       no
Schema:       1
Entitlements: {}
```

`Status` is `valid`, `expiringSoon`, `inGrace`, `expired` or `invalid`; for a refused license,
a `Rejected:` line gives the reason, such as `versionMismatch`. The command exits with code `0`
when the license is valid or expiring soon, and `1` otherwise, during the grace period too. Its
options are in [The `codenotch` executable](../reference/executable.md#license-inspect).

## Update to another version

A license pinned to a version stops working when you update the runtime to another major or
minor version. Before such an update, check your license with the executable of the new
version. With the container image, pass the license's text:

```bash
docker run --rm ghcr.io/codenotchsa/codenotch:<new-version> \
  license inspect "$(cat codenotch.license)"
```

`<new-version>` is the version you want to install. If the status is not `valid`, ask
Codenotch for a license that covers it before you update. See [Start, stop and
update](maintenance.md).

## Next steps

- [Start, stop and update](maintenance.md): updating the runtime.
- [The `codenotch` executable](../reference/executable.md): every command and option.
- [Secure a deployment](security.md): the production checks.
