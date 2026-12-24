# Start a process: triggers

A trigger says what starts a process: an HTTP request, an AI agent's tool call, a page that
joins a room, a signal, a schedule, a deployment, an event of the platform, or a start by its
id. This page lists every trigger, shows how to declare one or several, and explains who may
start a process.

## Before you begin

- [What a process is](README.md).

## Every trigger

Declare triggers with the `trigger` key of `process()`. Import the functions from
`@codenotch/process`. A run starts only through a trigger its process lists:

| Trigger | Starts a run when… | The run's input |
| --- | --- | --- |
| `api.get(route)`, `api.post`, `api.put`, `api.delete` | An HTTP request matches the route, under `/<uri>/api/` | The path parameters, the query and the body, merged |
| `mcp.tool(name, { description })` | An AI agent calls the tool | The tool's arguments |
| `room(ExpenseRoom).join()` | A page asks to join a room of this type | `{ room }`, the id of the room |
| `signal(ref)` | A signal named `ref`, or below it, is sent | The signal's payload |
| `timer(schedule, options?)` | The schedule is due | A `TimerOccurrence` |
| `install(options?)` | The project is deployed | An empty object, `{}` |
| `call(options?)` | Another process of the project calls it, or a person starts it by its id. The default | What the caller sends |
| `table(Invoice, id?)`, `document(Notes, id?)` | A record of the table or document store changes | The change |
| `connectorEvent.payment.succeeded()` and the other connector events | A connector receives an event from its service | The event |
| `subscriptionEvent.lapsed(plan)` and the other transitions | A subscription changes term | The transition |
| `userTaskEvent.completed()`, `userTaskEvent.cancelled()` | A user task of the project ends | The task's end |

A process without `trigger` has `call()`. An empty list, `trigger: []`, lists nothing: the
deployment warns `process '<process-id>' lists no trigger (trigger: []) — nothing can start it`,
and nothing starts the process.

## Start a process by its id

`call()` lets a process be started by its id:

- by the other processes of the project, with [`ctx.call`](calling-processes.md);
- by the people its `auth` admits, through the start endpoint: the **Run** button of the
  process in the portal, `cn project run`, an app's `cn.startProcess`, and
  `POST /<uri>/processes/<process-id>/instances` of the [platform
  API](../../platform-api/following-runs.md).

A process that declares no `trigger` has it. A process that declares triggers lists it beside
them, as `RecomputeStock` does below with its timer.

A process whose triggers list no `call()` is started by its triggers only:

- the start endpoint answers `404` with `Process '<process-id>' of project '<project>' is not
  started by its id: its trigger lists no call()`;
- `ctx.call` fails with a `ProcessError` of code `process.notCallable`, and the compiler refuses
  the process's handle in `ctx.call`.

`call({ exported: true })` also lets the processes of other projects call the process: see
[Call other processes](calling-processes.md#call-a-process-of-another-project).

## HTTP routes

`api.post('/invoices')` makes the process an endpoint at `POST /<uri>/api/invoices`. Write a
path parameter in braces, `/invoices/{id}`: it arrives in the input as `input.id`. See
[Routes](../project-api/routes.md) for the route syntax and [Requests, responses and
errors](../project-api/requests-and-responses.md) for what the caller gets.

## Agent tools

`mcp.tool('find_invoice', { description: '…' })` makes the process a tool of the project's
MCP endpoint, for AI agents. See [Expose tools to AI agents](../project-api/agent-tools.md).

## Rooms

`room(ExpenseRoom).join()` makes the process decide who joins the rooms of a type, where the
pages of your app exchange live messages. See [Exchange live messages in a
room](../apps/rooms.md).

## Signals

`signal('billing.invoice.issued')` starts a run each time a process sends that signal with
`ctx.sendSignal`, and the payload of the signal is the input. Names are hierarchical:
`signal('billing')` also hears `billing.invoice.issued`. See [Wait, signal and
combine](waits-and-signals.md#signals).

## Timers

`timer(schedule)` starts a run each time the schedule is due. A schedule is one of:

| Schedule | Example | Starts a run |
| --- | --- | --- |
| An ISO-8601 duration | `'PT15M'`, `'P1D'` | Every 15 minutes, or every day, counted from the deployment |
| A repeating interval | `'R/2026-01-05T06:00:00Z/P1D'`, `'R/PT4H'` | Every period, from its start date when it gives one |
| A cron expression | `'0 18 * * 1-5'` | At 18:00 every weekday |

A cron expression has five fields: minute, hour, day of the month, month and day of the
week. A field takes `*`, a list (`1,15`), a range (`1-5`), a step (`*/15`) or a name (`JAN`,
`MON-FRI`). The day of the month also takes `L` (the last day) and `15W` (the weekday nearest
the 15th), the day of the week `5L` (the last Friday) and `1#2` (the second Monday). Restrict
the day of the month or the day of the week, never both. `@yearly`, `@annually`, `@monthly`,
`@weekly`, `@daily`, `@midnight` and `@hourly` stand for their five fields. There is no field
for seconds: for a shorter cadence, use a duration.

A cron expression is read in UTC. To read it on a local clock, give an IANA time zone:

```ts
// processes/send-daily-digest.process.ts
import { process, timer, type TimerOccurrence } from '@codenotch/process';

export const sendDailyDigest = process({
    id: 'SendDailyDigest',
    description: 'Announces the daily digest at 18:00, Zurich time, on weekdays',
    trigger: timer('0 18 * * 1-5', { timeZone: 'Europe/Zurich' }),
    run: async (ctx, input: TimerOccurrence): Promise<void> => {
        ctx.log.info('digest due', { dueAt: input.dueAt, missed: input.missed });
        await ctx.sendSignal('newsroom.digest.due', { dueAt: input.dueAt });
    },
});
```

When the clock moves forward for daylight saving time, a run due in the skipped hour starts
once, when the clock jumps. When the clock moves back, a run due in the repeated hour starts
once, unless the minute or hour field is `*`, a range or a step: then it starts at both
passes. `timeZone` applies to cron expressions only.

The input of a timer run is a `TimerOccurrence`: `dueAt`, when the run was due, `firedAt`,
when it started, and `missed`, how many later occurrences it stands for.

To start a timer process before its schedule is due, list `call()` beside its timer, and give
it an `auth` for the people who may do it:

```ts
// processes/recompute-stock.process.ts
import { call, process, timer, type TimerOccurrence } from '@codenotch/process';

export const recomputeStock = process({
    id: 'RecomputeStock',
    description: 'Announces the nightly stock count, or an earlier one when a manager asks',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: [timer('0 2 * * *'), call()],
    run: async (ctx, input: TimerOccurrence): Promise<void> => {
        await ctx.sendSignal('stock.count.due', { dueAt: input.dueAt });
    },
});
```

`cn project run RecomputeStock` with no input then gives the run an occurrence due now,
`{ dueAt, firedAt, missed: 0 }`.

**Missed occurrences.** While the runtime is stopped, occurrences pass. The `missed` option
says what happens when it starts again:

- `'one'` (the default): one run for the whole gap, its input's `missed` counting the others;
- `'all'`: one run per missed occurrence, one after the other, until the schedule catches up;
- `'none'`: no run for the gap; the schedule resumes at the next occurrence.

A schedule the runtime cannot read refuses the deployment, such as:

```text
'hourly' is not a valid timer schedule — use an ISO-8601 duration ('PT1H'), a repeating interval ('R/…/P1D') or a cron expression ('0 6 * * 1-5')
```

## After a deployment

`install()` starts a run after every successful deployment of the project: the first install
and every update. `install({ once: true })` starts it only on the deployment that brings the
process: the project's first install, or the update that adds the process to it. Use it for
the data a project needs to start with:

```ts
// processes/seed-categories.process.ts
import { install, process } from '@codenotch/process';

const DEFAULT_CATEGORIES = [
    { id: '6f1c2a40-0000-4000-8000-000000000001', name: 'Travel' },
    { id: '6f1c2a40-0000-4000-8000-000000000002', name: 'Meals' },
    { id: '6f1c2a40-0000-4000-8000-000000000003', name: 'Equipment' },
];

export const seedCategories = process({
    id: 'SeedCategories',
    description: 'Creates the default expense categories',
    trigger: install({ once: true }),
    run: async (ctx): Promise<{ seeded: number }> => {
        for (const category of DEFAULT_CATEGORIES) {
            await ctx.tables.Category.write(category.id, { Name: category.name });
        }
        return { seeded: DEFAULT_CATEGORIES.length };
    },
});
```

The fixed ids make the process safe to run twice: a second run writes the same rows. When an
install run fails, the deployment reports the error, but it is not undone.

An install run has no caller to give it an input: it receives an empty object, `{}`. Declare
no input type, as above, or one that accepts an empty object, such as `Record<string, never>`
or a type whose properties are all optional. When the input type requires a property, such as
`input: { region: string }`, the install run is refused and the deployment fails with the
reason:

```text
the input of process 'SeedCategories' does not fit its declared input type: /region: required
```

## Platform events

The platform's own events start processes through typed functions, which also type the input.
Each has its page:

| Event | Triggers | See |
| --- | --- | --- |
| A record of a table or document store changes | `table(Invoice)`, `table(Invoice, id)`, `document(store)` | [React to data changes](../data/change-signals.md) |
| A payment event | `connectorEvent.payment.succeeded()`, `.failed()`, `.checkoutCompleted()`, `.refundSucceeded()`… | [Take payments](../monetization/payments.md) |
| A chat message | `connectorEvent.chat.message()` | [Connectors](../integrations/README.md) |
| A subscription changes term | `subscriptionEvent.activated(plan)`, `.renewed`, `.lapsed`, `.expired` | [Subscriptions](../monetization/subscriptions.md) |
| A user task ends | `userTaskEvent.completed()`, `userTaskEvent.cancelled()` | [Ask a person: user tasks](../user-tasks.md) |

## Several triggers

An array makes a process reachable several ways. `ctx.request` is `null` unless an HTTP
request started the run. In a process whose every trigger is an HTTP route, `ctx.request` is
never `null`, and its type says so.

```ts
// processes/record-payment.process.ts
import { api, process, signal } from '@codenotch/process';

export const recordPayment = process({
    id: 'RecordPayment',
    description: 'Marks an invoice as paid',
    auth: { scope: 'internal', roles: ['Accountant'] },
    trigger: [signal('billing.payment.received'), api.post('/invoices/{invoiceId}/payments')],
    run: async (ctx, input: { invoiceId: string }): Promise<{ paidAt: string }> => {
        const paidAt = ctx.now().toISOString();
        await ctx.tables.Invoice.write(input.invoiceId, { PaidAt: paidAt });
        ctx.log.info('payment recorded', { invoiceId: input.invoiceId, from: ctx.request === null ? 'signal' : 'api' });
        return { paidAt };
    },
});
```

## Who may start a process

`auth` names the people who may start a process: through its HTTP routes, through its agent
tools, by joining a room, and by its id when it lists `call()`. The runtime checks it before
your code runs.

| `scope` | Who may start the process |
| --- | --- |
| `public` | Anyone, signed in or not |
| `external` | Any signed-in user, staff included |
| `internal` | Your organisation's users, and API tokens with an identity of their own |

`roles` narrows `external` and `internal`: the caller must hold at least one of the roles
listed. Roles are the ones your manifest declares, given to users in the portal. Role names
match without regard to case, and a name that is not a role of your manifest matches nobody.

The other starts do not check `auth`: a signal, a schedule, a deployment or an event starts
the process whatever it says, and so does `ctx.call` from a process of the same project. A
call from another project checks it on the user the calling run carries: see [Call other
processes](calling-processes.md#call-a-process-of-another-project).

A process with an HTTP route, an agent tool or a `room(…).join()` trigger must declare `auth`.
The deployment refuses it otherwise:

```text
process 'RecordPayment': an api route is called by people and the process declares no auth — say who may call it, e.g. auth: { scope: 'internal' }
```

A process that no person starts, such as one a signal or a schedule starts, needs no `auth`.
`auth` names people only: a scope other than `public`, `external` or `internal` refuses the
deployment.

A process without `auth` is never started by a person: not by an administrator, not by an API
token, on a development runtime as in production. To try one from the portal, give it an
`auth` while you build it.

A refused start answers `401` with `Authentication required` when the caller sent no valid
credentials, and `403` with `The caller is not allowed to start this process` when the caller
is known but not allowed. An API token also needs a scope that covers the start: see [API
tokens](../../platform-api/api-tokens.md).

## Next steps

- [Wait, signal and combine](waits-and-signals.md): send signals and wait for them.
- [Limit concurrent runs](concurrency.md): decide what happens when a process starts twice.
- [Expose an API](../project-api/README.md): make processes HTTP endpoints.
