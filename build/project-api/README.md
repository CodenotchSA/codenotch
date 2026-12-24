# Expose an API

A process with an `api` trigger answers an HTTP route of your project, under `/<uri>/api`.
This page shows a first endpoint, where your project's API answers, who may call it, and where
the runtime publishes its OpenAPI description.

## Before you begin

- [What a process is](../processes/README.md).
- The examples of this section use the `Expense` table of the
  [tutorial](../../tutorials/store-data.md), in a project named `expenses`.

## Your first endpoint

Create the file `processes/get-expense.process.ts`:

```ts
// processes/get-expense.process.ts
import { api, process } from '@codenotch/process';
import { Expense, type IExpense } from '../tables/expense.table';

export const getExpense = process({
    id: 'GetExpense',
    description: 'Returns one expense',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/expenses/{id:guid}'),
    run: async (ctx, input: { id: string }): Promise<IExpense> => {
        return await ctx.table(Expense).require(input.id);
    },
});
```

- `api.get('/expenses/{id:guid}')` makes the process answer `GET /expenses/api/expenses/<id>`.
  `{id:guid}` is a path parameter: its value arrives as `input.id`. See [Routes](routes.md).
- What `run` returns is the answer: `200`, with the expense as JSON. When no expense has this
  id, `require()` throws and the caller gets `404`. See [Requests, responses and
  errors](requests-and-responses.md).
- `kind: 'ephemeral'` runs the process at once, without recording its steps: the right choice
  for an endpoint that only reads. See [Ephemeral processes](../processes/ephemeral-processes.md).
- `auth: { scope: 'internal' }` lets your organisation's users call it, and nobody else.

Deploy the process and call it. On your local runtime, `cn runtime token` prints a session
token of the administrator:

```bash
cn project refresh
curl -H "Authorization: Bearer $(cn runtime token)" http://127.0.0.1:5005/expenses/api/expenses/<expense-id>
```

`<expense-id>` is the `Id` of a row: `cn project data Expense` lists them. The runtime answers
the row as JSON.

## Where your API answers

A project has two names. Its **name** identifies it on the runtime; its **uri** is the first
segment of its addresses. Both come from the manifest, but the person who installs the
project may choose others, and an administrator can change the uri later.

| What | Answers under | For the project `expenses` |
| --- | --- | --- |
| The project's routes | the uri | `/expenses/api/…` |
| Its OpenAPI description | the uri | `/expenses/openapi` |
| Its MCP endpoint for AI agents | the uri | `/expenses/mcp` |
| The administration of the project in the platform API | the name | `/expenses/project/…` |
| The targets of API token scopes | the name | `process:GetExpense@expenses:start` |

Each address answers under one of the two only: the other gives `404`. Never write the name
or the uri in your code: a process reads `ctx.project.uri`, and builds absolute links from
`ctx.project.baseUrl`, such as `https://codenotch.example.com/expenses`.

## Who may call it

The `auth` of the process decides for every route it answers:

| `auth.scope` | Who may call |
| --- | --- |
| `public` | Anyone, without credentials |
| `external` | Any signed-in user, and any API token |
| `internal` | Your organisation's users, and API tokens of service accounts or of internal users |

`roles` narrows `external` and `internal`: the caller must hold one of the listed roles on the
project. A process with a route must declare its `auth`, or the deployment fails:

```text
process 'GetExpense': an api route is called by people and the process declares no auth — say who may call it, e.g. auth: { scope: 'internal' }
```

A process starts only through the triggers it lists. A process whose only triggers are routes
runs for a request and nothing else: the platform API's start endpoint answers `404` for it,
and `ctx.call` refuses it, unless the process also lists `call()`. See [Start a process:
triggers](../processes/triggers.md).

A request says who calls in one of three ways:

- **A page of one of your apps** sends the session of the signed-in person. Nothing to do.
- **A script, a partner system or a device** sends an API token:
  `Authorization: Bearer CN_…`. The token must also hold a scope that covers the process, such
  as `process:GetExpense@expenses:start`. See [Authenticate with API
  tokens](../../platform-api/api-tokens.md).
- **A request without credentials** is anonymous and reaches the `public` routes only.

A route that is not public answers `401` to a request without valid credentials, and `403`
to a caller it identifies and refuses. A suspended user, or an API token of one, reaches the
`public` routes as an anonymous request, and any other route answers `403` with `Your account
is suspended`, followed by the reason when there is one.

## The OpenAPI description

The runtime describes the routes of each deployed project in an OpenAPI document, at
`/<uri>/openapi`. Each route is one operation, with the process's `description` as its
summary, the process's input and output types as its parameters, body and response, and
whether it needs credentials. The document names `/<uri>/api` as its server, so a client
generator or an AI agent calls the right address. Anyone can read it, without credentials.

- In the portal, the **API** tab of the project's page shows the document and lets you try
  each route.
- `cn project openapi` prints the document the runtime serves.
- `cn watch` and `cn generate openapi` write `generated/openapi.json` from your sources. The
  runtime does not read this file: it builds its own document from what is deployed.

## In this section

- [Routes](routes.md): methods, paths and typed path parameters, how a request becomes the
  input, and the rate limit of a route.
- [Requests, responses and errors](requests-and-responses.md): headers, webhook signatures,
  answers in JSON, text or bytes, status codes and what a caller receives when a run fails.
- [Receive files](uploads.md): routes that take uploads, and what a run does with the files.
- [Call your API from another site](cors.md): pages on other domains.
- [Stream live updates](streaming.md): push changes to a page instead of polling.
- [Expose tools to AI agents](agent-tools.md): the project's own MCP endpoint.

## Next steps

- [Routes](routes.md): the paths a process can answer.
- [Authenticate with API tokens](../../platform-api/api-tokens.md): give a partner system
  access to your routes.
