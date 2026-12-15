# API tokens

An API token lets a machine call the runtime: a CI pipeline that installs projects, a partner
system that starts a process, an AI agent connected to a project. The **API tokens** page of the
portal creates tokens, limits what each one may reach, rotates them, and shows how they are
used. To call the runtime with a token, see [Authenticate with API
tokens](../platform-api/api-tokens.md).

## Before you begin

- An internal user account. Every internal user manages the tokens that act as them;
  administrators manage every token. See [Users, roles and invitations](users.md).

## What a token is

A token acts as an identity, chosen when you create it:

- **Me** or **A user**: the token has that user's roles, and sees the data that user sees.
- **A service account**: an identity of its own, with the roles you give it per project and on
  the portal. Only administrators create service accounts.

Its **scopes** set the ceiling: what the token may touch at all. Scopes never widen what the
identity may do: a token scoped to a table still reads only the rows its identity may read.

## Create a token

1. On **API tokens**, click **Create token**.
2. Under **Acts as**, choose **Me**, **A user** (then search the user) or **A service account**.
3. Type a **Name**, and optionally an **Expires** date. Without one, the token never expires.
4. For a service account, click the **Roles** it holds, under **portal** and under each project.
5. Add the **Scopes**: pick a project next to **Presets** and click a preset, or click **+ Add
   scope** for one scope at a time.
6. Check **Effective access**: who the token acts as, with which roles, and its scopes.
7. Click **Create**.

The **API token created** page shows the secret, `CN_…`, with an example `curl` line. It is
shown once and never stored: copy it now, and keep it in your secret store.

The presets add the usual scopes for the project you picked:

| Preset | Scopes it adds | For |
| --- | --- | --- |
| **Read all data** | `table:*@expenses:read`, `document:*@expenses:read` | A report or a sync that reads the project's data |
| **Start any process** | `process:*@expenses:start` | A system that starts the project's processes |
| **Agent on the project** | `project:expenses:*` | An AI agent on the project's MCP endpoint |
| **Admin automation (\*)** | `*` | Automating the runtime itself (administrators only) |

A service account with the **Admin** role on the portal and the `*` scope can do everything:
keep such a token for automation you trust, and give it an expiry date.

## Scopes one by one

**+ Add scope** opens a dialog. Choose the **Kind**, then what it applies to:

| Kind | What it grants | Written as |
| --- | --- | --- |
| **Process** | Starting one process of a project, or all of them with `*` | `process:SubmitExpense@expenses:start` |
| **Table** | Reading one table of a project, or all of them | `table:Expense@expenses:read` |
| **Document** | Reading one document store of a project, or all of them | `document:*@expenses:read` |
| **Project** | Everything of one project: its processes, tables and documents | `project:expenses:*` |
| **Signal** | Subscribing webhooks to the signals of a **Signal pattern**: `orders` covers every signal under it | `signal:orders:subscribe` |
| **Platform API** | Calling the platform API in one **Area**, with **read** (GET) or **write** (POST, PUT, DELETE…) | `tenant:projects:write` |
| **Everything** | Every kind, every target, every action | `*` |

The areas of the platform API are `projects`, `tokens`, `users`, `usertasks`, `webhooks`,
`integrations`, and `admin` for everything else. A CI pipeline that installs packages needs
`tenant:projects:write`.

Each scope can also have a **Rate limit**, in requests per hour, and a **Cost**, in credits per
request. Over its rate limit, a request is refused with `429`, and its `Retry-After` header
says how many seconds to wait. A rate limit of `0` refuses every request, with an hour to wait.

## Charge credits for a token

A scope with a cost spends credits from a **Credit account** on every request, and the account
must be able to pay: otherwise the request is refused with `402`. This is how you sell access to
an API. Administrators set it up:

1. Give a scope a **Cost**. The **Credit account** field appears.
2. Choose an account, or type a **New account name** and click **Create account**. Several
   tokens can share one account.
3. Save the token.

To add credits, open the token and click **Top up account**, type the **Amount** and a
**Reason**, then click **Confirm**. See [Credits](../build/monetization/credits.md).

## Rotate a token

Rotate a token when its secret may have leaked, or on a schedule:

1. Open the token and click **Rotate**.
2. Confirm: "Rotating immediately invalidates the current secret. Every integration using it
   stops working until it is updated."
3. Copy the new secret from the **Token rotated** page, and update every integration that uses
   the token.

The token keeps its name, identity, scopes and history.

## Change or delete a token

Open a token to change its **Name**, its **Expires** date, its scopes or its credit account,
then click **Save**. The identity of a token never changes: create a new token instead.

**Delete**, on the token or in the list, revokes it at once: every integration using it stops
working.

## See how a token is used

A token's page shows its prefix, the first characters of its secret, and when it was last used.
Under **Usage**:

- a bar per day of the last month: the requests the token made, and the refused ones;
- the log of its requests: the **Time**, the **Request** as `kind:target:action`, its **Cost**,
  the credits **Remaining**, the **Status** (**OK** or **Refused**) and, for a refusal, the
  **Details**.

**Example** shows a `curl` line with the token, to copy into a script.

## Your own tokens

Users other than administrators see the page as **My API tokens**. They create tokens that act
as themselves, and rotate, change and delete them the same way; the tokens never reach more than
their own roles allow.

## Next steps

- [Authenticate with API tokens](../platform-api/api-tokens.md): send a token, and the answers to
  a refused request.
- [Automate with CI](../build/ci.md): install packages from a pipeline.
- [The MCP endpoint](../platform-api/mcp.md): connect an AI agent with a token.
