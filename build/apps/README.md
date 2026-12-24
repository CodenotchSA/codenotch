# Web apps in a project

A project brings its own user interface: web apps written in React, which the CLI builds with
the rest of the project and the runtime serves at the project's address. This page explains
what an app is made of, where the runtime serves it, how it is built, and how to work on it
with hot reload.

## What an app is

An app is two files side by side:

- a React component, `<file>.tsx`, whose default export is the page;
- its app manifest, `<file>.manifest.json`: the app's name, the title of its page, who may open
  it, and what makes it installable.

The `.tsx` file is an app only when a manifest of the same name sits next to it. The other
`.tsx` files of the project are components that the apps import. By convention apps live in
`apps/`, and a new project has one, `apps/index.tsx`.

```text
apps/
├── index.tsx              the app employees use
├── index.manifest.json
├── admin.tsx              a second app, for managers
├── admin.manifest.json
└── components/
    └── expense-list.tsx   a component both apps import
```

A project can have several apps, each with its own address, manifest and access rule. They
share the project's processes, tables, document stores and translations.

To add an app, generate its two files:

```bash
cn generate app -n admin -p apps
```

The name is also the name of the React component: letters, digits, `_` and `$`, not starting
with a digit. The generated manifest has a `pwa` section without icons, and the build warns about it: add
icons to the project, or remove that section, as [Make an app installable](installable-apps.md)
explains.

## The app manifest

```json
{
    "app": { "name": "admin", "displayName": "Approvals", "description": "Approve the expenses of your team" },
    "html": { "title": "Expenses: approvals" },
    "auth": { "scope": "internal", "roles": ["Manager"] }
}
```

| Section | What it holds |
| --- | --- |
| `app` | `name`, the name of the app and the segment of its address; `displayName`, the name people read on the portal, which also titles the page and names the installed app when `html` and `pwa` give none; `description`, shown with the app on the portal's **Home** and on the project's page of the portal; `logoURL`, the icon of the browser tab |
| `html` | The title and the meta tags of the page |
| `auth` | Who may open the app. Without it, anyone may. See [Control who opens an app](access-and-sign-in.md) |
| `pwa` | What makes the app installable. See [Make an app installable](installable-apps.md) |

`app.name` is required. Two apps of a project cannot have the same name, and no app may be
named `mcp`, `export`, `live` or `rooms`: the project answers these segments itself, with its
[MCP endpoint](../project-api/agent-tools.md), the export of its data, and the [live
updates](react.md#follow-the-changes-of-a-table) and the [rooms](rooms.md) of its pages. A
deployment refuses such an app. Every key is described in the [manifest
reference](../../reference/manifest.md#app-manifest).

## Where an app is served

The runtime serves an app at `/<uri>/<app>/`, `<uri>` being the project's uri and `<app>` the
`app.name` of its manifest. The `admin` app of a project whose uri is `expenses` is at
`http://127.0.0.1:5005/expenses/admin/` on your local runtime.

- **Any path under the app** gets the app's page, so the app can route on the client:
  `/expenses/admin/reports/2026` shows the same page, which reads the rest of the path.
- **The project's own address**, `/<uri>/`, redirects to its index app: the app the `index`
  key of `manifest.json` names, else the app named `index`, else the first app by name.
- **The files of the app**, its scripts, styles and images, are served to anyone, without the
  access check the page goes through. Never put a secret in an app.

The uri is chosen when the project is installed and can change later, so an app never writes
it in its code: `@codenotch/react` knows where the project answers. `cn runtime apps` lists the
apps of every deployed project with their address, and `cn project open` opens the index app of
the current project. Your organisation's users find the apps they may open on the **Home** page
of the [portal](../../portal/README.md).

## What the runtime gives the page

Each time it serves the page, the runtime writes into it the environment of the app: where
the runtime and the project answer, the signed-in user and their roles on the project, the
project's languages, the app's manifest, and the parameters the project shows to its apps.
`@codenotch/react` reads it for you. See [Build a React app](react.md).

## How an app is built

`cn project start`, `cn project refresh`, `cn project compile` and `cn project package` build
every app of the project with [Vite](https://vite.dev), into a static bundle that the package
carries. Each app built prints a line, with the source of the app:

```text
✓ App 'admin' built from 'apps/admin.tsx'
```

The build takes the component and everything it imports: your other components, CSS and
SCSS files, images, fonts, text files, and the npm packages of the project's `package.json`.
For Tailwind CSS, add `@tailwindcss/vite` to the project's dependencies: the build and the
dev server use it on their own. The bundle carries no source maps.

Two rules keep server code out of the browser:

- **An app imports a process, never its code.** `import { submitExpense } from
  '../processes/submit-expense.process'` gives the app a handle with the id and the types of
  the process; the code stays on the runtime. The process must be exported, with its `id`
  written as a literal. The rest of a process file is not visible to the app: keep the
  helpers an app shares with a process in another file.
- **An app never imports `@codenotch/process`.** A type import, `import type { … } from
  '@codenotch/process'`, is fine. A value import fails the build:

```text
'@codenotch/process' is server-side and cannot be used in a React app (imported by '…'). Import only its types ('import type { ... } from ...') and move the logic into a process the app calls.
```

## Work on an app with hot reload

`cn react dev` serves an app from your sources and reloads the page each time you save a
file. Deploy the project once first, so that the processes and tables the app calls exist on
the local runtime:

```bash
cn project start
cn react dev
```

The dev server opens the app at `http://localhost:5173/`. Without a name, `cn react dev` takes
the only app of the project, or asks which one; `cn react dev admin` names it. `-p` changes the
port, `--no-open` keeps the browser closed, and `-c <url>` points the app at another runtime
than the local one. `npm run dev` runs `cn react dev` too.

The app calls the processes and tables deployed on the runtime, not your sources: after you
change a process or a table, send it with `cn project refresh`.

The dev server is not the runtime, and the app behaves differently there:

| | Under `cn react dev` | Served by the runtime |
| --- | --- | --- |
| Signed-in user | None: the app calls the runtime as a visitor who is not signed in, so only `public` processes, and tables open to the `public` audience, answer | The user of the session |
| Parameters the app reads | An empty value of their type: `''`, `0` or `false` | The values set on the runtime |
| `cn.env.isProd` | `false` | `true` on a production runtime, `false` on a development one |
| Access rule of the manifest | Not applied | Applied |
| Service worker | None: the app is not installable and receives no push notifications | Generated from the `pwa` section |

To try the app as a signed-in user, with its parameters, deploy it with `cn project refresh`
and open it from the runtime.

`cn react clean` deletes the temporary folders the builds and the dev server leave in the
project's `.codenotch/` folder.

## Next steps

- [Build a React app](react.md): start processes, read tables, know who is signed in.
- [Control who opens an app](access-and-sign-in.md): scopes, roles and sign-in.
- [Exchange live messages in a room](rooms.md): let people work on a page together.
- [Manifest reference](../../reference/manifest.md#app-manifest): every key of an app manifest.
