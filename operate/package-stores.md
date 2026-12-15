# Serve project packages from a package store

A package store is a folder, an S3 bucket or an Azure Blob container that holds compiled
project packages, each under its name and version. Your build pipeline publishes packages
there; the runtime reads them to install projects, from the portal and from the platform API.
This page sets up a store, publishes to it, and installs from it.

## Before you begin

- A runtime, and the portal's Admin role on it.
- A place for the packages that the runtime can read: a folder on its machine, an S3-compatible
  bucket or an Azure Blob Storage container.
- A pipeline that publishes your projects with `cn project publish`, or builds them with
  `cn project package`. See [Automate with CI](../build/ci.md).

## How a store works

A store holds one file per published version of a project:

```text
<prefix>/<name>/<version>.zip
```

- `<name>` is the project's name, as in its `manifest.json`, such as `crm`.
- `<version>` is an exact version, such as `2.3.0`.
- The zip is the package as `cn project package` builds it, `.codenotch/build.zip`.
- `<prefix>` is an optional folder inside the store. Anything else in the store is ignored.

The runtime only reads a store: it never writes to one. Whoever publishes writes the file
directly; `cn project publish` does it for you. Never replace a published version: publish a
fix as a new version.

A package is named by a reference:

| Reference | Means |
| --- | --- |
| `crm@2.3.0` | That exact version, from the first store that holds it |
| `crm@latest` | The highest version of `crm`, by semantic versioning, in the first store that holds the name |
| `releases:crm@2.3.0` | That version, from the store named `releases` only |

The runtime always has a store named `host`: its own file storage, under `packages/`. With
local file storage, that is the folder `data/packages` of its data folder. The other stores
come from two places, and the runtime searches them in this order:

1. The stores of `CODENOTCH_PACKAGE_STORES`, read at startup. See [Configure stores in the
   environment](#configure-stores-in-the-environment).
2. The stores added in the portal, on **Configuration → Package stores**, while the runtime
   runs. See [Add a store in the portal](#add-a-store-in-the-portal).

The `host` store comes last, unless an entry named `host` places it elsewhere in the order.

A store that cannot be read, because a secret is missing or a bucket is out of reach, says why
in the portal. A reference whose search reaches such a store fails, rather than resolving in a
later store that may hold another package of the same name.

## Add a store in the portal

1. Open **Configuration → Package stores**. The list shows every store in search order, with
   its location and how many packages it holds, or why it cannot be read. The stores of the
   environment are marked **environment**: the portal cannot change them.
2. Click **Add store**.
3. Type a **Name**: lowercase letters, digits and `-`, starting with a letter, 30 characters at
   most.
4. Choose the **Kind**, and fill its fields:

   | Kind | Fields |
   | --- | --- |
   | **Azure Blob container** | **Container**, and **Connection string or SAS URL** |
   | **S3 bucket** | **Bucket**; **Endpoint (optional)** for an S3-compatible service, **Region (optional)**, **Path-style addressing**; **Access key** and **Secret key**, or **Anonymous bucket** for a bucket anyone may read |
   | **Folder** | **Folder**, a path on the runtime's machine |

   Every kind takes a **Prefix (optional)**, a folder inside the store.
5. Click **Save**.

The credentials are kept as secrets of the store, and never shown again: when you **Edit** a
store, a credential left empty keeps the one set. The arrows move a store up or down the search
order, the `host` store too. **Remove** deletes the store and its credentials; the packages
stay in the storage.

For an Azure Blob container, **Connection string or SAS URL** takes what the Azure portal hands
out:

- the account's connection string, with its key or a `SharedAccessSignature`;
- the SAS URL of the container or of the blob service, with its `?sv=…` part.

A SAS token alone is refused, since it names no account. Reading is all the credentials need
to allow.

## Configure stores in the environment

`CODENOTCH_PACKAGE_STORES` lists stores as a JSON array, searched in order, before the stores
of the portal. The portal shows them and cannot change them. Here, an S3 bucket your pipeline
publishes to, then a folder on the runtime's machine:

```dotenv
CODENOTCH_PACKAGE_STORES=[{"name":"releases","provider":"s3","bucket":"acme-releases","region":"eu-west-1","accessKeyParameter":"releasesKey","secretKeyParameter":"releasesSecret"},{"name":"local","provider":"file","path":"/var/codenotch/packages"}]
CODENOTCH_SECRET_releasesKey=<access-key>
CODENOTCH_SECRET_releasesSecret=<secret-key>
```

`<access-key>` and `<secret-key>` are the keys of an account that may read the bucket: reading
is all the runtime needs. The document is long: `CODENOTCH_PACKAGE_STORES_FILE` names a file
that holds it instead. In the Compose stack, put these lines in `tenant.env`; in the Helm
chart, use `packageStores`.

| Field | Store | Meaning |
| --- | --- | --- |
| `name` | All | The store's name, used in references: lowercase letters, digits and `-`, starting with a letter, 30 characters at most. An entry named `host`, with no other field, places the runtime's own store in the search order |
| `provider` | All | `file`, `s3` or `azureblob` |
| `prefix` | All | Optional: a folder inside the store |
| `path` | `file` | The folder |
| `bucket` | `s3` | The bucket |
| `endpoint` | `s3` | The address of an S3-compatible service. Leave it out for Amazon S3 |
| `region` | `s3` | The bucket's region |
| `forcePathStyle` | `s3` | `true` to address the bucket in the path, as many self-hosted services expect |
| `accessKeyParameter`, `secretKeyParameter` | `s3` | The secret parameters that hold the keys. Give both, or neither for a bucket anyone may read |
| `container` | `azureblob` | The container |
| `connectionStringParameter` | `azureblob` | The secret parameter that holds the account's connection string, with its key or a `SharedAccessSignature`, or the SAS URL of the container |

A store's credentials are never in the document: each field names a secret parameter of the
runtime, which you provide with `CODENOTCH_SECRET_<name>`, as above, or on the portal's
**Configuration → Parameters** page. See [Connectors, parameters and hosted
files](../portal/connectors.md). A store added in the portal keeps its credentials itself.

When one entry has a problem, the runtime refuses the whole document and does not start. The
message names the entry and the field:

```text
The package stores do not read: CODENOTCH_PACKAGE_STORES[0].bucket: an s3 store names its bucket
```

## Publish from a pipeline

At each release of a project, raise its version with `cn project bump`, then publish it with
`cn project publish`. The command packages the project and writes it under its name and
version:

```bash
cn project publish --to s3://acme-releases
```

For an Azure Blob container, `--to` is the container's address, such as
`https://acme.blob.core.windows.net/packages`; for a folder store, its path. The publishing
account needs to create files in the store; the command takes its credentials from the
environment. A version already published with other content is refused, so a published
version never changes. See [Publish to a package store](../build/deploy.md#publish-to-a-package-store).

Another tool can write the file too, under the same layout. With the AWS CLI:

```bash
cn project package
name=$(node -p "require('./manifest.json').name")
version=$(node -p "require('./manifest.json').version")
aws s3 cp .codenotch/build.zip "s3://acme-releases/$name/$version.zip"
```

With the Azure CLI, the last line becomes:

```bash
az storage blob upload --container-name <container> --name "$name/$version.zip" \
  --file .codenotch/build.zip
```

`<container>` is the store's container. For a folder store, copy the file into
`<folder>/<name>/<version>.zip`, where `<folder>` is the store's `path`.

## See what the stores hold

The portal's **Configuration → Package stores** page lists the stores, how many packages each
holds, and why one cannot be read. `GET /packages` answers the stores in search order and every
package they hold, the newest version of each name first:

```bash
curl "https://<your-runtime>/packages" -H "Authorization: Bearer <api-token>"
```

```json
{
    "stores": [
        { "name": "releases", "location": "s3 acme-releases", "error": null },
        { "name": "local", "location": "/var/codenotch/packages", "error": null }
    ],
    "packages": [
        { "name": "crm", "version": "2.3.0", "reference": "crm@2.3.0", "store": "releases", "size": 482113, "modifiedAt": "2026-10-20T14:02:11Z" }
    ]
}
```

`<your-runtime>` is the runtime's address, and `<api-token>` an [API
token](../platform-api/api-tokens.md) with the scope `tenant:projects:read`. A store that
cannot be read gives the reason in its `error`, and the packages of the other stores still
show. `?store=<name>` lists one store only. These download a package and read its manifest,
with `latest` allowed as the version:

```text
GET /packages/<name>/<version>/package.zip
GET /packages/<name>/<version>/manifest.json
```

## Install a project from the store

From the portal: open **Projects**, click **Install project**, and choose the **Package
store** tab. With several stores, pick the **Store** to read. Each project shows as a card with
the summary of its newest version, its description included; pick the version and click
**Install**, then install it as you would an uploaded one. See [Install and manage
projects](../portal/projects.md).

From a script, with an API token that has the scope `tenant:projects:write`:

```bash
curl -X POST "https://<your-runtime>/project" \
  -H "Authorization: Bearer <api-token>" \
  -H "Content-Type: application/json" \
  -d '{"location":"store","package":"crm@2.3.0","serviceName":"crm"}'
```

`<your-runtime>` and `<api-token>` are as above. `package` is a reference; `serviceName` is the
name to install the project under.
The runtime answers `202 Accepted` and installs the project in the background. Installing a
newer version of an installed project updates it, as any deployment does.

A project that declares permissions in its manifest, such as `users.read`, installs only once
its required permissions are accepted: add `"acceptPermissions"` to the body, with the names
of the permissions you accept, or `["*"]` for every permission the manifest declares. See
[Permissions](../portal/projects.md#permissions).

## Next steps

- [Automate with CI](../build/ci.md): build and publish packages from your pipeline.
- [Install and manage projects](../portal/projects.md): install from the portal.
- [Configuration variables](../reference/configuration.md#package-stores): the variable with
  the others.
