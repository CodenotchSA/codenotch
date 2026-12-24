# Routes

A route is the HTTP method and the path a process answers. This page lists the forms a path
can take, how the runtime chooses the route of a request, and how the path, the query string
and the body become the input of the run.

## Before you begin

- [Expose an API](README.md): a first endpoint, and who may call it.

## Declare a route

`api` has one function per method: `api.get`, `api.post`, `api.put` and `api.delete`. Each
takes a path under `/<uri>/api`, and options for the request headers, the raw body, calls from
other sites and the number of requests the route takes (see [Requests, responses and
errors](requests-and-responses.md), [Call your API from another site](cors.md) and [Limit the
requests of a route](#limit-the-requests-of-a-route)).

A process may answer several routes, or a route and other triggers: give `trigger` an array,
such as `trigger: [api.post('/expenses'), mcp.tool('submit_expense', { … })]`.

## Path parameters

A segment in braces is a parameter. Its value arrives in the input under its name:

| Segment | Matches |
| --- | --- |
| `expenses` | That text, ignoring letter case |
| `{id}` | Any one segment |
| `{id:int}` | A 32-bit integer, such as `42` or `-7` |
| `{id:guid}` | A GUID, such as `f8b0a1e2-0c3d-4e5f-8a9b-0c1d2e3f4a5b` |
| `{id:bool}` | `true` or `false`, in any letter case |
| `{*rest}` | The rest of the path, slashes included, or nothing. Last segment only |

A route the runtime cannot read fails the deployment, with a message that names it:

- A parameter written `:id` or `[id]`:
  `route '/expenses/:id' — a path parameter is written {name}: declare '/expenses/{id}'`.
- Another constraint (`{id:alpha}`), several constraints on one parameter, an optional
  parameter (`{id?}`), a default value (`{id=1}`) or a constraint on `{*rest}`.
- A segment that mixes text and a parameter, such as `v{version}` or `{name}.{ext}`.

## Which route answers a request

The runtime sends a request to the most specific route that matches its method and its path,
whatever the order in which your processes declare them. It compares two routes segment by
segment from the left, and the first segment of a different kind decides: text first, then a
typed parameter, then a parameter, then the rest of the path.

A project that declares `/expenses/summary`, `/expenses/{id:guid}`, `/expenses/{employee}` and
`/expenses/{*rest}`, all with `api.get`, answers:

| Request | Route |
| --- | --- |
| `GET /expenses/api/expenses/summary` | `/expenses/summary` |
| `GET /expenses/api/expenses/f8b0a1e2-0c3d-4e5f-8a9b-0c1d2e3f4a5b` | `/expenses/{id:guid}` |
| `GET /expenses/api/expenses/ada` | `/expenses/{employee}` |
| `GET /expenses/api/expenses/2026/10` | `/expenses/{*rest}` |

- Letter case does not matter, in `/api` as in your routes: `GET /expenses/API/Expenses/summary`
  reaches `/expenses/summary`. A trailing slash makes no difference.
- Two routes of the same method must never match the same requests. Routes that differ only in
  their parameter names or letter case fail the deployment:
  `GET '/Expenses/{expenseId}' matches the same requests as GET '/expenses/{id}' of process 'GetExpense' — routes differing only in their parameter names or letter case are ambiguous`.
- A request that no route matches gets `404`, with
  `{"error":"no api route matches DELETE /api/expenses/summary"}`.

## How the input is built

The runtime merges the path parameters, the query string and the body into one object: the
input of the run. When a name appears in several places, the path wins over the query string,
and the query string over the body.

- The body is read as JSON, except on a `GET` request, whose body is never read. A body that
  is not a JSON object, such as an array, arrives as `input.body`.
- Path and query values are text. When the input type of the process declares a property as
  a `number` or a `boolean`, the runtime converts the text: `42` becomes a number, `true` and
  `false` become booleans. The spelling is the one of JSON: `1e3` is a number, `1,5` and `yes`
  are not.
- A query key given several times (`?tag=travel&tag=meal`) gives an array when the property is
  an array, such as `string[]`, and the values joined with a comma (`travel,meal`) otherwise.
- The body is never converted: `"42"` where a number is declared is refused.
- When the input type declares a file, a `StoredFile`, the body is `multipart/form-data`: each
  file in a part named after its key, the other parts read like the query string. See [Receive
  files](uploads.md).

For example, this route lists the expenses of one status:

```ts
// processes/list-expenses.process.ts
import { api, process } from '@codenotch/process';
import { Expense, type IExpense } from '../tables/expense.table';

export const listExpenses = process({
    id: 'ListExpenses',
    description: 'Lists the expenses of one status',
    kind: 'ephemeral',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.get('/expenses'),
    run: async (ctx, input: { status: 'Submitted' | 'Approved' | 'Rejected'; limit?: number }): Promise<IExpense[]> => {
        return await ctx.table(Expense)
            .filter((expense) => expense.Status.Equal(input.status))
            .limit(input.limit ?? 20)
            .run();
    },
});
```

`GET /expenses/api/expenses?status=Submitted&limit=5` starts a run with the input
`{ "status": "Submitted", "limit": 5 }`, where `limit` is a number.

The runtime checks the input against the input type before the run starts. An input that does
not fit is refused with `400`, and no run exists:

```json
{
    "error": "the input does not fit the declared input type of the process",
    "code": "process.invalidInput",
    "details": { "violations": ["/limit: expected number, got string \"five\""] }
}
```

Each violation names the property with a JSON pointer. A property that the type does not
declare passes. The check follows TypeScript: `null` fits a property typed `T | null`, optional
or not, such as `companyId?: string | null`, and any value fits a property typed `unknown` or
`any`. A process without an input type takes any input, path and query values as text.

## Limit the requests of a route

A route that calls a service with a quota of its own, or that does costly work, can cap the
requests it takes with `rateLimit`. This route reads exchange rates from a service that allows
ten requests a minute:

```ts
// processes/exchange-rate.process.ts
import { api, process } from '@codenotch/process';

export const exchangeRate = process({
    id: 'ExchangeRate',
    description: 'The rate of a currency against the Swiss franc',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/rates/{currency}', { rateLimit: { requests: 10, per: 'minute' } }),
    run: async (ctx, input: { currency: string }): Promise<{ currency: string; rate: number }> => {
        const response = await ctx.fetch<{ rate: number }>(`https://rates.example.com/latest?base=CHF&symbol=${input.currency}`);
        return { currency: input.currency, rate: response.json().rate };
    },
});
```

- **`requests`** is a whole number from 1, and **`per`** is `'second'`, `'minute'`, `'hour'` or
  `'day'`. The window slides: the route takes a request when it took fewer than `requests` in
  the last minute, for `'minute'`.
- **The count is the route's own.** Every caller and every value of its path parameters count
  together, and so do the nodes of a runtime. To limit each caller instead, give it an API
  token whose scope has a rate limit: see [Authenticate with API
  tokens](../../platform-api/api-tokens.md).
- **A request over the limit** gets `429`, with a `Retry-After` header, the seconds until the
  route takes a request again, and nothing starts:
  `{"error":"the route's rate limit is reached: try again later"}`.
- **Only the requests that start a run count.** A request that the process's `auth`, its input
  type or its concurrency refuses counts for nothing. The limit is checked before the
  credentials, so a refused request costs an API token nothing.
- **Only the route is limited.** Another trigger of the same process, such as a tool or
  `call()`, is neither counted nor refused.
- **The limit is not exact.** Requests that arrive together may all take the last place, so a
  few more than `requests` may start in one window. It protects what the route calls, not the
  runtime: an overloaded runtime refuses new runs on its own, with `503`. See [Requests,
  responses and errors](requests-and-responses.md#errors-what-the-caller-receives).

The route's operation in the [OpenAPI description](README.md#the-openapi-description) lists its
`429`. Process tests do not apply the limit.

## Next steps

- [Requests, responses and errors](requests-and-responses.md): what the run sends back.
- [Receive files](uploads.md): routes that take uploads.
- [Query your data](../data/queries.md): the filters you can write in a process.
