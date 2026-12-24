# Test your processes

Process tests check what your processes do from start to end: the runs they start, the rows
they write, the emails they send, the tasks they create. They are [vitest](https://vitest.dev)
tests that run on Node.js, on your machine. `cn project test` starts the runtime in test mode
beside them, with your project deployed into a throwaway environment, and the tests drive it.
This page shows how to write tests, run them and read their results, what a test replaces with
a mock, and how it controls the clock.

## Before you begin

- A project with at least one process: see the [Quickstart](../get-started/quickstart.md).
- The local runtime installed: `cn project test` starts it in test mode, so it does not need to
  be running. It does not install it: run `cn runtime install` first. See [Install the
  tools](../get-started/install.md).
- `vitest` and `@codenotch/sdk` among the `devDependencies` of the project. A project
  `cn project new` created has them; otherwise install them, the SDK at the version of the
  `@codenotch/process` package of your project:

```bash
npm install --save-dev vitest@~4.0.18 @codenotch/sdk@<version>
```

`<version>` is the version of `@codenotch/process` in your `package.json`, such as `1.2.4`.

The examples on this page add a process to the expenses project of the
[tutorial](../tutorials/README.md), which has an `Expense` table, a `mailer` email connector,
and the processes `SubmitExpense` and `ApproveExpense`.

## How tests run

- A test file is named `*.test.ts`, or `*.test.js`. vitest finds it anywhere in the project
  except in the folders `node_modules`, `apps`, `dist`, `build` and `.codenotch`. By convention,
  tests go in the `tests/` folder. A file named otherwise is never run.
- `cn project test` compiles the project, starts the installed runtime in test mode and deploys
  the project into a new, empty environment. Your local runtime and its data are never touched,
  and the environment is deleted at the end.
- Your processes run in the runtime, as in production. The test file runs on Node.js and drives
  them through `env`, the test environment every test receives.
- The tests run one at a time, never concurrently: the files one after another, and the tests
  of a file in the order you declare them. `test.concurrent` is refused.
- The environment is not reset between tests: the rows a test writes and the users it creates
  are still there for the next test. Seed every table a test depends on, and give each user its
  own email, or call `await env.reset()` in a `test.beforeEach`.
- Every `await env.…` call returns once the environment has settled: the runs it caused have
  ended or are waiting. Never poll the tables in a loop.

A test starts a process by its `id`. A test file can import the other modules of your project:
a `*.activity.ts` file gives the handle of the deployed activity, and a helper module its code,
to test it directly.

## Write a test

The process under test reminds the managers of an expense that is still waiting two days after
it was submitted. It starts on the signal `SubmitExpense` sends:

```ts
// processes/remind-approver.process.ts
import { process, signal } from '@codenotch/process';

export const remindApprover = process({
    id: 'RemindApprover',
    description: 'Reminds the managers of an expense still waiting after two days',
    trigger: signal('expenses.submitted'),
    run: async (ctx, input: { id: string }): Promise<{ reminded: boolean }> => {
        await ctx.wait({ days: 2 });
        const expense = await ctx.tables.Expense.require(input.id);
        if (expense.Status !== 'Submitted') {
            return { reminded: false };
        }
        await ctx.email().send({
            to: 'managers@example.com',
            subject: `Expense waiting: ${expense.Description}`,
            text: 'This expense has been waiting for your decision for two days.',
        });
        return { reminded: true };
    },
});
```

Create the file `tests/remind-approver.test.ts`:

```ts
// tests/remind-approver.test.ts
import { expect, test, type SentEmail } from '@codenotch/sdk/testing';

const expense = {
    Id: '0199f000-0000-7000-8000-000000000001',
    EmployeeId: '0199f000-0000-7000-8000-0000000000aa',
    EmployeeEmail: 'ada@example.com',
    Description: 'Train to Geneva',
    Amount: '42.50',
    Status: 'Submitted',
    SubmittedAt: '2026-03-02T09:00:00Z',
};

test('the managers are reminded of an expense still waiting', async ({ env }) => {
    await env.table('Expense').seed([expense]);
    const sent: SentEmail[] = [];
    env.email().mock({ send: (message) => { sent.push(message); } });

    await env.sendSignal('expenses.submitted', { id: expense.Id });
    await env.advance({ days: 2 });

    const [reminder] = await env.runs('RemindApprover');
    expect(reminder.output).toEqual({ reminded: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ subject: 'Expense waiting: Train to Geneva' });
});

test('nobody is reminded of an expense decided in time', async ({ env }) => {
    await env.table('Expense').seed([expense]);
    const sent: SentEmail[] = [];
    env.email().mock({ send: (message) => { sent.push(message); } });

    await env.sendSignal('expenses.submitted', { id: expense.Id });
    await env.table('Expense').write(expense.Id, { Status: 'Approved' });
    await env.advance({ days: 2 });

    const [reminder] = await env.runs('RemindApprover');
    expect(reminder.output).toEqual({ reminded: false });
    expect(sent).toHaveLength(0);
});
```

- `test` and `expect` come from `@codenotch/sdk/testing`, with every type a test names, such as
  `SentEmail`. `test(name, fn)` declares a test, and `fn` receives the environment as
  `{ env }`.
- `env.table('Expense').seed([...])` empties the table and inserts the rows.
- `env.email().mock({ send })` replaces the email connector for this test: nothing is sent,
  and the test keeps each message.
- `env.sendSignal` sends the signal as `ctx.sendSignal` would: `RemindApprover` starts and
  waits.
- `env.advance({ days: 2 })` moves the clock two days forward: the wait ends and the run
  continues.
- `env.runs('RemindApprover')` returns the runs of that process the test caused, including
  the ones a trigger started. `reminder.output` is what the run returned.
- `expect` is vitest's: `toEqual` compares the whole value, `toMatchObject` checks the fields
  it lists and ignores the others. A failed `expect` fails the test.

## Run the tests

```bash
cn project test
```

```text
 RUN  v4.0.18 /home/ada/expenses

 ✓ tests/remind-approver.test.ts (2 tests) 1012ms
   ✓ the managers are reminded of an expense still waiting  804ms
   ✓ nobody is reminded of an expense decided in time  208ms

 Test Files  1 passed (1)
      Tests  2 passed (2)

✓ 2 test(s): 2 passed, 0 failed (report: /home/ada/expenses/tests/test-report.json)
```

To run part of the tests:

| To run | Command |
| --- | --- |
| The tests of one file | `cn project test tests/remind-approver.test.ts` |
| The test declared at a line of a file, or whose body holds that line | `cn project test tests/remind-approver.test.ts:28` |
| The test with this exact name | `cn project test -n "nobody is reminded of an expense decided in time"` |
| The tests whose name matches a regular expression | `cn project test -t "^nobody"` |
| The test files whose path matches a regular expression | `cn project test -f "remind"` |

`cn project discoverTests` lists the tests of the project with their file and line. In a file,
`test.only(…)` runs only the tests marked so, and `test.skip(…)` skips one: both show in the
results.

`cn project test --watch` keeps the environment up and runs the tests again when a file
changes. A change of a test file runs its own tests again. A change of a process, an activity,
a table, a document store or the manifest compiles and deploys the project again, into an
environment as empty as a new one, and runs every test again.

`cn project test` exits with code 1 when a test fails, when a test file does not load, when a
hook throws, when no test runs, and when the project does not compile or does not install in
the environment: then no test runs, and the command lists the errors. It compares the version
of the installed runtime with the `@codenotch/process` version of your `package.json` first,
and runs nothing when they differ: see [Deploy your project](deploy.md#the-version-check).

## Read the results

vitest prints the results, and the message of each failed test. The run also writes the full
report to `tests/test-report.json`, replacing the one of the previous run:

- each test, with its status, its duration and, for a failure, its message, its line, and the
  expected and actual values;
- the runs each test caused, and for a failed test the journal of its latest five runs, step
  by step;
- what failed outside any test, such as a test file that does not load;
- whether the project installed in the environment, with the errors when it did not.

`cn project test --json` prints a summary on the standard output, and vitest's output on the
standard error: the counts, each test with its status, its duration and its failure, the
`deployErrors` that kept every test from running, and the `errors` outside any test.

`cn project test --coverage` adds to the report which processes the tests started, through
which of their triggers, the steps they reached and how they ended, and the processes no test
started. It is not a coverage of lines of code. The console says it in one line:

```text
Coverage: 6 of 7 processes exercised — never started: CrmInvoices (api get /crm/invoices)
```

To see what a run did inside a test, read its journal: `await run.journal()` returns its steps
with their inputs and results.

## Start runs and check them

`env.start` starts a process by its `id` and returns a handle on the run. It starts any process
of the project, whatever its `trigger` lists. `user` says who starts it, and the process's
`auth` is checked as in production:

- a user that `env.user` created, or a user object you write;
- `'system'`, the system user, also when you leave `user` out: it starts a process without
  `auth`, and a `public` one;
- `'anonymous'`, a caller without a credential: only a `public` process starts.

A process with an `api` trigger starts as a request to its route: `ctx.request` is set, and
`run.response` is what its caller gets. `env.start` takes `request` to give that request its
headers or its raw body.

A start the platform refuses does not reject: the handle reads `ERROR`, and `run.failure` holds
the reason:

```ts
// tests/submit-expense.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('an external user cannot submit an expense', async ({ env }) => {
    const customer = await env.user({ email: 'customer@example.com', group: 'external' });

    const run = await env.start('SubmitExpense', {
        input: { description: 'Lunch', amount: '25.00' },
        user: customer,
    });

    expect(run.failure).toMatchObject({ code: 'process.startRefused', status: 403 });
});
```

The handle reads the run:

- `await run.state()` asks where the run stands: `SUCCESS`, `ERROR`, `WAITING`…
- `run.output`, `run.failure` and `run.response` are properties, read without `await`. They
  hold what the run had reached when the last awaited call on `env` or on a run returned.
  Reading `run.output` throws the failure of a failed run.
- `await expect(run).toSucceed()` and `await expect(run).toFail(code?)` wait for the end of the
  run, then check how it ended. `await run.waitEnd()` waits the same way and returns the state
  the run ended in. All three wait 10 seconds of real time at most; `{ timeout }`, in
  milliseconds, changes that.

A failed run does not fail a test by itself: a test sees it only if it checks it, with
`toSucceed`, `toFail`, `run.output` or `run.failure`. A test that only reads tables after a run
says `await expect(run).toSucceed()` first, or a failed run shows up as a wrong table instead of
its error.

`env.user` creates a real user, with the roles you give it for this project. Every option, and
every refusal, is in the [Testing API](../reference/testing-api.md).

## Set the parameters

Every parameter the manifest declares has a value in a test, so the project always installs:

- every connector parameter is bound to a fake of its kind, described in [What a test
  mocks](#what-a-test-mocks);
- a required parameter without a default gets a placeholder: `test-<name>` for a string or a
  secret, `0` for a number, `false` for a boolean. An optional parameter without a default has
  no value, as in production.

`env.setParams({ approvalThreshold: 500 })` sets parameters for every run started after it,
those a timer, a signal or an event starts included. The `params` of `env.start` apply on top,
for that run only.

## Seed and check data

`env.table(name)` and `env.doc(store)` give a handle on a table or a document store:

- `seed(rows)` empties it and inserts the rows. A column a row leaves out takes its default.
- `rows()` returns every row, `get(id)` one row or `null`.
- `write(id, data)`, `patch(id, ops)` and `delete(id)` change one row as a process would. On
  a table that sends [change signals](data/change-signals.md), a run waiting for a change of
  that row continues, and a process started by changes starts. `seed` sends none.

To seed the same rows before each test of a file, register a hook:
`test.beforeEach(async ({ env }) => { … })`. `await env.reset()` empties every table and
document store, the users, credits, meter usage, subscriptions, user tasks and renderings at
once.

A write a run made stays when the run fails, unless it asked for its undo with `undoOnFailure`.
See [Handle errors and compensate](processes/errors.md).

## What a test mocks

A test replaces only the outside world: the connectors, the outbound HTTP calls and your own
activities. A mock receives what the process sent and returns what the step returns.

| To replace | Use |
| --- | --- |
| A connector: email, SMS, chat, payment, LLM, decision, HTTP API, Git, command, object storage, file transfer, signing key | `env.email().mock({ send })`, `env.http('crm').mock({ fetch })`, `env.decision().mock({ ask })`, … Name the connector parameter when the project has several of a kind: `env.email('mailer')` |
| An HTTP call of `ctx.fetch` | `env.onFetch('https://api.example.com/rates/*', (request) => ({ status: 200, body: { rate: '0.94' } }))` |
| One of your activities | `env.mock(activity, fn)`, with the activity imported from its `*.activity.ts` file |

For example, this process sends each submitted expense to a CRM, through an `http` connector
the manifest declares as `{ "name": "crm", "type": "connector", "kind": "http" }`:

```ts
// processes/sync-expense.process.ts
import { process, signal } from '@codenotch/process';

export const syncExpense = process({
    id: 'SyncExpense',
    description: 'Sends each submitted expense to the CRM',
    trigger: signal('expenses.submitted'),
    run: async (ctx, input: { id: string }): Promise<{ status: number }> => {
        const expense = await ctx.tables.Expense.require(input.id);
        const response = await ctx.http('crm').fetch('/expenses', {
            method: 'POST',
            body: { id: input.id, amount: expense.Amount },
        });
        return { status: response.status };
    },
});
```

Its test answers the CRM in place of the real one:

```ts
// tests/sync-expense.test.ts
import { expect, test, type HttpConnectorRequest } from '@codenotch/sdk/testing';

test('a submitted expense reaches the CRM', async ({ env }) => {
    await env.table('Expense').seed([{
        Id: '0199f000-0000-7000-8000-000000000003',
        EmployeeId: '0199f000-0000-7000-8000-0000000000aa',
        EmployeeEmail: 'ada@example.com',
        Description: 'Train to Zurich',
        Amount: '38.00',
        Status: 'Submitted',
        SubmittedAt: '2026-03-02T09:00:00Z',
    }]);
    const posted: HttpConnectorRequest[] = [];
    env.http('crm').mock({
        fetch: (request) => {
            posted.push(request);
            return { status: 201, body: { ok: true } };
        },
    });

    await env.sendSignal('expenses.submitted', { id: '0199f000-0000-7000-8000-000000000003' });

    const [sync] = await env.runs('SyncExpense');
    await expect(sync).toSucceed();
    expect(posted).toContainMatch({ method: 'POST', path: '/expenses' });
});
```

`toContainMatch`, added to vitest's `expect`, passes when one item of the array has the fields
it lists.

- A connector mock must answer every method your processes call: a method it leaves out fails
  the step with `activity.notMocked`. A mock that throws fails the step as a real failure
  would, so you can test how a process handles an error.
- When several `env.onFetch` patterns match a URL, the one registered last answers. A
  `ctx.fetch` that no stub answers fails with `fetch.refused`, unless `env.allowFetch(pattern)`
  lets it reach the network.
- A connector you do not mock is a fake of its kind: an email, an SMS or a chat message is
  accepted and sent nowhere; object storage, file transfer and Git keep what they receive in
  memory; a signing key signs with a key of its own; a payment goes to a test provider. The
  LLM, decision and HTTP connectors refuse every call until the test mocks them, and a database
  connector refuses every query. Every connector parameter is bound, so
  `ctx.connectors.isBound` answers `true`. `env.unbind(binding)` removes a binding, to test what
  a process does when a connector is not bound: `ctx.connectors.isBound` then answers `false`.

Everything else runs for real: tables, document stores and queries, user tasks, credits,
meters, subscriptions, the rendering of templates and web push. A PDF is a placeholder page, a
push reaches no device, and the search by meaning is simplified and uses no AI. `env.mock`
refuses these steps. Set up what they read instead, with `seed`, `env.credits.grant`,
`env.meter.add` or `env.subscriptions.activate`, and read what a run passed to them with
`run.activityCalls`, such as `await run.activityCalls('render.template')`.

## Control the time

A test has its own clock, and every run of the test lives on it, ephemeral or durable:
`ctx.now()` reads it, `ctx.wait` and `ctx.waitUntil` end on it, timer triggers fire on it, and
the `CreatedAt` and `UpdatedAt` columns of the rows take its time.

The clock runs, from the current time. A run waiting a few seconds goes on by itself:
`await expect(run).toSucceed()` waits for it. To jump forward, call `env.advance`: it takes an
ISO 8601 duration such as `'P3D'`, milliseconds, or an object such as `{ hours: 6 }`. Months and
years are refused: give days instead. Timers fire, waits end and timer triggers start their
runs, as if the time had passed, at no cost in real time.

`env.pinClock(instant)` starts the clock at an instant instead, and
`env.pinClock(instant, { freeze: true })` holds it there: only `env.advance` moves it. Call it
before the test seeds, starts or sends anything, a `test.beforeEach` hook included: afterwards
it is refused. The project's timer triggers are set from that instant. `env.now()` returns the
current time of the test.

Freeze the clock when a test compares an exact time, or checks what a run does before a wait
is over:

```ts
// tests/remind-approver-clock.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('the reminder waits two full days', async ({ env }) => {
    env.pinClock('2026-03-02T09:00:00Z', { freeze: true });
    await env.table('Expense').seed([{
        Id: '0199f000-0000-7000-8000-000000000002',
        EmployeeId: '0199f000-0000-7000-8000-0000000000aa',
        EmployeeEmail: 'ada@example.com',
        Description: 'Hotel in Basel',
        Amount: '180.00',
        Status: 'Submitted',
        SubmittedAt: '2026-03-02T09:00:00Z',
    }]);

    await env.sendSignal('expenses.submitted', { id: '0199f000-0000-7000-8000-000000000002' });
    const [reminder] = await env.runs('RemindApprover');

    await env.advance({ days: 1, hours: 23 });
    expect(await reminder.state()).toBe('WAITING');

    await env.advance({ hours: 1 });
    await expect(reminder).toSucceed();
});
```

The two 120-second limits of production hold on the clock of the test. Once 120 seconds pass
without an answer, `run.response` reads `504`, as the caller of an `api` route does. An
ephemeral run still going 120 seconds after its start fails with a `CancelledError`.

`fn.DateNow()` and `fn.DateTimeNow()` in a query condition read the clock of the database,
which a test does not move. To test a rule on the age of a row, compare with `ctx.now()` passed
as a value, and advance the clock past it.

## Deliver events and complete tasks

| To simulate | Use |
| --- | --- |
| A signal of your project | `env.sendSignal(ref, data)` |
| An event of a connector, such as a payment that succeeded | `env.connectorEvent.payment.succeeded({ paymentRef, reference })` |
| A subscription that lapses, renews, starts or expires | `env.subscriptionEvent.lapsed('premium', { user })` |
| A person completing a user task | `env.userTask(id).complete({ … })` |
| A person cancelling a user task | `env.userTask(id).cancel()` |

A task's id is the one the process created it with: read it with
`(await run.activityCalls('userTask.create'))[0].id`. Completing a task checks the answer
against the task's form, as the portal does, and the waiting run continues.

## Configure vitest

`cn project test` runs with the configuration of `@codenotch/sdk/vitest` when the project has
none. To let your editor's vitest integration find the tests, or to change a setting, add a
`vitest.config.mts` at the root of the project:

```ts
// vitest.config.mts
import { defineProjectTests } from '@codenotch/sdk/vitest';

export default defineProjectTests();
```

A `vitest.config.*` or `vite.config.*` at the root of the project is always used, so it must
export `defineProjectTests()`. It takes two options:

| Option | What it is |
| --- | --- |
| `include` | The test files, as glob patterns. Default: `['**/*.test.ts', '**/*.test.js']` |
| `testTimeout` | The time one test may take, in milliseconds. Default: `120000`, two minutes |

vitest also finds the test files of a hidden folder, such as a git worktree under `.claude/`,
and of another project inside this one. To leave them out, list your own:
`defineProjectTests({ include: ['tests/**/*.test.ts'] })`.

## Next steps

- [Testing API](../reference/testing-api.md): every member of `env`, of the run handle and of
  `expect`.
- [Automate with CI](ci.md): run the tests on every change.
- [Run tests](../vscode/tests.md) from VS Code.
