# Requests, responses and errors

This page covers what a route receives besides its input, such as request headers and the raw
body a webhook signature is computed over, and what it sends back: the response your process
chooses, as JSON, text or a file, the status codes, and what the caller receives when a run
fails or takes too long.

## Before you begin

- [Routes](routes.md): how a request becomes the input of a run.

## Answer the caller

Without anything else, the value `run` returns is the answer: `200`, with the value as JSON.
To choose the status and the headers, call `ctx.respond(status, body?, headers?)`:

```ts
// processes/create-expense.process.ts
import { api, process, ProcessError } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export const createExpense = process({
    id: 'CreateExpense',
    auth: { scope: 'internal' },
    trigger: api.post('/expenses'),
    run: async (ctx, input: { description: string; amount: string }): Promise<void> => {
        if (!(Number(input.amount) > 0)) {
            throw new ProcessError('expense.invalidAmount', {
                message: 'The amount must be a positive number.',
                details: { amount: input.amount },
            });
        }

        const id = ctx.uuid();
        await ctx.table(Expense).write(id, {
            EmployeeId: ctx.user.id,
            EmployeeEmail: ctx.user.email ?? '',
            Description: input.description,
            Amount: input.amount,
            Status: 'Submitted',
            SubmittedAt: ctx.now().toISOString(),
        });
        await ctx.respond(201, { id }, { Location: `${ctx.project.baseUrl}/api/expenses/${id}` });
    },
});
```

- A run answers once: call `ctx.respond` at most once.
- The run goes on after `ctx.respond`. Call it early to answer at once and finish the work
  afterwards.
- `Access-Control-*` headers are ignored: a route opens itself to other sites with its
  `cors` option. See [Call your API from another site](cors.md).

### Choose the format of the answer

The body of `ctx.respond` says what the caller receives. Any value is sent as JSON, as above.
To send something else, give one of these forms:

| Body | The caller receives |
| --- | --- |
| `{ text, contentType? }` | Text, as `text/plain; charset=utf-8` unless `contentType` names another type, such as `text/csv` or `text/html; charset=utf-8` |
| `{ bytes, contentType? }` | The bytes of a `Uint8Array`, up to 1 MB, as `application/octet-stream` unless `contentType` names another type. A `Uint8Array` alone is the same answer, with its type in the `Content-Type` header |
| `{ file }` | A file the project stored, a `StoredFile` or its `fileId`, streamed from storage: a PDF from [`ctx.render.pdf`](../renderings.md#serve-a-stored-pdf), or a file a caller [uploaded](uploads.md). An upload other than an image or a PDF is sent as an attachment to save |
| `{ object, contentType? }` | A file of a bucket the project connects to, streamed from it: its key, or `{ key, binding }` to name the connector parameter. See [Connectors](../integrations/README.md#store-a-file-in-a-bucket) |
| `{ json }` | JSON, for data whose keys happen to be those of a form above, such as a record whose only key is `text` |

- Every form but JSON also takes `filename`, the name the browser shows the file under or
  saves it as, and `download: true`, to have the browser save the file instead of showing it.
- A body is a form only when its keys are the form's own and nothing else:
  `{ text: 'Hello', author: 'Ana' }` is JSON data.
- The content type is the form's `contentType`, else the `Content-Type` header you pass, else
  the form's default. A file or an object without either keeps the content type its storage
  knows. A string under a `Content-Type` header that is not JSON, such as `text/csv`,
  is sent as text.
- A file and an object never pass through your process: the runtime streams them, and the
  run records only their id or key. Bytes are recorded with the run, which is why they stop at
  1 MB.

This route lets a manager download the approved expenses as a CSV file:

```ts
// processes/export-approved-expenses.process.ts
import { api, process } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export const exportApprovedExpenses = process({
    id: 'ExportApprovedExpenses',
    description: 'Downloads the approved expenses as a CSV file',
    kind: 'ephemeral',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.get('/reports/approved-expenses'),
    run: async (ctx): Promise<void> => {
        const expenses = await ctx.table(Expense)
            .filter((expense) => expense.Status.Equal('Approved'))
            .run();
        const lines = expenses.map((expense) => `${expense.Id},${expense.EmployeeEmail},${expense.Amount}`);
        await ctx.respond(200, {
            text: ['Id,Employee,Amount', ...lines].join('\n'),
            contentType: 'text/csv',
            filename: 'approved-expenses.csv',
            download: true,
        });
    },
});
```

To serve a file the project keeps in a document store, see [Keep files in a
store](../data/document-stores.md#keep-files-in-a-store).

`ctx.respond` checks its arguments, and throws without sending anything when:

- the body is JSON and the `Content-Type` header is not a JSON type: send text as `{ text }`
  and bytes as `{ bytes }`;
- a JSON body holds bytes: send them as `{ bytes }`, or encode them in base64 yourself;
- `contentType` and the `Content-Type` header name different types;
- the status is not between 100 and 599.

Each message starts with `ctx.respond:` and says what to write instead, such as:

```text
ctx.respond: a JSON body cannot answer under the content type 'text/csv'; answer text as a string or { text }, bytes as a Uint8Array or { bytes }
```

`{ bytes }` above 1 MB throws a `ProcessError` with the code `respond.tooLarge`, which your
code can catch:

```text
the answer holds 2000000 bytes, more than the 1000000 an answer carries inline; store them and answer { object } or { file }, or redirect to a download URL
```

Send a larger file by reference instead: a stored file, an object of a bucket, or a redirect
to a download link, `ctx.respond(302, undefined, { Location: url })`.

## Errors: what the caller receives

When the run ends with an error that your code does not catch, the caller receives:

| The run ends with… | Status | Body |
| --- | --- | --- |
| `throw new ProcessError(code, { status, message, details })` | `status`, `400` when absent | `{ "error", "code", "details" }`: `error` is the message, or the code when there is none; `details` only when given |
| `throw new NotFoundError(…)`, or a `require()` that finds nothing | `404` | `{ "error": message }` |
| A connected service that failed: an email, an SMS, a payment, an LLM… | `502` | `{ "error": "a connected service failed", "instanceId": … }` |
| A `TimeoutError`, or an activity that timed out | `504` | `{ "error": "the process did not answer in time", "instanceId": … }` |
| Any other error: a bug, a refused call | `500` | `{ "error": "the process failed", "instanceId": … }` |

Throw a `ProcessError` for what the caller should know: a validation failure, or a conflict
such as `new ProcessError('expense.alreadyDecided', { status: 409, message: 'This expense was
already decided.' })`. The code is for the caller's logic, the message for its screen.

A `5xx` answer never carries the cause: the caller gets the run's `instanceId` to report, and
you find the error and every step of the run in the portal's **Monitoring** page, or with
`cn project instance <id> --history`. To turn a failure into an answer of your own, catch it
and throw a `ProcessError`. See [Handle errors and compensate](../processes/errors.md).

Some answers come before your code runs:

| Status | When |
| --- | --- |
| `503` | The runtime is overloaded and refuses a share of the new runs, with `Retry-After`, from 1 to 5 seconds, and `{"error":"the host is overloaded: try again later"}`. Nothing started: send the request again once `Retry-After` has passed |
| `429` | The route's rate limit is reached, with `Retry-After`. See [Limit the requests of a route](routes.md#limit-the-requests-of-a-route) |
| `400` | The body is not valid JSON (`Could not parse the request body, …`), or the input does not fit the input type (`process.invalidInput`, see [Routes](routes.md#how-the-input-is-built)), or a `multipart/form-data` body does not fit the files the input declares (see [Receive files](uploads.md)) |
| `401` | The route is not public and the request has no valid credentials (`Authentication required`) |
| `403` | The caller is identified but refused (`The caller is not allowed to start this process`), or its API token has no scope covering the process, or the caller is a suspended user (`Your account is suspended`, followed by the reason) |
| `404` | No route matches (`no api route matches …`) |
| `409`, `202` | The process limits concurrent runs: `409` when it skips the new one, `202` when it queues it. See [Limit concurrent runs](../processes/concurrency.md) |
| `413` | The route keeps the raw body, and the body is larger than 1 MB; or the files of the request weigh more than the runtime takes, 25 MB unless `UPLOAD_MAX_MB` says otherwise (see [Receive files](uploads.md#limits-and-errors)) |
| `415` | The body is `application/octet-stream`: send files as `multipart/form-data` (see [Receive files](uploads.md)) |
| `402`, `429` | The API token's credits or the rate limit of its scope are used up. See [Authenticate with API tokens](../../platform-api/api-tokens.md#when-a-request-is-refused) |

## Long runs

A route waits up to 120 seconds for `ctx.respond` or the end of the run, whatever the kind of
the process. After that, the caller receives `504` with the `instanceId`. A durable run goes
on. An ephemeral run is cancelled, since 120 seconds is also its time budget: see [Ephemeral
processes](../processes/ephemeral-processes.md). For work that takes longer, use a durable
process, answer first with the id of the run, then do the work:

```ts
// processes/approve-expenses.process.ts
import { api, process } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export const approveExpenses = process({
    id: 'ApproveExpenses',
    description: 'Approves several expenses at once',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.post('/approvals'),
    run: async (ctx, input: { ids: string[] }): Promise<{ approved: number }> => {
        await ctx.respond(202, { runId: ctx.instanceId });

        for (const id of input.ids) {
            await ctx.table(Expense).write(id, { Status: 'Approved' });
        }
        return { approved: input.ids.length };
    },
});
```

The caller reads the state of the run with the platform API. See [Follow a process
run](../../platform-api/following-runs.md).

## Read request headers

Headers are not part of the input. A route names the headers its run may read, and the run
finds them in `ctx.request`, with the method and the path:

- `ctx.request.headers` holds the declared headers, with lowercase names. A declared header
  the request does not send is absent.
- `ctx.request.method` is the method, such as `POST`, and `ctx.request.path` the path under
  `/<uri>/api`, such as `/expenses/42`.
- `ctx.request` is `null` when the run did not start from a request: a signal, a timer, a tool
  call, another process. In a process whose every trigger is an api route, it is never `null`,
  and its type says so: no `?.` is needed.

Name only the headers you need: they are recorded with the run, like its input.
`headers: '*'` passes every header, for debugging. Credentials never reach a run: the
`Authorization` and `Cookie` headers and the runtime's token headers are left out, and naming
one fails the deployment. The caller is `ctx.user`.

## Verify a webhook signature

A provider that calls your route as a webhook often signs the exact bytes it sends. Declare
`rawBody: true` and the run receives those bytes as `ctx.request.rawBody`, while the input is
still the parsed body:

```ts
// processes/card-transaction.process.ts
import { api, hash, process, ProcessError } from '@codenotch/process';

export const cardTransaction = process({
    id: 'CardTransaction',
    auth: { scope: 'public' },
    trigger: api.post('/hooks/card-transactions', { headers: ['X-Signature'], rawBody: true }),
    run: async (ctx, input: { transactionId: string; amount: string }): Promise<{ received: boolean }> => {
        const body = ctx.request.rawBody;
        const signature = ctx.request.headers['x-signature'] ?? '';
        const expected = body ? hash.hmacSha256(String(ctx.params.cardWebhookSecret), body) : '';
        if (!body || !hash.timingSafeEqual(expected, signature)) {
            throw new ProcessError('webhook.badSignature', { status: 401, message: 'The signature does not match.' });
        }

        await ctx.sendSignal(`expenses.card.${input.transactionId}`, { amount: input.amount });
        return { received: true };
    },
});
```

`cardWebhookSecret` is a `secret` parameter of the project, which the administrator sets in
the portal. See [Parameters](../integrations/parameters.md). `hash.hmacSha256` returns the
signature in hex, and `hash.timingSafeEqual` compares two signatures without leaking how much
of them matches.

`rawBody` needs a body: declare it on `api.post`, `api.put` or `api.delete`. The bytes are
recorded with the run, so a body above 1 MB is refused with `413`.

## Next steps

- [Receive files](uploads.md): routes that take uploads.
- [Call your API from another site](cors.md): pages on other domains.
- [Follow a process run](../../platform-api/following-runs.md): the state and the events of a
  long run.
- [Handle errors and compensate](../processes/errors.md): catch, retry and undo.
