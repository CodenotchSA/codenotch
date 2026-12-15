# Platform API

Every runtime has its own HTTP API, the platform API: everything the portal does, a script, a
CI pipeline or a partner system can do too. This page explains what the platform API covers,
where its complete description is, how a caller authenticates, and which family of endpoints
serves which purpose.

## Two APIs on one runtime

A runtime answers two kinds of requests. Your project's API is the one you write; the platform
API is the runtime's own.

| | Your project's API | The platform API |
| --- | --- | --- |
| What | The routes your processes declare | The runtime's endpoints: projects, runs, data, users, tokens, configuration |
| Address | `/<uri>/api/…` | From the root of the runtime: `/projects`, `/apiTokens`, `/<name>/project/…` |
| Description | `/<uri>/openapi` | `/openapi/v1.json` |
| Guide | [Your project's API](../build/project-api/README.md) | This section |

## The description of the API

The runtime describes every endpoint of the platform API in an OpenAPI document, at
`/openapi/v1.json`: the request and response of each endpoint, its status codes and the
credentials it takes, `GET /login` and `GET /logout` included, the addresses that sign a person
in and out. Anyone can read it, without credentials. This documentation does not repeat it:
read the document for the exact shape of a request.

- The portal's **API reference** page shows the document, and lets an administrator try each
  endpoint with their own session.
- On your machine, `cn runtime api` calls the API of the local runtime as its administrator,
  such as `cn runtime api /projects`. See [`cn runtime`](../cli/runtime.md).

## Authenticate

A request sends its credentials in the `Authorization` header: `Authorization: Bearer <token>`.

| Token | What it is | For |
| --- | --- | --- |
| API token, `CN_…` | A long-lived secret, limited by scopes, which an administrator can revoke | Scripts, CI pipelines, partner systems, AI agents. See [Authenticate with API tokens](api-tokens.md) |
| Session token | What the portal receives when a person signs in. It expires within hours | The portal. On your machine, `cn runtime token` prints the one of the local administrator |
| Instance token | What the start of a run returns. It opens that run and nothing else, in the `codenotch-instance-token` header | Following a run you started. See [Follow a process run](following-runs.md) |

What a caller may do depends on who it is. Most endpoints are for administrators, who hold
the portal's `Admin` role. The endpoints of users, roles and invitations also take the portal's
`Manager` role. Every internal user may manage their own API tokens and work on their tasks.
The endpoints that start runs and read data judge each caller like your project
does: by the `auth` of the process and the access policy of the table.

Some endpoints answer without credentials: the two OpenAPI documents, the start of a `public`
process, and reads of tables that a public caller may read. On those reads, an invalid or
expired session token counts as no token. An unknown or expired API token is refused
everywhere, with `401`.

## The families of endpoints

| Family | Endpoints | Token scope | Used by |
| --- | --- | --- | --- |
| Projects | `/project`, `/project/upload`, `/project/validate`, `/projects`, `/<name>/project/…` | `tenant:projects` | CI pipelines that deploy (see [Automate with CI](../build/ci.md)), the portal's **Projects** page |
| Runs | `/<uri>/processes/<process-id>/instances`, `/instances/<id>` | `process:…:start`, then the instance token | Partner systems, apps. See [Follow a process run](following-runs.md) |
| Data | `/cnql`, `/<uri>/cnql`, OData; `/<uri>/export/<datastore>?format=csv` or `json`, `/<uri>/export` for the result of a CNQL query | `table:…:read`, `document:…:read` | Reports, other systems. See [Query your data](../build/data/queries.md) |
| Records | `/<name>/datasources/<datastore>/records/<id>`: read, write or delete one record; `/<name>/datasources/<datastore>/import`: write the records of a CSV or JSON file. For a portal Admin or Dev | `tenant:projects` | The portal's **Data explorer** |
| Monitoring and signals | `/tenant/monitoring/…`, `/signals/<ref>` | `tenant:admin` | The portal's **Monitoring** page |
| Users and roles | `/users`, `/users/<id>/roles/<project>`, `/invitations` | `tenant:users` | The portal's **Users** page and its **Invitations** |
| API tokens | `/apiTokens` | `tenant:tokens` | The portal's **API tokens** page |
| User tasks | `/tasks` | `tenant:usertasks` | The portal's **Tasks** page |
| Webhooks | `/webhooks` | `signal:…:subscribe` | The portal's **Webhooks** page |
| Parameters and connectors | `/tenant/parameters`, `/<name>/project/parameters/<parameter>` | `tenant:integrations`, `tenant:projects` | The portal's **Connectors** page and the project's parameters |
| Monetization | `/tenant/credits`, `/tenant/metering`, `/tenant/subscriptions`, `/tenant/monetization/…` | `tenant:admin`, `tenant:integrations` | The portal's **Monetization** page |
| Administration | `/tenant/audit/…`, `/tenant/license`, `/tenant/configuration`, `/tenant/package-stores`, `/tenant/search`, `/tenant/retention`, `/renderings` | `tenant:admin` | The portal's **Audit trail**, **Configuration** and **Renderings** pages |
| AI agents | `/mcp` | `tenant:admin` | Coding agents. See [The MCP endpoint](mcp.md) |

## Conventions

- Bodies are JSON, with property names in camelCase. Dates are in UTC, ending with `Z`.
- Request bodies are strict: a field that the endpoint does not take is refused with `400`,
  never ignored. The answer names the field and lists the ones its object takes:
  `"scopes[0].action": ["Unknown field 'action': this object takes id, kind, target, actions, rateLimit, cost."]`.
- A refusal because of an API token answers `application/problem+json`, whose `type` names
  the case. See [When a request is refused](api-tokens.md#when-a-request-is-refused).
- The sign-in endpoints, the data endpoints and the endpoints that receive the events of
  connected services limit the requests of each client address per minute, and answer `429`
  beyond. The operator sets the limits with
  `RATE_LIMIT_AUTH_PER_MINUTE`, `RATE_LIMIT_API_PER_MINUTE` and `RATE_LIMIT_WEBHOOK_PER_MINUTE`.
  A development runtime does not limit sign-ins unless `RATE_LIMIT_AUTH_PER_MINUTE` is set. See
  [Configuration variables](../reference/configuration.md).
- Every `429` the runtime answers carries a `Retry-After` header: the number of seconds to wait
  before trying again.
- An overloaded runtime answers the start of a run `503`, with a `Retry-After` header, and
  starts nothing. See [When the runtime is
  overloaded](../operate/security.md#when-the-runtime-is-overloaded).

## Next steps

- [Authenticate with API tokens](api-tokens.md): create a token for your script.
- [Follow a process run](following-runs.md): start a run and follow it to its end.
- [Automate with CI](../build/ci.md): deploy a project from a pipeline.
