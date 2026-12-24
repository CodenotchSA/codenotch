# Authenticate with API tokens

An API token is how a machine calls a runtime: a CI pipeline that deploys a project, a partner
system that starts a process, an AI agent, a dashboard that reads a table. This page explains
what a token acts as and what its scopes allow, how to create and use one, what a refused
request answers, and how to rotate and revoke a token.

## Before you begin

- An internal user account on the runtime. Creating a service account, or a token for someone
  else, needs the portal's `Admin` role.
- [Platform API](README.md): what the runtime's API covers.

## How a token works

A token has two parts, and a request succeeds only when both allow it:

- **An identity**: who the token acts as. Access policies, the `auth` of a process and the
  portal's roles judge it exactly as they judge a signed-in person.
- **Scopes**: what the token may touch at all, such as one process of one project.

Scopes never widen what the identity may do: a token limited to a table still reads only the
rows its identity may read.

## Create a token

In the portal, open **API tokens** (**My API tokens** for a user who is not an
administrator) and click **Create token**:

1. Under **Acts as**, choose **Me**, or, as an administrator, **A user** or **A service
   account**.
2. Give a **Name** that says who uses the token, and an **Expires** date.
3. Add **Scopes**, one by one or with a preset.
4. Click **Create**. The page shows the secret, `CN_…`, once: copy it now, it is never stored.

See [API tokens](../portal/api-tokens.md) for the rest of the page: usage, credit accounts,
roles of a service account.

On your machine, `cn runtime token --pat` creates a token that acts as the local
administrator, such as `cn runtime token --pat --name ci --projects expenses --expires 2027-01-01`.
See [`cn runtime`](../cli/runtime.md).

With the API, `POST /apiTokens` creates a token and answers `201` with `{ "id", "secret" }`:

```bash
curl -X POST https://<your-runtime>/apiTokens \
  -H "Authorization: Bearer <admin-token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Expense reports","expires":"2027-06-30","scopes":[{"kind":"table","target":"Expense@expenses","actions":["read"]}]}'
```

`<your-runtime>` is the address of the runtime. `<admin-token>` is the session token of an
administrator, or the API token of a service account with the `Admin` role and the
`tenant:tokens:write` scope: an API token bound to a user creates tokens bound to that same
user only. An administrator who leaves out `userId` creates a service account, as here; any
other user who leaves it out creates a token of their own. To give a service account roles,
add `roles`, such as `"roles": {"expenses": ["Manager"]}`. The OpenAPI document of the runtime
lists every field.

## Choose the identity

| Acts as | Created by | What it may do |
| --- | --- | --- |
| **Me** | Any internal user | What you may do: your group, your roles, your rows |
| **A user** | An administrator | What that user may do. A partner who must see only their own rows gets a token bound to their external user |
| **A service account** | An administrator | What its roles allow. A service account is an internal identity of its own, with the roles an administrator gives it on each project, when creating the token or later with `PUT /users/<token-id>/roles/<project>` |

A service account suits a machine that no person runs, such as a CI pipeline. A service
account with the `Admin` role on `portal` and the `*` scope is a master token: keep it for
automation that needs everything.

## Scopes

A scope is written `kind:target:actions`. Leaving out the actions grants every action of the
kind.

| Kind | Target | Actions | Example | Grants |
| --- | --- | --- | --- | --- |
| `process` | `<process-id>@<project>`, or `*@<project>` | `start` | `process:SubmitExpense@expenses:start` | Starting the process: by a route, the start endpoint or a tool call |
| `table` | `<table>@<project>`, or `*@<project>` | `read` | `table:Expense@expenses:read` | Reading the table. A CNQL query needs `table:*@<project>:read` |
| `document` | `<store>@<project>`, or `*@<project>` | `read` | `document:receipts@expenses:read` | Reading the document store |
| `project` | `<project>` | `*` | `project:expenses:*` | Every process, table and document store of the project |
| `signal` | A signal pattern: `expenses`, `expenses.*`, `*` | `subscribe` | `signal:expenses.*:subscribe` | Registering webhooks on those signals. See [Webhooks](../portal/webhooks.md) |
| `tenant` | An area, or `*` | `read`, `write` | `tenant:projects:write` | The platform API in one area: `read` for `GET` requests, `write` for the others |
| `*` | | | `*` | Everything |

`<project>` is the project's name, not its uri. Targets ignore letter case. A signal pattern
covers the signals under it: `expenses` covers `expenses.submitted`, not `expense`.

The `tenant` areas are:

| Area | Covers |
| --- | --- |
| `projects` | Projects: deploy, remove, parameters, processes, apps, files, reading the package stores, importing records into a table or a document store |
| `tokens` | API tokens |
| `users` | Users, their roles and invitations |
| `usertasks` | User tasks |
| `webhooks` | The webhooks of other users |
| `integrations` | The runtime's parameters and connectors, connector events, subscriptions |
| `admin` | Monitoring, signals, stored files, hosted files, credits, metering, monetization, the audit trail, the license, the configuration, the package stores' settings, the assistant and the MCP endpoint |

The portal's presets add the usual scopes for a project you pick: **Read all data**
(`table:*@<project>:read` and `document:*@<project>:read`), **Start any process**
(`process:*@<project>:start`) and **Agent on the project** (`project:<project>:*`). **Admin
automation (*)** adds `*`, for administrators.

Each scope may also carry a **rate limit**, in requests per hour, and a **cost**, in credits
per request. A token with a cost spends from the credit account it is linked to. See
[Credits](../build/monetization/credits.md).

## Use a token

Send the secret in the `Authorization` header, on the platform API and on your project's
routes alike:

```bash
curl -H "Authorization: Bearer <api-token>" https://<your-runtime>/expenses/api/expenses/<expense-id>
```

In a process, `ctx.user` is the token's identity. `ctx.user.kind` is `'user'` for a token
bound to a user, and `'serviceAccount'` for a service account, whose `id` is the token's id.

## When a request is refused

| Status | When | Message |
| --- | --- | --- |
| `401` | The token is unknown or expired | `Unknown API token`, `API token expired` |
| `403` | No scope covers the request (`out-of-scope`) | `The API token has no scope covering process:SubmitExpense@expenses:start` |
| `403` | A scope covers it, but the identity is refused (`policy-denied`) | Depends on the rule: a role, an access policy, the `auth` of a process |
| `403` | The token is bound to a suspended user (`user-suspended`) | `Your account is suspended`, followed by the reason when there is one |
| `429` | The rate limit of the scope is used up (`rate-limited`). `Retry-After` gives the seconds to wait | `The rate limit for this request has been exceeded, try again later` |
| `402` | The credit account cannot pay the cost (`credits-exhausted`) | `The API token has insufficient credit for this request, cost: 1, current credit: 0` |

The platform API answers `application/problem+json`, whose `type` is the word in brackets;
an unknown or expired token gets a bare `401`. Your project's routes, the start of a run and
the data endpoints answer the message as text.

## Rotate, change and revoke a token

- **Expiry.** A token without an expiry date never expires. From its expiry date, at 00:00
  UTC, the token answers `401`.
- **Rotate.** **Rotate** on the token's page, or `POST /apiTokens/<id>/rotate`, gives the token
  a new secret; the old one stops working at once. The identity and the scopes stay. A
  signed-in administrator rotates any token. An API token rotates only a token it could have
  created: one of its own identity, whose scopes and roles its own cover; any other answers
  `403` (`policy-denied`).
- **Change.** The token's page, or `PUT /apiTokens/<id>`, changes the name, the expiry, the
  credit account and the scopes; the identity never changes. With the API, the body replaces
  the name, the expiry and the credit account, so give the ones to keep; scopes left out stay
  as they are.
- **Revoke.** **Delete** on the token's page, or `DELETE /apiTokens/<id>`, revokes it at once
  and for good.

On your machine, `cn runtime tokens` lists, changes, rotates and revokes the tokens of the
local runtime. Tokens live in the runtime's database: a runtime started on an empty database
has none.

A token with the `tenant:tokens:write` scope may create tokens too, of its own identity only,
with scopes no wider than its own; a service account gives only roles it holds itself.

## Next steps

- [Follow a process run](following-runs.md): start a run with your token and follow it.
- [Expose tools to AI agents](../build/project-api/agent-tools.md): connect an agent with a
  token.
- [API tokens](../portal/api-tokens.md): the portal page, with usage per token.
