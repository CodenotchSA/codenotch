# Testing API

The testing API is the module `@codenotch/sdk/testing`, which every test file imports. It
declares the tests with vitest, gives each test its environment `env`, and checks values with
vitest's `expect`, to which it adds three matchers. This page lists every member, in tables. To
learn how to write and run tests, see [Test your processes](../build/testing.md).

```ts
// tests/approve-expense.test.ts
import { expect, test, type SentEmail, type TestEnv } from '@codenotch/sdk/testing';
```

A test file is a [vitest](https://vitest.dev) file that runs on Node.js, on your machine. It
imports `test`, `expect` and every type it names from `@codenotch/sdk/testing`, the value types
`Json` and `Serializable` included. It can import any module, those of your project included: a
`*.activity.ts` file gives the handles of the deployed activities. The types of every member
below are in the package's typings.

## Declaring tests

| Member | What it does |
| --- | --- |
| `test(name, fn)` | Declares a test. `fn` receives `{ env }`, the [environment](#the-environment) of the test, and may be `async`. A test fails when `fn` throws, or when a promise it returns rejects |
| `test(name, options, fn)` | Declares a test with vitest's options, such as `{ timeout: 30_000 }` |
| `test.skip(…)`, `test.only(…)` | vitest's: a test that does not run, and the only tests of the file that run. The results show the others skipped |
| `test.beforeEach(fn)` | Runs `fn({ env })` before each test of the file. The hook and the test share the same `env`: a mock the hook installs belongs to the test that follows. A hook that throws fails the test |
| `expect(value)` | vitest's `expect`, with the [matchers](#matchers) this module adds |

The tests never run concurrently: `test.concurrent` is refused. A test may take two minutes by
default; `testTimeout` in [the vitest configuration](#the-vitest-configuration) changes that.

A helper that takes the environment as a parameter types it `TestEnv`:

```ts
// tests/helpers.ts
import type { TestEnv } from '@codenotch/sdk/testing';

export async function emptyExpenses(env: TestEnv): Promise<void> {
    await env.table('Expense').seed([]);
}
```

## The environment

`env` is the environment of one test: the project installed with its tables, its users and its
clock. Every method that returns a promise resolves once the environment has settled: the runs
it caused have ended or are waiting.

| Member | Returns | What it does |
| --- | --- | --- |
| `env.start(processId, options?)` | a [run](#the-run-handle) | Starts a process by its `id`, whatever its `trigger` lists. See [Start options](#start-options). It rejects only for a mistake of the test: an unknown process, a malformed option |
| `env.runs(processId?)` | runs | Every run the test caused, in start order: the runs it started, their child runs, and the runs a trigger started. With a process id, the runs of that process only. A refused start is not listed |
| `env.user(fields?)` | a user | Creates a user in the environment, with the roles you give it for this project, and returns it with its `id`. See [Users](#users) |
| `env.pinClock(instant, options?)` | — | Starts the clock of the test at `instant`, an ISO 8601 UTC string or an `Instant`. `{ freeze: true }` holds it there. See [Time](#time) |
| `env.advance(duration)` | — | Moves the clock forward and runs everything that comes due. See [Time](#time) |
| `env.now()` | a string | The current time of the test, ISO 8601 UTC. A value, not a promise |
| `env.setParams(params)` | — | Sets values of the project's parameters for every run started after it in this test, whatever starts it: `env.start`, a timer, a signal or an event. Each call adds to the previous ones. The `params` of `env.start` apply on top, for that run, and a run keeps the values it started with |
| `env.table(name)` | a [store handle](#table-and-document-store-handles) | A table of the project. With the generated types of your tables, the name and the rows are typed |
| `env.doc(store)` | a [store handle](#table-and-document-store-handles) | A document store, by its name or by its `defineDocument()` declaration |
| `env.reset()` | — | Empties what the tests share: every table and document store, the columns added to the [extensible tables](../build/data/custom-columns.md), the users, credits, meter usage, payments, subscriptions, user tasks and renderings, and what the [fakes](#connectors-a-test-does-not-mock) remember. The runs and their journals stay, and so do the mocks, the clock and the parameters of the test. Call it before the test starts anything |
| `env.payment(binding?)`, `env.email(…)`, `env.sms(…)`, `env.chat(…)`, `env.objectStorage(…)`, `env.fileTransfer(…)`, `env.llm(…)`, `env.decision(…)`, `env.signingKey(…)`, `env.http(…)`, `env.git(…)`, `env.command(…)` | a mock handle | The mock side of a connector. See [Mocks of connectors](#mocks-of-connectors) |
| `env.onFetch(url, fn)` | — | Answers the `ctx.fetch` calls to `url` with what `fn(request)` returns. See [HTTP calls](#http-calls) |
| `env.allowFetch(url)` | — | Lets the `ctx.fetch` calls to `url` reach the network. See [HTTP calls](#http-calls) |
| `env.mock(activity, fn)` | — | Replaces one of your activities for this test. See [Mocks of activities](#mocks-of-activities) |
| `env.unbind(binding)` | — | Removes the binding of a connector parameter for the rest of the test, so that a process meets `connector.notBound` and `ctx.connectors.isBound` answers `false`. Every connector parameter is bound until then |
| `env.credits`, `env.meter`, `env.subscriptions` | — | The steps of credits, meters and subscriptions, run as the system. See [Credits, meters and subscriptions](#credits-meters-and-subscriptions) |
| `env.sendSignal(ref, data?)` | — | Sends one of your project's signals, as `ctx.sendSignal` does. The signals of the platform are refused: deliver them with the members below |
| `env.connectorEvent` | — | Delivers an event of a connector. See [Connector events](#connector-events) |
| `env.subscriptionEvent` | — | Delivers a change of a subscription. See [Subscription events](#subscription-events) |
| `env.userTask(id)` | a task handle | A user task a process created. See [User tasks](#user-tasks) |
| `env.activity(activity, input?, options?)` | the activity's result | Runs one of your deployed activities once, for real, and returns its result. Mocks do not apply, and a failure throws what a process would catch. `options.timeout` limits its time |
| `env.project` | an object | The project as its runs see it in `ctx.project`: `name`, `uri` and `baseUrl`, its absolute address in the test environment |

### Start options

| Option | What it is |
| --- | --- |
| `input` | The input of the run, checked against the input type the process declares. Default: `{}`. A `File` or a `Blob` under a key the input declares as a `StoredFile`, or an array of them under a `StoredFile[]`, is uploaded the way a caller uploads it: the run receives a `StoredFile`, and the file goes when the run ends unless the run keeps it. A `File` keeps its name; a `Blob` is named `blob`. See [Receive files](../build/project-api/uploads.md) |
| `user` | Who starts the run: a user `env.user` returned, an object of the fields of [Users](#users), `'system'` for the system user, or `'anonymous'` for a caller without a credential. The process's `auth` is checked against it. Left out or `null`: the system user, who starts a process without `auth` and a `public` one |
| `params` | Values of the project's parameters for this run, on top of the project's own and of `env.setParams` |
| `request` | The HTTP request of a process with an `api` trigger. Such a process always starts as a request to its route: `ctx.request` carries it, and `run.response` is what its caller gets. `request` only gives it fields. On a process without an `api` trigger, `request` is refused |

| `request` field | What it is |
| --- | --- |
| `method` | The HTTP method. Default: the method of the process's first `api` trigger |
| `path` | The path. Default: the route of the process's first `api` trigger |
| `headers` | The headers. Only the ones the trigger declares reach the run, and credentials never do |
| `rawBody` | The exact body, as a string or bytes. It reaches the run as `ctx.request.rawBody` when the trigger declares `rawBody` |

A route's `rateLimit` does not apply in a test: every start runs.

A start the platform refuses does not reject. No run exists behind its handle, which reads
`ERROR`, with the reason in `run.failure`:

| Refusal | `run.failure` | `run.response` of a process with an `api` trigger |
| --- | --- | --- |
| The caller may not start the process | `code: 'process.startRefused'`, `status: 401` for `'anonymous'`, `403` for any other caller | That status, with the reason as `text` |
| The input does not fit the declared type | `code: 'process.invalidInput'`, `status: 400`, the violations under `details` | `400` with `{ error, code, details }` |
| The concurrency key of the process is held and its `onConflict` is `'ignore'` | `code: 'concurrency.skipped'`, `status: 409` | `409` |

### Users

| Field | What it is |
| --- | --- |
| `kind` | `'user'` (default), or `'serviceAccount'` for the identity of an API token |
| `id` | The user's id. `env.user` creates it; an object you write yourself may give any stable string |
| `email` | The email. `env.user` makes a unique one when you leave it out. An email an earlier user of the run holds is refused |
| `name` | The display name |
| `roles` | The roles of the user on the project, such as `['Manager']` |
| `group` | `'internal'` (default) or `'external'` |
| `language` | The language of the user |

The users a test creates stay for the following tests of the run, until `env.reset()`.

### Time

A test has its own clock, and every run of the test lives on it, ephemeral or durable:
`ctx.now()`, `ctx.wait`, `ctx.waitUntil`, the timer triggers, and the `CreatedAt` and
`UpdatedAt` of the rows a run, a seed or a write of the test makes.

| Call | What it does |
| --- | --- |
| `env.pinClock(instant)` | Starts the clock at `instant` instead of the current time. The clock runs from there |
| `env.pinClock(instant, { freeze: true })` | Starts the clock at `instant` and holds it still: only `env.advance` moves it |
| `await env.advance(duration)` | Jumps the clock forward, whether it runs or stands still, and runs what came due on the way: timers fire, waits end, timer triggers start their runs |
| `env.now()` | The time of the test |

- The clock runs from the current time unless the test pins it. `env.pinClock` comes before the
  test seeds, starts or sends anything, a `test.beforeEach` hook included; afterwards it is
  refused. The project's timer triggers are set from its instant.
- `env.advance` takes an ISO 8601 duration such as `'PT5M'` or `'P3D'`, a number of
  milliseconds, or an object such as `{ days: 3 }` or `{ ms: 500 }`. Months and years are
  refused. Time never moves backward.
- A timer trigger advanced past several of its occurrences follows its `missed` option.
- A run started as a request has 120 seconds of the test's clock to answer: past them,
  `run.response` reads `504`, and a later answer does not replace it. An ephemeral run still
  going 120 seconds after its start fails with a `CancelledError`. `env.advance` stops one
  millisecond before each of these limits and runs what is due there.
- `fn.DateNow()` and `fn.DateTimeNow()` in a query condition read the clock of the database,
  which a test does not move.

## The run handle

`env.start` and `env.runs` return run handles. Reading a run is safe in any state.

| Member | Returns | What it is |
| --- | --- | --- |
| `instanceId` | a string | The id of the run |
| `state()` | a promise of a [state](#run-states) | Where the run stands, asked to the platform. `ERROR` for a refused start |
| `waitEnd(options?)` | a promise of a state | Waits for the run to end and returns the state it ended in. See [Waiting for a run](#waiting-for-a-run) |
| `output` | the output | What the process returned. Reading it throws the failure of a failed run, and an error naming what the run waits for while it has not ended |
| `failure` | a [failure](#failure) | The failure of a run in `ERROR`. Reading it throws for a run that did not fail, or has not ended |
| `response` | a [response](#response) or `null` | What the HTTP caller of a process with an `api` trigger gets. See [Response](#response) |
| `activityCalls(step)` | a promise of an array | The arguments of each call of a step, in order: a built-in step such as `'userTask.create'` or `'render.template'`, or one of your activities, by its handle |
| `sentSignals(pattern?)` | a promise of `{ ref, data }[]` | The signals the run sent. A `pattern` ending with `*` matches by prefix, such as `'expenses.*'`. A `*` anywhere else, as in `'user.*.typing'`, is refused with an error |
| `sentEvents(eventId?)` | a promise of an array | The payloads of the events the run sent to its caller with `ctx.sendEvent` |
| `sentRoomMessages(type?)` | a promise of `{ type, room, kind, payload }[]` | The messages the run sent to [rooms](../build/apps/rooms.md), in order: the name of the room's type, the id of the room, the name of the message and its content. `type` keeps the messages of one type of room |
| `journal()` | a promise of an array of steps | The journal of the run, oldest first: each step with its input and its result |
| `cancel(reason?)` | a promise | Cancels the run as the platform API does: its waits end with a `CancelledError`, its compensations run, and it ends `STOPPED` unless its code catches the cancellation. An ephemeral run and a refused start refuse it |

`output`, `failure` and `response` are properties, read without `await`. They hold what the run
had reached when the last awaited call on `env` or on a run returned: a run that ends during
`env.advance` or `env.sendSignal` shows its result right after it.

`env.start<Out>(…)` types the output of the run: `const run = await env.start<{ id: string }>('SubmitExpense', …)`.

A write a run made stays when the run fails, unless it asked for its undo: in
`run.activityCalls('table.write')`, such a write carries `undoOnFailure: true`.

### Waiting for a run

`await run.waitEnd()` resolves when the run has ended, with its state: `'SUCCESS'`, `'ERROR'` or
`'STOPPED'`. The matchers `toSucceed` and `toFail` wait the same way. All three wait 10 seconds
of real time at most, and take `{ timeout }`, in milliseconds:

```ts
// tests/approve-expense.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('an amount that is not positive is refused', async ({ env }) => {
    const employee = await env.user({ email: 'grace@example.com' });
    const run = await env.start('SubmitExpense', {
        input: { description: 'Lunch', amount: '-5' },
        user: employee,
    });

    expect(await run.waitEnd({ timeout: 30_000 })).toBe('ERROR');
    await expect(run).toFail('expense.invalidAmount', { timeout: 30_000 });
});
```

A run that has not ended in time fails the wait, and the message names what the run waits for,
such as `the run has not ended, it is parked on a 1h timer (reach it with env.advance)`. The
wait fails at once when nothing of the test can end the run in that time: the clock is frozen,
or no timer comes due before then. A run waiting for a signal, a user task or an event goes on
only when the test delivers it.

### Run states

| State | Meaning |
| --- | --- |
| `SUCCESS` | Ended and returned its output |
| `ERROR` | Ended with a failure, or its start was refused |
| `WAITING` | Waits: for a time, a signal, a task, an event |
| `EXECUTING` | Running |
| `IDLE`, `READY` | Created, not started yet |
| `PAUSED` | Paused, and can be resumed |
| `STOPPING` | Being stopped |
| `STOPPED` | Ended by a cancellation |
| `TERMINATED` | Ended by a termination |
| `FAILED_RECOVERY` | Could not be resumed after the runtime stopped abruptly |

`SUCCESS`, `ERROR`, `STOPPED`, `TERMINATED` and `FAILED_RECOVERY` are final.

### Failure

| Field | What it is |
| --- | --- |
| `name` | The class of the error, such as `ProcessError` |
| `message` | Its message |
| `code` | The code of a `ProcessError`, such as `expense.invalidAmount`, or of a refused start; absent otherwise |
| `details` | The details of a `ProcessError` |
| `status` | The HTTP status a `ProcessError` declared, or the status of a refused start |
| `origin` | `'platform'` when the platform raised the failure: a step that failed, a refusal of the runtime |

### Response

`run.response` is what the HTTP caller of a process with an `api` or `room(…).join()` trigger
gets:

- what the process sent with `ctx.respond`;
- else, once the run ended: `200` with its output, or the answer of its failure: the status of
  a `ProcessError` with `{ error, code, details }`, `404` for a `NotFoundError`, `500` for any
  other failure;
- the refusal of a refused start;
- `504` when the run neither answered nor ended within 120 seconds of the test's clock;
- `null` for a run still under way that has not answered, and for a run without an HTTP
  caller: a process without an `api` trigger, a run a signal, a timer or another process
  started.

The content comes under the key of its form:

| Field | What it is |
| --- | --- |
| `status` | The HTTP status |
| `headers` | The headers, the content type included |
| `body` | A JSON answer |
| `text` | A text answer |
| `bytes` | A binary answer, as a `Uint8Array` |
| `object` | For an object of a bucket sent as the answer: its `key`, its `binding`, `filename` and `download` |
| `file` | For a stored file sent as the answer: its `fileId`, `filename` and `download` |
| `room` | For a page let into a room: its `type`, the name of the room's type, and its `id` |
| `signals` | For a stream of signals: the refs the caller follows |
| `changes` | For a stream of changes: the table or document store the caller follows |

## Table and document store handles

| Member | What it does |
| --- | --- |
| `seed(rows)` | Empties the table and inserts the rows. A row may carry its `Id`. A column a row leaves out takes its default. On an [extensible table](../build/data/custom-columns.md), a row may carry `custom`, the values of columns already added. Sends no change signal |
| `rows()` | Every row. A document comes with its `Id`, a row of an extensible table with its `custom` |
| `get(id)` | One row, or `null` |
| `write(id, data, user?)` | Writes one row as `ctx.table(name).write` does: creates it when the id is new, updates the columns it names otherwise. On a table that sends change signals, the waiting runs continue and the change triggers start. `user` is who the write is recorded for |
| `patch(id, ops, user?)` | Changes one row with JSON Patch operations, the same way |
| `delete(id, user?)` | Deletes one row, the same way |

Tables, document stores and queries always run for real in a test: seed what a process reads,
and read what it wrote.

## Mocks of connectors

`env.<kind>(binding?)` returns a handle with one method, `mock(fake)`. `fake` holds the
methods of the connector the test answers, each receiving what the process sent and returning
what the connector would, at once or as a promise. Every method the processes call must be in
`fake`: a method left out fails the step with `activity.notMocked`. A method that throws fails
the step as a real failure would.

Named, `env.email('mailer')` answers the calls to the connector parameter `mailer`, and the
calls that name no connector when `mailer` is the project's only email connector. Without a
name, `env.email()` answers the calls to every email connector that no named mock answers. A
connector you do not mock at all is the [fake](#connectors-a-test-does-not-mock) of its kind.

| Connector | Methods of `fake` |
| --- | --- |
| `env.payment()` | `checkout(request)`, `get(paymentRef)`, `refund(paymentRef, { amountMinor })`, `chargeSavedMethod(request)`, `capabilities()` |
| `env.email()` | `send(message, options)`. `message` is a `SentEmail`: `to`, `cc` and `bcc` as arrays, `subject`, `text`, `html`, `replyTo`, `from`, `fromName`, `attachments` |
| `env.sms()` | `send(message, options)` |
| `env.chat()` | `send(message, options)`. A message the process sent as a string arrives as `{ text }` |
| `env.objectStorage()` | `put(key, body, { contentType })`, `get(key, { binary })`, `list(prefix)`, `exists(key)`, `delete(key)`, `downloadUrl(key, validity)` |
| `env.fileTransfer()` | `upload(path, body)`, `download(path, { binary })`, `list(directory)`, `exists(path)`, `delete(path)` |
| `env.llm()` | `generate(call, options)`. `call` has `system`, `messages`, `schema`, `model`, `maxTokens`, `temperature`. Return `text`, `model`, `stopReason`, `usage`, and `data` for a call with a schema |
| `env.decision()` | `ask(request, options)`. `request` is what the process passed to `ask`: `state`, `questions`, `assets` with their bytes, `model`. Return the whole result: `answers`, one per question, `model` and `usage` |
| `env.signingKey()` | `signJws(request)`, `sign(data)` returning the signature bytes, `publicKey()` |
| `env.http()` | `fetch(request)`. `request` is an `HttpConnectorRequest`: the `path` under the connector's base URL, `method`, `headers`, `body` and `idempotencyKey`, without the credential. Return what an [`env.onFetch`](#http-calls) stub returns |
| `env.git()` | `read(path, { ref, binary })`, `list(folder, { ref })`, `commit(request)`, `changes({ since, paths })`, `log(path, { limit, ref })`, `diff(from, to)` |
| `env.command()` | `run(args, { stdin })`. `args` is the arguments the process passed, an empty array when it passed none. Return `exitCode`, `stdout` and `stderr`, all optional: `0`, and nothing printed. An object as `stdout` is printed as JSON |

`options` carries the user a metered call is counted for, when the process gave one.

In this test, the process `ClassifyExpense` asks the project's only decision connector the
category of an expense, and returns the choice of the model:

```ts
// tests/classify-expense.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('a train ticket is classified as travel', async ({ env }) => {
    env.decision().mock({
        ask: () => ({
            answers: { category: { type: 'choice', choice: 'travel', confidence: 0.9, probabilities: { travel: 0.95, meals: 0.03, other: 0.02 } } },
            model: 'test',
            usage: { inputTokens: 0, outputTokens: 0 },
        }),
    });
    await env.table('Expense').seed([{
        Id: '0199f000-0000-7000-8000-000000000004',
        EmployeeId: '0199f000-0000-7000-8000-0000000000aa',
        EmployeeEmail: 'ada@example.com',
        Description: 'Train to Bern',
        Amount: '24.00',
        Status: 'Submitted',
        SubmittedAt: '2026-03-02T09:00:00Z',
    }]);

    const run = await env.start('ClassifyExpense', { input: { id: '0199f000-0000-7000-8000-000000000004' } });

    await expect(run).toSucceed();
    expect(run.output).toEqual({ category: 'travel' });
});
```

### Connectors a test does not mock

Every connector parameter the manifest declares is bound, in a test, to a fake of its kind.
What a fake remembers does not pass from one test to the next.

| Kind | The fake |
| --- | --- |
| `email`, `sms`, `chat` | Accepts every message and sends it nowhere |
| `objectStorage`, `fileTransfer` | Keeps what it receives in memory |
| `git` | A repository kept in memory, where commits, versions and `base` work |
| `signingKey` | Signs with a key of its own |
| `payment` | A test payment provider |
| `llm`, `decision`, `http`, `command` | Refuses every call until the test mocks it |
| `database` | Refuses every query |

Each fake offers every capability of its kind, so a connector's `requires` never stops the
tests.

## HTTP calls

`env.onFetch(url, fn)` answers the `ctx.fetch` calls whose URL is `url`, or starts with it when
`url` ends with `*`. `'*'` alone matches every URL. When several stubs match a URL, the one
registered last answers: stubbing a URL again changes the answer of the fetches that follow.

`env.allowFetch(url)`, with the same patterns, lets the calls no stub answers reach the network.
Any other call fails with `fetch.refused`.

| `request` field | What it is |
| --- | --- |
| `url` | The URL |
| `method` | The method, `GET` by default |
| `headers` | The headers |
| `body` | The body as text, an object body encoded as JSON; `null` without a body. `JSON.parse(request.body)` reads a JSON one |
| `idempotencyKey` | Whether the call carries an idempotency key |

`fn` returns `{ status, headers, body }`, at once or as a promise. Default status: `200`. A
string `body` is sent as it is, any other value as JSON.

## Mocks of activities

`env.mock(activity, fn)` replaces every call of one of your activities for the current test.
`activity` is its handle, imported from its `*.activity.ts` file, which types `fn` on its input
and output, or its export name. `fn` receives the input the process passed and returns the
output, at once or as a promise. A `fn` that throws fails the step with the `code` of the error
it throws, or `activity.mockFailed`.

`env.mock` also takes the name of a connector step, such as `'email.send'`: the connector
handles above are the guided form of the same mock. It refuses the steps the platform runs
itself: tables, document stores, queries, user tasks, credits, meters, subscriptions,
renderings and web push.

## Credits, meters and subscriptions

These steps run for real. Instead of mocking what reads them, set them up as the system:

| Member | Steps |
| --- | --- |
| `env.credits` | `grant`, `spend`, `get`, `history` |
| `env.meter` | `add`, `total`, `breakdown` |
| `env.subscriptions` | `activate`, `extend`, `get`, `isActive`, `cancel` |

Each takes the arguments of its step, typed, and returns its result:

```ts
// tests/credits.test.ts
import { test } from '@codenotch/sdk/testing';

test('a member with credits can print', async ({ env }) => {
    const member = await env.user({ email: 'grace@example.com' });
    await env.credits.grant({ name: 'main', target: { user: member.id }, amount: 100, kind: 'promotional', reference: 'welcome' });
    await env.meter.add({ name: 'pages', user: member.id, amount: 3 });
    await env.subscriptions.activate({ plan: 'premium', user: member.id, period: { months: 1 } });
});
```

## Connector events

`env.connectorEvent` delivers an event as the runtime does when the provider calls it: the
process with the matching `connectorEvent` trigger starts, and a run waiting for that event
continues. Only the event is simulated.

| Member | Event |
| --- | --- |
| `env.connectorEvent.payment.checkoutCompleted(payload?, options?)` | `checkout.completed` |
| `env.connectorEvent.payment.succeeded(…)` | `payment.succeeded` |
| `env.connectorEvent.payment.failed(…)` | `payment.failed` |
| `env.connectorEvent.payment.refundSucceeded(…)`, `refundFailed(…)` | `refund.succeeded`, `refund.failed` |
| `env.connectorEvent.payment.chargebackOpened(…)`, `chargebackClosed(…)` | `chargeback.opened`, `chargeback.closed` |
| `env.connectorEvent.payment.other(…)` | `other` |
| `env.connectorEvent.chat.message(payload, options?)` | `message`. `payload` needs `text` |
| `env.connectorEvent(binding, type, payload?, eventRef?)` | Any event type, with a payload you write |

| Payload | Fields, and the value of the ones you leave out |
| --- | --- |
| Payment event | `paymentRef`, `reference` and `raw`: `null`. `provider`: `'test'`. `providerType`: the event type |
| Chat message | `text`, required. `user`, `threadTs` and `raw`: `null`. `channel`: `'test-channel'`. `ts`: the current time of the test |

| Option | What it is |
| --- | --- |
| `binding` | The connector parameter. Default: the project's only connector of that kind |
| `eventRef` | The provider's id of the event. Default: a new id |

## Subscription events

`env.subscriptionEvent.<change>(plan, event, options?)` delivers a change of a subscription:
the process with the matching `subscriptionEvent` trigger starts, and a run waiting on that
subscriber continues. No subscription is created or changed: use `env.subscriptions.activate`
for that.

| Member | Change |
| --- | --- |
| `activated(plan, event, options?)` | The subscription started |
| `renewed(plan, event, options?)` | It was paid for another period |
| `lapsed(plan, event, options?)` | Its payment is late: it enters its grace period |
| `expired(plan, event, options?)` | It ended. `event.reason` is `'periodEnd'` (default), `'graceOver'` or `'canceled'` |

| `event` field | What it is |
| --- | --- |
| `user` | The subscriber's user id. Required |
| `subscriptionId` | Default: a new id |
| `state` | Default: the state the change leaves: `active`, `active`, `grace`, `expired` |
| `paidUntil` | Default: the current time of the test |

`options.tenant: true` names the plan of the whole runtime instead of the project's.

## User tasks

`env.userTask(id)` returns a handle on a task a process created. The id is the one the
process created it with: `(await run.activityCalls('userTask.create'))[0].id`.

| Member | What it does |
| --- | --- |
| `id` | The id of the task |
| `complete(answer, user?)` | Completes the task as a person does in the portal. `answer` is checked against the form: an unknown field, a missing required one or a wrong type fails the call and leaves the task open. The waiting run continues. `user` is who completed it |
| `cancel(user?)` | Cancels the task. The waiting run receives the `ProcessError` `userTask.cancelled` |

## Matchers

`expect` is vitest's, with all its matchers: `toEqual`, `toMatchObject`, `toBe`, `toContain`,
`toContainEqual`, `toMatch`, `toHaveLength`, `toBeNull`, `toThrow`, `.not`, `.rejects`,
`expect.poll` and the others. `@codenotch/sdk/testing` adds three:

| Matcher | Passes when |
| --- | --- |
| `toContainMatch(subset)` | An item of the array has the fields of `subset`, at every depth, other fields ignored. Numbers compare by value, and dates and ISO 8601 date strings compare as instants, whatever their time zone |
| `await expect(run).toSucceed(options?)` | The run ended `SUCCESS`. Otherwise the message says how it ended, with its error |
| `await expect(run).toFail(code?, options?)` | The run failed, with that code when one is given: it ended `ERROR`, or its start was refused |

`toSucceed` and `toFail` take a run handle, and wait for a run that has not ended, as
[`run.waitEnd`](#waiting-for-a-run) does. `options.timeout` is in milliseconds.

`toEqual` and `toBe` compare two dates written as text character by character:
`'2026-03-02T09:00:00.000Z'` and `'2026-03-02T09:00:00Z'` differ. Compare the instants, with
`Date.parse`, or use `toContainMatch`.

## Globals

A test file runs on Node.js: it has the APIs of Node.js. `Date.now()` and `new Date()` read the
time of your machine, not the time of the test: use `env.now()`.

## Errors

| Error | When |
| --- | --- |
| `TestEnvironmentError` | The environment refused a call of `env`, with the reason as its message. For example: `Email 'ada@example.com' is already in use` |
| `activity.notMocked` | A process called a method of a connector its mock does not answer |
| `activity.mockFailed` | A mock threw an error without a `code` |
| `fetch.refused` | A process called `ctx.fetch` on a URL that no `env.onFetch` answers and no `env.allowFetch` lets out |
| `activity.testRunEnded` | A run of a test that has ended tried to call a step |

## The vitest configuration

`cn project test` runs with the configuration `defineProjectTests()` of `@codenotch/sdk/vitest`
returns. A project may declare it in a `vitest.config.mts`, to change an option or to let the
vitest integration of an editor find the tests:

```ts
// vitest.config.mts
import { defineProjectTests } from '@codenotch/sdk/vitest';

export default defineProjectTests({ testTimeout: 60_000 });
```

| Option | What it is |
| --- | --- |
| `include` | The test files, as glob patterns. Default: `['**/*.test.ts', '**/*.test.js']`, outside `node_modules`, `apps`, `dist`, `build` and `.codenotch` |
| `testTimeout` | The time one test may take, in milliseconds. Default: `120000` |

The configuration runs the test files one after another, compiles the project and starts the
runtime in test mode before them, and writes the report. A `vitest.config.*` or
`vite.config.*` at the root of the project is always used: it must export
`defineProjectTests()`. The project needs `vitest` and `@codenotch/sdk` among its
`devDependencies`, as a new project has them, with `vitest` `~4.0.18`, and Node.js 22.13 or
later.

## The test report

Every run writes the report to `tests/test-report.json`, and replaces the previous one.

| Field | What it is |
| --- | --- |
| `project`, `projectVersion` | The project tested, and its version |
| `runtimeVersion` | The version of the runtime that ran the tests |
| `startedAt`, `finishedAt`, `durationMs` | When the run started and ended, and how long it took |
| `environmentMs` | How long the environment took to come up, the deployment included |
| `success` | `true` when at least one test ran, none failed and nothing failed outside the tests |
| `counts` | `total`, `passed`, `failed`, `skipped` |
| `deploy` | `success`, and the `errors` that kept the project from compiling or installing. No test runs then |
| `errors` | What failed outside any test, such as a test file that does not load or a hook of a file: `file` and `message` |
| `tests` | One entry per test: `file`, `name`, `status` (`passed`, `failed` or `skipped`), `durationMs`, `failure`, `instances` |
| `tests[].failure` | `name`, `message`, `location` (`file`, `line`, `column`), `expected`, `actual`, `stack` |
| `tests[].instances` | The runs the test caused, in start order: `id`, `process`, `state`, `startedBy` (`test`, `trigger` or `call`), `origin`, and for a failed test the `journal` of its latest five runs |
| `coverage` | With `--coverage`: which processes the tests exercised, through which triggers, reaching which steps, how they ended, and the ones never started |

`cn project test --json` prints a summary of the report on the standard output: `success`,
`successCount`, `failureCount`, `skippedCount`, `reportPath`, `selection`, `deployErrors`,
`errors`, and `tests`, each with `file`, `name`, `status`, `durationMs` and the message of its
`failure`.
