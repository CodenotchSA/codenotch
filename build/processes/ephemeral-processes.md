# Ephemeral processes

An ephemeral process runs once, live, without a journal: it answers fast, and it does not
survive a restart. Use it for quick reads, such as an HTTP endpoint or an agent tool that
looks something up. This page shows how to declare one, and what it can and cannot do.

## Before you begin

- [What a process is](README.md) and [Durable execution](durable-execution.md).

## Declare an ephemeral process

Add `kind: 'ephemeral'` to the declaration:

```ts
// processes/get-invoice-status.process.ts
import { api, Instant, process } from '@codenotch/process';

export const getInvoiceStatus = process({
    id: 'GetInvoiceStatus',
    description: 'Tells whether an invoice is paid or overdue',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.get('/invoices/{id}/status'),
    run: async (ctx, input: { id: string }): Promise<{ number: string; paid: boolean; overdue: boolean }> => {
        const invoice = await ctx.tables.Invoice.require(input.id);
        const paid = invoice.PaidAt !== null;
        return { number: invoice.Number, paid, overdue: !paid && Instant.from(invoice.DueDate).isBefore(ctx.now()) };
    },
});
```

The run reads the invoice and answers. Nothing is recorded on the way.

## What changes, compared with a durable process

| | Durable (the default) | Ephemeral |
| --- | --- | --- |
| Journal | Every step is recorded | None |
| After a restart | The run resumes where it stopped | The run is lost; what it already did stays done |
| Replay rule | Must be followed | Does not apply: `Date`, `Math.random` and `ctx.now()` are the real ones |
| `ctx.wait` | A durable wait, up to months | A real pause, within the time limit |
| Time limit | None | 120 seconds |
| Cost of a step | Written to the journal, then the run replays from the top | Nothing but your own writes |
| In the portal | A timeline of every step | No timeline |

An ephemeral run happens **at most once**: if the runtime stops in the middle, the run is
gone, and the steps it already took, such as a write or an email, are not undone. Keep
ephemeral processes for work you can lose, mostly reads. Anything that must finish stays
durable.

A run that takes longer than 120 seconds fails with the message `the run exceeded its 120 s
budget`, and an HTTP caller gets `504`.

An ephemeral process costs much less per call: no journal to write, no replay. For an HTTP
route that many callers hit, such as a read, prefer an ephemeral process.

## What an ephemeral process can do

It can read, write and query data with `ctx.table()`, `ctx.tables`, `ctx.data` and `ctx.docs`,
call HTTP APIs with `ctx.fetch`, run activities, use connectors, answer with
[`ctx.respond`](../project-api/requests-and-responses.md) or a
[stream](../project-api/streaming.md), send signals, and send messages to a
[room](../apps/rooms.md). Each write is saved at once, and stays when the run fails, unless it
was made with [`undoOnFailure`](errors.md#undo-a-write-when-the-run-fails): those writes are
undone, newest first. When the runtime stops during the run, every write stays.
`ctx.sendSignal` is how an ephemeral process hands work over to a durable one, which starts on
that signal.

It starts only from an HTTP route, an [agent tool](../project-api/agent-tools.md), a page that
joins a [room](../apps/rooms.md), or [by its id](triggers.md#start-a-process-by-its-id), when
it lists `call()`. Started by its id, it answers with its result directly, without a run to
follow.

## What it cannot do

Everything that needs a journal is refused.

**At deployment**, an ephemeral process cannot declare:

- a trigger other than `api`, `mcp.tool`, `room(…).join()` or `call()`:
  `process 'GetInvoiceStatus' is ephemeral — its triggers must be api, call, mcp or a room join (a 'timer' trigger needs a durable process)`;
- `concurrency`: `process 'GetInvoiceStatus' is ephemeral — concurrency control needs the durable engine`;
- `versioning`: `process 'GetInvoiceStatus' is ephemeral — it has no running instances to version, drop its versioning declaration`.

**At run time**, these calls throw a `ProcessError` with the code `ephemeral.unsupported`:
`ctx.waitSignal`, `ctx.waitConnectorEvent`, `waitChange` on a table or a document store, the
waits of the chat and subscription handles, a checkout's `outcome`, `ctx.userTask`,
`ctx.call`, `ctx.sendEvent`, `ctx.continueAsNew`, `ctx.patched` and `ctx.run`. The message
names the call, such as:

```text
ctx.call is not available in an ephemeral process — it needs the journal; declare kind: 'durable' (the default) to use it
```

Another process cannot call an ephemeral one with `ctx.call` either: the call fails with a
`CallFailedError` the caller can catch.

## Next steps

- [Routes](../project-api/routes.md): the HTTP endpoints ephemeral processes often serve.
- [Stream live updates](../project-api/streaming.md): one ephemeral run per open stream.
- [Durable execution](durable-execution.md): what an ephemeral process gives up.
