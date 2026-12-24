# Stream live updates

A route can answer with a live stream instead of a body: the page that called it receives an
event each time one of your signals is sent, or each time a record changes, and reloads what
it shows. This page shows both kinds of stream, the events a client receives, and the rules a
stream follows. The streams use Server-Sent Events, which every browser reads with
`EventSource`.

## Before you begin

- [Expose an API](README.md): routes and who may call them.
- [Wait, signal and combine](../processes/waits-and-signals.md): what signals are.
- To stream the changes of a table, the table must emit change signals. See [React to data
  changes](../data/change-signals.md).

## Stream your signals

`ctx.streamSignals(refs)` keeps the response open and forwards every signal sent under those
refs. This route gives your staff a live feed of submitted and decided expenses:

```ts
// processes/expense-updates.process.ts
import { api, process } from '@codenotch/process';

export const expenseUpdates = process({
    id: 'ExpenseUpdates',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/updates'),
    run: async (ctx): Promise<void> => {
        await ctx.streamSignals(['expenses.submitted', 'expenses.decided']);
    },
});
```

The processes that change expenses send the signals: the tutorial's `SubmitExpense` sends
`ctx.sendSignal('expenses.submitted', { id })`, and the process where a manager decides can
send `ctx.sendSignal('expenses.decided', { id })`. Refs are hierarchical: `expenses.decided`
also receives `expenses.decided.<id>`.

- Give 1 to 20 refs, all of your own signals. The runtime's events, such as record changes,
  have their own streams: see the next section.
- A stream is the answer of the run: a run either streams or calls `ctx.respond`, once. The
  run goes on to its end; the stream stays open until the client leaves, for an hour at most.
- `kind: 'ephemeral'` suits a stream route: nothing is recorded for each connection.

The process decides who may follow what. It runs under the route's `auth`; check the caller
against what it asks for (`ctx.user`, the owner of a record) before you start the stream, and
stream only refs whose payloads the caller may see. Here every internal user may read every
expense, so the feed shows them nothing new. Signal refs are shared by every project of the
runtime: start yours with a prefix of your project, such as `expenses.`.

## Stream the changes of a record

When the access policy of a table already says who may follow it, a page needs no route: see
[Follow the changes of a table](../apps/react.md#follow-the-changes-of-a-table). Write one when
a rule of your own decides.

A table handle streams the committed changes of one record, or of every record when you give
no id. Here an employee follows their own expense:

```ts
// processes/follow-expense.process.ts
import { api, process, ProcessError } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export const followExpense = process({
    id: 'FollowExpense',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/expenses/{id:guid}/changes'),
    run: async (ctx, input: { id: string }): Promise<void> => {
        const expense = await ctx.table(Expense).require(input.id);
        if (expense.EmployeeId !== ctx.user.id) {
            throw new ProcessError('expense.notYours', { status: 403, message: 'This expense is not yours.' });
        }
        await ctx.table(Expense).streamChanges(input.id);
    },
});
```

An unknown id ends the run with `404` and someone else's expense with `403`, before any
stream opens. A document store streams the same way, with `ctx.doc(store).streamChanges(id)`.

## Read the stream in a page

A page of your app opens the stream with `cn.follow`, which sends the person's session and
calls a handler for each event. Add this effect to the component of [Step 4 of the
tutorial](../../tutorials/build-the-page.md), next to its `refresh` function:

```tsx
// apps/index.tsx
useEffect(() => {
    const stream = cn.follow('/updates', {
        onReady: () => void refresh(),
        onSignal: () => void refresh(),
    });
    return () => stream.dispose();
}, []);
```

`'/updates'` is the route of the process, under the project's API. A signal stream calls
`onSignal`, a change stream `onChange`: give the handler of the stream you open. Both call
`onReady` first.

The stream is a hint, the API is the truth. Nothing is kept for a client while it is
disconnected, so reload what the page shows in `onReady`, which comes at each new connection,
and on every event. The browser reconnects by itself when a stream ends. When it gives up,
because the route refuses the stream, `onError` comes with `closed` set to `true`. See [Build a
React app](../apps/react.md#follow-a-live-stream).

A page without `@codenotch/react` reads the same stream with `EventSource`: open
`/<uri>/api/updates`, `<uri>` being the project's uri, and listen to the events `ready`,
`signal` and `change`. `EventSource`
cannot send headers. A client that authenticates with an API token, such as a device, reads the
stream with `fetch` instead: see the reader in [Follow a process
run](../../platform-api/following-runs.md#read-the-stream-in-code).

## The events

Every stream starts with a `ready` event, sent once the stream follows its refs: a signal sent
right after it is never missed. Then a signal stream sends one `signal` event per signal:

```text
event: ready
data: {"signals":["expenses.submitted","expenses.decided"]}

event: signal
id: 3f2a8c1e-5b7d-4e0f-9a6b-2c4d8e1f0a3b
data: {"ref":"expenses.submitted","at":"2026-10-28T10:00:00.000Z","payload":{"id":"9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c"}}
```

A change stream sends one `change` event per committed change. It names the fields that
changed and who changed them, never their values: read the record to see them.

```text
event: ready
data: {"changes":{"project":"expenses","datastore":"expense","kind":"table","id":"9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c"}}

event: change
id: 7b1e4d2c-8a3f-4b5e-9c6d-0e1f2a3b4c5d
data: {"project":"expenses","datastore":"expense","kind":"table","recordId":"9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c","op":"updated","fields":["Status"],"by":{"user":null,"instance":"5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a"},"at":"2026-10-28T10:00:00.120Z"}
```

`op` is `created`, `updated` or `deleted`. `by.user` is the person who wrote through the API or
the portal, `by.instance` the run that wrote.

## Rules of a stream

- While nothing happens, the runtime sends a comment line, `: keep-alive`, every 20 seconds,
  so that proxies keep the connection open.
- The runtime closes a stream after one hour. The client reconnects, and the process checks
  access again.
- A client that stops reading is disconnected after 256 unread events.
- When a runtime holds too many open streams, a new one is refused with `503` and
  `Retry-After: 5`. The operator sets the limit, per node, with
  `SIGNAL_STREAM_MAX_CONNECTIONS`. See
  [Configuration variables](../../reference/configuration.md).
- A proxy in front of the runtime must not buffer `text/event-stream` answers. The runtime
  sends `X-Accel-Buffering: no`, which nginx follows.
- An AI agent's tool call cannot carry a stream: a process that streams is a route only.

## Next steps

- [Follow a process run](../../platform-api/following-runs.md): the stream of one run's events.
- [React to data changes](../data/change-signals.md): start or wake processes on changes.
