# Users, roles and invitations

The **Users** page of the portal is where you bring people in and decide what they may do: you
create a user, give them roles, and send them an invitation that links the user to an account
at your identity provider. This guide covers each step, and the roles of the portal itself.

## Before you begin

- The **Admin** or the **Manager** role on the portal.
- On a production runtime, an identity provider set up by the operator. See [Sign-in and
  identity providers](../operate/authentication.md).
- To send invitations by email or SMS, an email or SMS connector. See [Connectors, parameters
  and hosted files](connectors.md).

## Users and roles

A user is **Internal**, a member of your organisation, or **External**, such as a customer or a
partner. Only internal users hold roles and open the portal. See [How Codenotch
works](../introduction/how-it-works.md#users-and-access).

An internal user holds roles per project, the ones its manifest declares, such as `Manager`,
and roles of the portal itself:

| Portal role | What it gives |
| --- | --- |
| **Admin** | Administers the runtime: every page of the portal, and the **Dev tools** on a development runtime. On a project, only the project's roles count |
| **Manager** | Manages the users: **Home**, **Tasks**, **Users** and **My API tokens**. On a project, only the project's roles count |

A portal role and a project role of the same name are two roles: the portal role **Manager**
gives nothing on a project, and a project's `Manager` role gives nothing on the portal.

The **Admin** role gives nothing on a project: what an administrator reads of a project's data,
and which of its processes they may run, depends on the roles they hold on that project, as for
any internal user. To work with a project, give yourself one of its roles, on your own user
page; the audit trail records it like any other change. On a development runtime,
`admin@example.com` gets the project's `Admin` role the first time a project is installed.

The **Manager** role is for the person who manages your team's access without operating the
runtime. A Manager creates, changes, invites, suspends and deletes users, and gives them roles on
projects, any role of any project, themselves included. The audit trail records it. The roles
of the portal stay an administrator's:

- A Manager gives no portal role: its switches are off for them.
- A Manager does not change, invite, suspend or delete a user who holds a portal role. They
  still open that user's page and give them roles on projects.
- A Manager does not see a user's last sign-in, and deletes ended invitations one at a time, on
  the user's page.

Take care with a project granted the `roles.portal` permission: its processes can give portal
roles, **Admin** included, and a Manager gives that project's roles like any other's. See
[Install and manage projects](projects.md#permissions).

## The Users page

**Users** lists everyone, filtered by **Name or email**: their **Name**, **Email** and **Type**.
A user who has no account yet shows **Invite**, or **Invite again** when an invitation is
pending. **My profile** opens your own page, **Invitations** lists every invitation, and
**Create user** adds one.

A user's page shows their type, their email and phone, and, for an administrator, their last
sign-in, or "Never signed in". Badges mark what is unusual: **Invited**, when an invitation is
pending, **Not linked to the identity provider**, when the user has no account yet, and
**Suspended**, also shown in the list.

## Create a user

1. On **Users**, click **Create user**.
2. Fill in what you know: **First name**, **Last name**, **Email**, **Phone**, **Language**.
   Every field is optional.
3. Choose the **User type**: **External** or **Internal**.
4. For an internal user, click the **Roles** to give, under **portal** and under each project.
   A Manager sees no **portal** roles.
5. Click **Create**.

The user's page opens. The person has no account yet: invite them.

## Invite a user

An invitation is a link that lets the person create an account at the identity provider, or
use one they already have, and links it to the user, with the user's roles.

1. Open the user's page and click **Invite**. On **Users**, **Invite** on the user's row does
   the same.
2. Choose how long the link is **Valid for**: 1, 3, 7, 14 or 30 days, 7 by default.
3. Choose the **Redirect after acceptance**: where the person goes once their account is
   ready. The list offers **This portal**, the default for an internal user, or **No
   redirect**, the default for an external user; then the apps of the ready projects, by
   project; then **Another address**, to type a path of this runtime, such as `/shop/store/`,
   or a URL on one of its declared origins. An external user cannot open the portal, and the
   list leaves out the internal apps for them.
4. Choose the **Delivery**: **Copy the link**, **Send by email**, or **Send by SMS**. Sending
   needs an email or SMS connector and the user's email or phone; with several connectors,
   choose the **Connector**.
5. Click **Invite**.

The dialog shows the **Invitation link** once: copy it, or check that it says "Sent by email to
…". The message goes out in the user's language. The link works once, and a new invitation
replaces the pending one.

The person opens the link and sees **You are invited**. They create their account, or sign in
with one they have, and the page says **Your account is ready**. With a redirect, it takes
them there after a few seconds; otherwise it offers **Open the portal** to internal users.

> [!WARNING]
> Whoever opens the link becomes this user, with their roles, whatever the email of their
> account. Send it only to the person it is for.

The **Invitations** section of the user's page lists each invitation with its status
(**Pending**, **Accepted**, **Expired**, **Revoked**), its delivery and its dates. **Revoke**
withdraws a pending one: the link then says "This invitation was withdrawn". **Delete** removes
an expired or a revoked one; an accepted one stays. The account Codenotch created at the
identity provider for a deleted invitation, and that nobody signed in with, is deleted with it,
unless a later invitation of the same user took it over.

Giving a portal role to a user who has no account yet revokes the pending invitation that a
Manager, or anyone who was not an administrator, issued for them: invite them again. An
invitation a project issued stays.

A user created without an invitation is linked at their first sign-in, through an email address
the identity provider has verified. Microsoft Entra ID does not send that verification: invite
the users of an Entra ID tenant.

### The Invitations page

**Invitations**, on **Users**, lists the invitations of every user, newest first, with their
**User**, **Status**, **Created** and **Expires** dates and **Delivery**. Filter them by status.
An administrator deletes the ended ones in one go:

1. Click **Delete ended invitations**.
2. Keep **Expired**, **Revoked** or both, and optionally pick a **Created before** date.
3. Click **Delete**.

The page says how many invitations it deleted. The accounts created for them and never used are
deleted too.

## Give or take roles

On a user's page, under **Roles**, each role is a switch: turn it on to give the role, off to
take it away. The change applies at once.

For several users at once:

1. On **Users**, tick the users. **Select all shown** ticks every user of the list.
2. Click **Roles**.
3. Choose **Give** or **Take away**, the project under **Of**, and the **Roles**. **Of** offers
   **Portal** to administrators only.
4. Click **Give to 3 users**, or **Take from 3 users**.

External users hold no role: the dialog leaves them aside and says how many.

> [!NOTE]
> The operator can name the first administrator with `CODENOTCH_ADMIN_EMAIL`. The user who signs
> in with that email gets the **Admin** role only while no user holds it. Once a user is an
> administrator, the variable grants nothing: another administrator can take the role away from
> the first one, and changing the variable makes no new administrator.

## Suspend a user

Suspend a user to block them without deleting them: they keep their account and their roles,
and get everything back when you unsuspend them.

1. Open the user's page and click **Suspend**.
2. Optionally, type the **Reason shown to the user**, 500 characters at most.
3. Click **Suspend**.

The user's page shows the **Suspended** badge and the reason; **Change** edits the reason, and
**Unsuspend** lifts the suspension.

A suspended user stays signed in, but everything that needs a signed-in user refuses them: the
portal, the apps and the routes of a project that are not public, the platform API, their API
tokens. A page says "Your account is suspended", with the reason when there is one. Public
pages and routes still open to them, as to a visitor, and the webhooks they registered stop
delivering. The suspension applies at once on the runtime where you made it, and within a
minute on the other nodes of a cluster.

- An administrator suspends any user except an administrator. To suspend an administrator,
  take away their **Admin** role first.
- A Manager suspends a user who holds no portal role.

The audit trail records `user.suspend` and `user.unsuspend`.

## Edit or delete a user

**Edit** changes a user's details and type. Once the user has an account at the identity
provider, their names, email, phone and language come from that account at every sign-in, and
the portal shows them read-only.

**Delete** removes the user, after a confirmation. An account that Codenotch created for them at
the identity provider is deleted too; an account the person created themselves stays theirs.

## Next steps

- [API tokens](api-tokens.md): give machines access, as a user or as a service account.
- [Control who can read your data](../build/data/access-policies.md): what each role of a
  project may read and write.
- [Work on tasks](tasks.md): what your staff do in the portal.
