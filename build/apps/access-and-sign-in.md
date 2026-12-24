# Control who opens an app

Each app declares in its manifest who may open it: anyone, any signed-in user, or your
organisation's users, optionally only those holding some roles. This page shows how to
declare it, what a visitor sees when they may not open the app, how a public app offers
sign-in, and how to bring your customers in.

## Before you begin

- An app: see [Web apps in a project](README.md).
- The two kinds of users and the four scopes: see [How Codenotch
  works](../../introduction/how-it-works.md#users-and-access).

## Declare who may open an app

Add an `auth` block to the app manifest. For an app only managers may open,
`apps/approvals.manifest.json`:

```json
{
    "app": { "name": "approvals" },
    "html": { "title": "Approvals" },
    "auth": { "scope": "internal", "roles": ["Manager"] }
}
```

`scope` says who may open the app:

| `scope` | Who may open the app |
| --- | --- |
| `public`, or no `auth` block | Anyone, signed in or not |
| `external` | Any signed-in user: your staff and your customers |
| `internal` | Your organisation's users only |

`roles` narrows `external` and `internal`: the user must hold one of the listed roles on this
project, and any one of them is enough. Each role must be one of the `roles` of
`manifest.json`, or `Admin`, which every project has. With `public`, `roles` is not
checked.

- **The runtime reads only `auth`.** Never write the access under `app`, as `app.scope` or
  `app.roles`: the app would be open to anyone. `cn validate` reports it.
- **A deployment checks the block.** An unknown scope, such as `system`, or a key other than
  `scope` and `roles` refuses the deployment and names the file.
- **The rule changes with the next deployment.** After you change `auth`, run
  `cn project refresh`.

`cn validate` checks the block before you deploy, along with the roles it names:

```bash
cn validate apps/approvals.manifest.json
```

```text
/Users/ada/expenses/apps/approvals.manifest.json(4,15): error app/auth: Invalid scope 'staff', expected one of: public, external, internal. (at 'auth.scope')
/Users/ada/expenses/apps/approvals.manifest.json(4,43): error app/unknown-role: The role 'Manger' is not a role of the project, declare it in the 'roles' of manifest.json. (at 'auth.roles[0]')
```

## What a visitor sees

- **A visitor who is not signed in** is sent to the sign-in page, then back to the page they
  asked for, with its path and its query. The part after `#` never reaches the runtime, so it
  is lost: a link into a protected app, such as one you send by email, carries its state in
  the path or the query, `/expenses/approvals/42` or `/expenses/?expense=42`, not in
  `/expenses/#/approvals/42`.
- **A signed-in user who may not open the app** gets an `Access denied` page that says what
  they lack:

```text
You are signed in, but your account does not have the internal scope with the role Manager required by this application.
Ask an administrator to grant you access, then sign in again (roles are read when you sign in).
```

- **A suspended user** stays signed in and gets an `Account suspended` page, with the reason
  the administrator gave, on every app that is not public. A public app opens to them as to a
  visitor.

An administrator gives roles and suspends users in the portal: see [Users, roles and
invitations](../../portal/users.md).

## The page is protected, not the data

The `auth` block protects the app's page. The files of the app, its scripts, styles and
images, are served to anyone who asks: browsers fetch icons and the files of an installed app
without the user's session. A package never carries a secret, so they hold nothing to
protect.

The data behind the page is protected by the processes and tables themselves. An internal app
that starts a `public` process leaves that process open to everyone, page or not. Give each
process an [`auth`](../processes/README.md) and each table an [access
policy](../data/access-policies.md) at least as strict as the apps that use them.

Inside the page, `cn.getLoggedUser()` tells you who is there and which roles they hold, to
adapt what the page shows. See [Build a React app](react.md#know-who-is-signed-in).

## Offer sign-in from a public app

A public app can welcome visitors and signed-in users alike. The runtime writes a sign-in link
into the page, `codenotch.auth.loginUrl`: the sign-in page, with the way back to the current
page.

```tsx
// apps/components/sign-in-link.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

export function SignInLink() {
    const cn = useCodenotch();
    const auth = globalThis.codenotch?.auth as { loginUrl: string } | undefined;

    if (cn.getLoggedUser() || !auth) {
        return null;
    }
    return <a href={auth.loginUrl}>Sign in</a>;
}
```

The link exists only in a page the runtime serves, not under `cn react dev`.

A link to `/logout` signs the user out. Add `redirectUrl` to bring them back to a page of the
runtime, such as `/logout?redirectUrl=%2Fexpenses%2F`. The runtime follows a `redirectUrl` only
to its own pages and to the web origins its operator allows: without one, or with another
address, the user lands on the portal. The runtime's OpenAPI document, `/openapi/v1.json`,
describes `/login` and `/logout` with their parameters.

## Your staff and your customers

The runtime knows two kinds of users:

- **Internal users** are your organisation's staff. An administrator creates them in the
  portal, gives them roles on each project, and invites them.
- **External users** are your customers and partners. A person who signs in for the first time
  and matches no user of the runtime becomes an external user, without roles.

> [!IMPORTANT]
> An `external` app is open to anyone who can create an account with your identity provider.
> What each customer may read is decided by your tables: give them [row-level
> access](../data/access-policies.md) so that a customer sees only their own rows.

To bring someone straight into your app, create the user in the portal, then invite them and
choose the app under **Redirect after acceptance**: once their account is ready, they land in
the app, signed in. The list offers the apps of the projects that are ready, **Another
address**, and **This portal** for an internal user. For an external user, it offers **No
redirect** instead of the portal, and leaves out the apps whose scope is `internal`. See [Users,
roles and invitations](../../portal/users.md).

A process can create the user and the invitation too, with `ctx.users`, and send the link with
an email of your own: see [Manage users from a process](../processes/users.md).

The identity provider, and how people sign in, is the operator's choice: see [Sign-in and
identity providers](../../operate/authentication.md).

## Try it on your machine

The local runtime signs you in without a password. Its sign-in page offers:

- **admin@example.com**, an internal user and the administrator of the runtime. When a
  project is first installed, it gets the project's `Admin` role;
- **user@example.com**, an external user;
- any other email, under **Another user, by email**. The email of an existing user signs you in
  as that user, with their roles. An email no user has creates an external user, without
  roles.

To try an app that requires a role, give that role to admin@example.com in the portal's
**Users** page, then open the app again.

To try it as someone else, create an internal user with the role, then sign in with their
email under **Another user, by email**:

```bash
cn project users add ana@example.com --roles Manager --name "Ana Lima"
```

To try it as a customer, type an email no user has. To switch users, open `/logout`, or use a
private window of your browser.

## Next steps

- [Build a React app](react.md): adapt the page to the signed-in user.
- [Control who can read your data](../data/access-policies.md): access policies and row-level
  access.
- [Manifest reference](../../reference/manifest.md#app-manifest): every key of an app manifest.
