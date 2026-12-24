# Project manifest and app manifest

Every key of a project's `manifest.json` and of an app manifest, `<app>.manifest.json`: its
type, its default and what it does, with the rules a deployment checks and the messages
`cn validate` gives. For what the files of a project are, see [Tour of a
project](../get-started/project-tour.md).

## Project manifest

`manifest.json` sits at the root of the project:

```json
{
    "title": "Expenses",
    "description": "Expense claims of the staff, approved by their managers.",
    "name": "expenses",
    "uid": "com.example.expenses",
    "uri": "expenses",
    "version": "0.1.0",
    "index": "index",
    "languages": ["en", "fr", "de"],
    "roles": [
        { "name": "Manager", "description": "Approves the expenses of the team." }
    ],
    "parameters": [
        { "name": "supportEmail", "type": "string", "default": "help@example.com", "clientVisible": true },
        { "name": "mailer", "type": "connector", "kind": "email", "required": true }
    ],
    "permissions": [
        { "name": "users.read", "description": "The approval page lists the managers of the team.", "optional": true }
    ],
    "cors": ["https://intranet.example.com"],
    "mcp": { "instructions": "Amounts are in Swiss francs. An expense is Submitted, then Approved or Rejected." }
}
```

The manifest is strict: a key this page does not list fails the deployment, and `cn validate`
names the key you most likely meant. Keys are compared ignoring case. `$schema` is accepted
anywhere, for editors, and ignored.

| Key | Type | Required | Default | What it is |
| --- | --- | --- | --- | --- |
| `title` | string | Yes | | The name people read, in the portal |
| `description` | string | No | | What the project does, in a sentence or two. The portal shows it under the title of the project's page, on the install page and on the project's card in a package store |
| `name` | string | Yes | | The name the project is installed under: the database schema of its tables, the prefix of its signals, the first segment of its administration endpoints. See [Names](#names) |
| `uid` | string | Yes | | The identity of the project, wherever and under whatever name it is installed. See [Names](#names) |
| `uri` | string | Yes | | The first segment of the addresses of its apps and its API: `/<uri>/…`. See [Names](#names) |
| `version` | string | Yes | | The version of the project. `cn project bump` raises it |
| `index` | string | No | The app named `index`, else the first app by name | The `app.name` of the app that `/<uri>/` redirects to |
| `languages` | string[] | No | `["en"]` | The languages of the apps and of the [translation files](../build/apps/translations.md). An app starts in the first one |
| `roles` | object[] | No | `Admin` | The roles of the project. See [`roles`](#roles) |
| `parameters` | object[] | No | `[]` | The values each deployment provides. See [`parameters`](#parameters) |
| `permissions` | object[] | No | `[]` | What the project needs from the runtime beyond its own data, accepted when it is installed. See [`permissions`](#permissions) |
| `cors` | `"any"`, string[] or `false` | No | `false` | The default answer of the project's API routes to pages of other sites. See [`cors`](#cors) |
| `mcp` | object | No | | What the project's MCP endpoint tells its clients. See [`mcp`](#mcp) |
| `dependencies` | string[] | No | `[]` | The `uid`s of the projects this one works with. Informational: nothing reads them. Each must follow the `uid` rule |

### Names

| Key | Rule | Examples |
| --- | --- | --- |
| `name` | Lowercase letters, digits and `_`, starting with a letter, at most 63 characters | `expenses`, `expense_claims` |
| `uri` | Lowercase letters, digits and `-`, starting with a letter, not ending with `-`, at most 63 characters | `expenses`, `expense-claims` |
| `uid` | Three segments separated by `.`, each made of lowercase letters and digits and starting with a letter | `com.example.expenses` |

- **Reserved segments.** Neither `name` nor `uri` can be one of the segments the runtime answers
  itself, compared ignoring case: `_auth`, `_fake`, `.well-known`, `apitokens`, `app`, `assistant`,
  `cnql`, `connector-events`, `debug`, `docs`, `export`, `file-links`, `files`, `health`, `import`,
  `instances`, `invitation-links`, `invitations`, `is_authenticated`, `login`, `logout`, `mcp`,
  `notifications`, `oauth2`, `openapi`, `openapi.json`, `packages`, `portal`, `project`,
  `projects`, `renderings`, `signals`, `task-links`, `tasks`, `tenant`, `users`, `webhooks`.
- **One project per segment.** A `uri` cannot be the `uri` or the `name` of another installed
  project. A `name` holds one project: deploying a project of another `uid` under it is
  refused.
- **`name` and `uri` are proposals.** The first installation uses them unless the person who
  installs chooses others: `cn project deploy --uri <uri>` installs under another uri. The
  `name` stays for the life of the installation; the `uri` can change later, with
  `cn project uri`. Code never writes either: a process reads `ctx.project.uri`, an app
  `cn.env.uri`.
- **`cn project new`** derives them from `--name`, or from the folder name: `_` in the `name`
  where it has a `-`, and `-` in the `uri`. `--uid` sets the `uid`, `com.codenotch.` and the
  `name` without its `_` by default, and `--lang` the `languages`, `en` by default.

### `roles`

Each entry declares one role of the project, which the `auth` of processes and apps and the
access policies of tables can require.

| Key | Type | Required | What it is |
| --- | --- | --- | --- |
| `name` | string | Yes | The name of the role, such as `Manager` |
| `description` | string | No | What the role is for, shown in the portal |

Every project has the role `Admin`: the compile adds it when the manifest does not declare it.

### `parameters`

Each entry declares one [parameter](../build/integrations/parameters.md): a value, a secret or
a connector that each deployment provides.

| Key | Type | Required | Default | What it is |
| --- | --- | --- | --- | --- |
| `name` | string | Yes | | Unique in the project, ignoring case. Processes read the value as `ctx.params.<name>` |
| `type` | string | Yes | | `string`, `number`, `boolean`, `secret` or `connector` |
| `required` | boolean | No | `false` | A required parameter with neither a value nor a `default` blocks the deployment |
| `description` | string | No | | Shown in the portal next to the value to set |
| `default` | string, number or boolean | No | | The value while none is set, required or not. Refused on `secret` and `connector` |
| `clientVisible` | boolean | No | `false` | Gives the value to the project's apps, as `cn.params.<name>`. Refused on `secret` and `connector` |
| `kind` | string | On `connector` | | The kind of connector: `payment`, `email`, `sms`, `chat`, `objectStorage`, `fileTransfer`, `database`, `llm`, `decision`, `signingKey`, `http`, `git` or `command`. Refused on the other types |
| `requires` | string[] | No | | The capabilities the bound connector must offer, checked when it is bound and at each deployment. Only on `connector` |

The capabilities `requires` can name, by kind:

| Kind | Capabilities |
| --- | --- |
| `payment` | `openAmount`, `partialRefunds`, `savedPaymentMethods`, `hostedCustomerPortal`, `webhookEvents`, `merchantOfRecord` |
| `email` | `attachments` |
| `sms` | `senderId` |
| `chat` | `channelOverride` |
| `objectStorage` | `presignedUrls` |
| `database` | `schemaDiscovery` |
| `llm` | `structuredOutput`, `imageInput`, `pdfInput`, `toolUse`, `embeddings`, `webSearch`, `webFetch`, `codeExecution`, `reasoningEffort` |
| `decision` | `imageInput` |

### `permissions`

Each entry declares one permission the project needs beyond its own data: to read and manage
the users of the runtime, and the roles they hold. Whoever installs the project accepts them,
and the runtime grants them to the installed project: see [Accept the project's
permissions](../build/deploy.md#accept-the-projects-permissions).

| Key | Type | Required | Default | What it is |
| --- | --- | --- | --- | --- |
| `name` | string | Yes | | One of the permissions below, written exactly. Each is declared once |
| `description` | string | No | | Why the project needs it, shown to the administrator who accepts it |
| `optional` | boolean | No | `false` | `true` when the project works without it. A required permission that is not accepted refuses the deployment; an optional one never does |

| Permission | What it allows |
| --- | --- |
| `users.read` | Read every user of the runtime, internal or external |
| `users.write` | Create, change and suspend users, and invite them. Never their roles |
| `users.delete` | Delete a user |
| `roles.projects` | Give a user roles on another project |
| `roles.portal` | Give a user roles on the portal, `Admin` included |

A project gives and reads the roles of its own project without a permission. A process uses
the permissions through `ctx.users`, and a call the project holds no permission for fails with
`permission.denied`: see [Manage users from a process](../build/processes/users.md).

### `cors`

The default answer of the project's API routes to a page of another site. A route's own `cors`
wins over it. See [Call your API from another site](../build/project-api/cors.md).

| Value | Meaning |
| --- | --- |
| `"any"` | Every origin |
| A list | Only these origins. Each entry is a full origin (`https://shop.example.com`), a bare host (`shop.example.com`) or a wildcard (`*.example.com`) |
| `false`, or no `cors` | The runtime's own list of allowed origins |

What `cors` opens never carries credentials: the browser sends no cookie with such a request.
`"*"` and an empty list are refused: write `"any"`, or name the origins.

### `mcp`

| Key | Type | What it is |
| --- | --- | --- |
| `instructions` | string | The text every client of the project's MCP endpoint, `/<uri>/mcp`, receives once per session: what the project is, its units, the meaning of its status values. At most 8000 characters |

Without `mcp`, the endpoint still serves the tools the processes declare. See [Expose tools to
AI agents](../build/project-api/agent-tools.md).

### Keys the CLI writes

The compile writes four more keys into the manifest of the package, from your sources: `apps`,
`processes`, `activities` and `templates`. Never write them in your `manifest.json`: the CLI
finds your apps, processes, activities and templates on its own. Each `file` in them is a path
inside the package, from its root: a deployment refuses an absolute path, a drive or a path
with `..`. An app's `file` must name its `index.html` in a folder of its own, such as
`web/index.html`: the runtime serves that folder to anyone, so a deployment refuses an
`index.html` at the root of the package.

## App manifest

An app manifest, `<file>.manifest.json`, sits next to the app's component, `<file>.tsx`. The
package carries it with the app's bundle.

```json
{
    "app": { "name": "approvals", "displayName": "Approvals", "description": "Approve the expenses of your team", "logoURL": "assets/logo.svg" },
    "auth": { "scope": "internal", "roles": ["Manager"] },
    "html": { "title": "Expenses: approvals" },
    "pwa": {
        "start_url": "./",
        "display": "standalone",
        "icons": [{ "src": "assets/logo.svg", "sizes": "any", "type": "image/svg+xml" }]
    }
}
```

A deployment checks the `auth` block and refuses the package when it is invalid. It ignores a
key it does not know; `cn validate` warns about it, since it is most likely a typo.

| Key | Type | What it is |
| --- | --- | --- |
| `app` | object | The app's name, description and icon. See [`app`](#app) |
| `auth` | object | Who may open the app. Without it, anyone may. See [`auth`](#auth) |
| `html` | object | The title and the meta tags of the page. See [`html`](#html) |
| `pwa` | object | What makes the app installable. See [`pwa`](#pwa) |

### `app`

| Key | Type | Required | Default | What it is |
| --- | --- | --- | --- | --- |
| `name` | string | Yes | | The name of the app, and the segment of its address: `/<uri>/<name>/`. Unique in the project, and never `mcp`, `export`, `live` or `rooms` |
| `displayName` | string | No | The `name`, with spaces for `-` and `_` and a capital first letter: `sales-desk` shows as `Sales desk` | The name people read: on the portal, in the title of the page when `html` gives none, and for the installed app when `pwa` gives none. Without it, the portal calls the app a project's address opens by the project's name |
| `description` | string | No | | Shown with the app on the project's page of the portal and by `cn runtime apps` |
| `logoURL` | string | No | The smallest of the `pwa` icons | The icon of the browser tab: a file of the project, looked for next to the app manifest, then from the project's root, or an `http:`, `https:` or `data:` address |

### `auth`

| Key | Type | Required | What it is |
| --- | --- | --- | --- |
| `scope` | string | Yes | `public` (anyone), `external` (any signed-in user) or `internal` (your organisation's users) |
| `roles` | string[] | No | With `external` and `internal`, the user must hold one of these roles on the project. Each must be a role of `manifest.json`, or `Admin` |

The block takes no other key. See [Control who opens an
app](../build/apps/access-and-sign-in.md).

### `html`

| Key | Type | Default | What it is |
| --- | --- | --- | --- |
| `title` | string | The app's `displayName`, else its `name` | The title of the page |
| `description` | string | | The `description` meta tag |
| `author` | string | | The `author` meta tag |
| `keywords` | string | | The `keywords` meta tag |
| `charset` | string | `UTF-8` | The `charset` meta tag. The runtime always serves the page as UTF-8: another value warns |

### `pwa`

The `pwa` section is the app's [web app
manifest](https://developer.mozilla.org/en-US/docs/Web/Manifest). The build writes it into the
app as `manifest.webmanifest`, with the default below for a key you leave out, and adds a
service worker to the app. The runtime serves the file at `/<uri>/<app>/manifest.webmanifest`.
See [Make an app installable](../build/apps/installable-apps.md).

| Key | Type | Default | What it is |
| --- | --- | --- | --- |
| `name` | string | The app's `displayName`, else its name | The name of the installed app |
| `short_name` | string | The app's `displayName`, else its name | The name under its icon, where space is short |
| `description` | string | | What the app does |
| `start_url` | string | `./` | Where the installed app opens. `./` is the app's own address |
| `scope` | string | `./` | The addresses that belong to the installed app |
| `display` | string | `standalone` | `fullscreen`, `standalone`, `minimal-ui` or `browser` |
| `display_override` | string[] | | Display modes to try first: the values of `display`, `window-controls-overlay` and `tabbed` |
| `orientation` | string | | The orientation of the screen, such as `portrait` |
| `theme_color` | string | | The color of the window's title bar, also set as the page's `theme-color`. A CSS color: `#2563eb`, `rgb(37, 99, 235)` or `white` |
| `background_color` | string | | The color shown while the app starts. A CSS color |
| `icons` | object[] | | The icons of the installed app. See below |
| `lang` | string | | The language of the app: one of the project's `languages`, or a regional variant of one, such as `fr-CH` |
| `dir` | string | | The direction of the text: `ltr`, `rtl` or `auto` |

The section also accepts `id`, `categories`, `screenshots`, `shortcuts`,
`prefer_related_applications`, `related_applications`, `launch_handler`, `protocol_handlers`,
`share_target`, `file_handlers`, `handle_links` and `iarc_rating_id`, which go to the browser as
written.

Each entry of `icons`:

| Key | Type | What it is |
| --- | --- | --- |
| `src` | string | A file of the project, written from the folder of the app manifest or from the project's root, without `..`, such as `assets/logo192.png`; or an `https:` or `data:` address. A PNG, JPEG, SVG, ICO, WebP or GIF image |
| `sizes` | string | `WIDTHxHEIGHT`, such as `192x192`, several separated by spaces, or `any` for an SVG |
| `type` | string | The media type of the file, such as `image/png` |
| `purpose` | string | How the browser may use the icon, such as `maskable` |

Browsers offer to install an app only when its icons include a 192×192 and a 512×512 icon, or
an icon of sizes `any`.

## What `cn validate` reports

`cn validate` checks the manifests before a deployment does. It prints one line per message,
with the file, the line and the column, the severity and a code, and exits with code 1 when it
finds an error. With `--json`, each message is an object with its `severity`, `code`, `target`
key and `line`.

In `manifest.json`:

| Code | Severity | What it reports |
| --- | --- | --- |
| `manifest/unknown-key` | error | A key the manifest does not take, with the closest one that exists |
| `manifest/name` | error | A missing `name`, or a `name`, `uri` or `uid` outside its rule or reserved |
| `manifest/version` | error | A missing `version` |
| `manifest/cors` | error | A `cors` value the deployment refuses |
| `manifest/parameter` | error | A `secret` or `connector` parameter marked `clientVisible`, a `connector` without a `kind` or with an unknown one |
| `manifest/permission` | error | A permission whose `name` is not one of the five, or a permission declared twice |

`cn validate` also checks what the manifests declare in the sources, such as tables, document
stores and signal names, and reports what a deployment would refuse: see [`cn
validate`](../cli/other-commands.md#cn-validate).

In an app manifest:

| Code | Severity | What it reports |
| --- | --- | --- |
| | error | No component of the same name next to the manifest, or no `app.name` |
| `app/auth` | error | An `auth` block that is not an object, or without a valid `scope`, with another key, or with `roles` that are not a list of names |
| `app/auth-moved` | error | `app.scope` or `app.roles`, which the runtime does not read: the app would be open to anyone |
| `app/unknown-role` | error | A role of `auth.roles` that the project does not declare |
| `app/unknown-language` | error | A `pwa.lang` that is not a language of the project |
| `app/file-not-found` | error | A `logoURL` or an icon that is not a file of the project |
| `app/unknown-key` | warning | A key an app manifest does not take: it is ignored |
| `app/image-format` | warning | An icon that is not in an image format browsers show |
| `app/icon-type` | warning | An icon whose `type` does not match its file |
| `app/pwa-icons` | warning | No 192×192 and 512×512 icons, nor one of sizes `any`: browsers will not offer to install the app |
| `app/icon-sizes` | warning | `sizes` that browsers do not understand |
| `app/pwa-display` | warning | A `display` or `display_override` value that browsers do not understand |
| `app/color` | warning | A `theme_color` or `background_color` that is not a color |
| `app/charset` | warning | A `charset` other than UTF-8 |

`cn validate` checks the translation files too: see [Translate your
project](../build/apps/translations.md#check-the-translation-files).
