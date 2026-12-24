# Manage users from a process

A process can read the users of the tenant, create them, invite them, suspend them, and give them roles:
for a team page, a self-service sign-up, or an onboarding flow. This page shows `ctx.users`
and `ctx.permissions`, the permissions they need, and how to send an invitation.

## Before you begin

- [What a process is](README.md).
- The users belong to the tenant, not to your project. Every call but the roles of your own
  project needs a permission that your project declares in its
  [manifest](../../reference/manifest.md) and that an administrator accepts when the project is
  [deployed](../deploy.md).

## The permissions

| Permission | What it allows |
| --- | --- |
| `users.read` | Read every user of the tenant, internal or external |
| `users.write` | Create, change and suspend users, including whether they are internal or external, and invite them. Never their roles |
| `users.delete` | Delete a user |
| `roles.projects` | Give a user roles on another project |
| `roles.portal` | Give a user roles on the portal, `Admin` included |

Giving a user the roles of your own project, and reading them, needs no permission. Declare
the permissions your processes need in the manifest:

```json
{
    "permissions": [
        { "name": "users.write", "description": "The Team page adds and invites colleagues" },
        { "name": "users.read", "description": "The Team page lists the tenant's users", "optional": true }
    ]
}
```

## Create a user and invite them

The project acts in its own name: a call depends on the permissions granted to the project,
not on the rights of the person who started the run. Decide who may start the process with
its `auth`. This process lets a manager add a colleague and sends the invitation:

```ts
// processes/add-colleague.process.ts
import { api, process } from '@codenotch/process';

export const addColleague = process({
    id: 'AddColleague',
    description: 'Adds a colleague to the team and invites them',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.post('/colleagues'),
    run: async (ctx, input: { email: string; firstname: string; lastname: string }): Promise<{ id: string }> => {
        const user = await ctx.users.create({
            email: input.email,
            firstname: input.firstname,
            lastname: input.lastname,
            internal: true,
            roles: ['Member'],
        });

        const invitation = await ctx.users.invite(user.id, { expiresInDays: 3 });
        await ctx.email().send({
            to: input.email,
            subject: 'You are invited to the team',
            text: `Join the team: ${invitation.link}`,
        });
        return { id: user.id };
    },
});
```

`ctx.users.create` creates a user without an account. `roles` gives roles of your project at
once, and `internal: true` makes the user a member of your organisation; a user is external
by default. The person gets an account in one of two ways:

- They sign in with the same email, and the runtime links their account to the user at that
  first sign-in. An identity provider that does not confirm emails cannot link a user this
  way.
- You invite them, as above.

A user tells where they stand: `hasAccount` is `true` once they signed in, `invited` is
`true` while an invitation waits for them, and `suspended` is `{ reason }` while they are
suspended, `null` otherwise.

## Send an invitation

`ctx.users.invite(id, options)` issues an invitation and answers `{ link, expiresAt }`. The
runtime sends nothing: your process sends the link, with a connector and a template of your
project.

- The link works once, until `expiresAt`: 7 days by default, 1 to 30 with `expiresInDays`.
- Whoever opens the link and signs in becomes the user. Send it only to the person it is for.
- A new invitation replaces the one still waiting: the earlier link stops working. To send an
  invitation again, call `invite` again.
- Once they accept, the invitee lands on your project. `redirectUrl` names another page: it
  must be a path of the runtime, such as `/crm/welcome`.
- A user who already has an account cannot be invited: the call fails with `users.conflict`.
- The link is part of the run's journal, like every result a process receives.

## Suspend a user

`ctx.users.suspend(id, { reason })` blocks a user without deleting them, and answers the user.
They keep their account and their roles and stay signed in, but everything that needs a
signed-in user refuses them, with the reason: the portal, the apps and routes that are not
public, their API tokens. Public pages and routes still open to them, as to a visitor.
`ctx.users.unsuspend(id)` lifts the suspension.

```ts
// processes/suspend-customer.process.ts
import { api, process, type TenantUser } from '@codenotch/process';

export const suspendCustomer = process({
    id: 'SuspendCustomer',
    description: 'Suspends a customer whose invoice is overdue',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.post('/customers/suspend'),
    run: async (ctx, input: { id: string }): Promise<TenantUser> => {
        return ctx.users.suspend(input.id, { reason: 'Your invoice is overdue. Contact billing@example.com.' });
    },
});
```

- The reason is optional, 500 characters at most. The user sees it.
- Suspending a suspended user replaces the reason.
- A user who holds the `Admin` role on the portal is never suspended: the call fails with
  `users.conflict`.
- `suspend` and `unsuspend` reach the same users as `update`.

## Every call

| Call | What it does | Needs |
| --- | --- | --- |
| `get(id)` | The user, or `null` | `users.read` |
| `search({ search, skip, limit })` | `{ items }`: the users whose first name, last name or email holds `search`. `limit` is 50 by default, 200 at most | `users.read` |
| `create(user)` | Creates a user: `email`, `firstname`, `lastname`, `phone`, `language` (`'en'` by default), `internal`, `roles` | `users.write` |
| `update(id, changes)` | Changes the members it names. An empty text clears one | `users.write` |
| `invite(id, { expiresInDays, redirectUrl })` | Issues an invitation | `users.write` |
| `suspend(id, { reason })`, `unsuspend(id)` | Suspends the user, or lifts the suspension, and answers the user | `users.write` |
| `delete(id)` | Deletes the user with their roles | `users.delete` |
| `getRoles(id)`, `setRoles(id, roles)` | Read or replace the roles the user holds on your project | Nothing |
| `getRoles(id, { project })` | The roles on another project, or on the portal with `'portal'` | `users.read`, or the permission that gives roles there |
| `setRoles(id, roles, { project })` | Replace the roles on another project, or on the portal with `'portal'` | `roles.projects`, or `roles.portal` for the portal |

Rules to know:

- `project` is the name of a project, or `'portal'`. Any other name fails with
  `users.invalid`.
- `setRoles` replaces every role the user holds on the project. To add one, read the roles
  with `getRoles` first.
- `update`, `invite`, `suspend` and `unsuspend` reach only the users whose roles your project could give. A user who
  holds a role on another project also takes `roles.projects`, and a user who holds a portal
  role `roles.portal`.
- The names, email, phone and language of a user who has an account come from the identity
  provider. Changing them fails with `users.conflict`.

## When a permission is not granted

The call fails with a `ProcessError` whose `code` is `permission.denied`. Its message names the
permission, such as `the project 'crm' is not granted the permission 'users.read'`. An
administrator can withdraw a permission at any time, without a new deployment.

For an optional permission, ask with `ctx.permissions.has(name)` first:

```ts
// processes/list-team.process.ts
import { api, process, type TenantUser } from '@codenotch/process';

export const listTeam = process({
    id: 'ListTeam',
    description: 'Lists the users of the tenant, when the project may read them',
    auth: { scope: 'internal' },
    trigger: api.get('/team'),
    run: async (ctx): Promise<{ users: TenantUser[] }> => {
        if (await ctx.permissions.has('users.read')) {
            const { items } = await ctx.users.search({ limit: 100 });
            return { users: items };
        }
        return { users: [] };
    },
});
```

The other codes of `ctx.users`:

| Code | When |
| --- | --- |
| `users.invalid` | An email or a phone number that is not one, a reason longer than 500 characters, or a missing argument |
| `users.conflict` | The email belongs to another user, the change touches a field the user's account owns, the user to invite already has an account, or the user to suspend holds the `Admin` role on the portal |
| `users.notFound` | No user has this id |
| `users.unavailable` | The runtime cannot invite: it has no public address to build the link on |

The audit trail records what a process does to a user, with the run that did it, and every
call refused for a permission.

## Next steps

- [Manifest reference](../../reference/manifest.md): the `permissions` key.
- [Deploy your project](../deploy.md#accept-the-projects-permissions): accept the permissions a project declares.
- [Send email](../integrations/README.md#send-an-email): send the invitation link.
