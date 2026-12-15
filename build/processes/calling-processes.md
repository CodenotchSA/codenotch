# Call other processes

A process can start another process and use its output as a step of its own run: to reuse a
process, to split long work into parts, or to run several parts in parallel. This page shows
`ctx.call`, the handle it returns, and how failures and cancellations cross from one run to
the other.

## Before you begin

- [What a process is](README.md).
- [Wait, signal and combine](waits-and-signals.md), for the events a run sends.

## Call a process and use its output

Pass `ctx.call` the handle that `process()` returned, and the input. Awaiting the call waits
for the child's output, typed from the child's declaration. The child must list
[`call()`](triggers.md#start-a-process-by-its-id) among its triggers, or declare no trigger:

```ts
// processes/billing.process.ts
import { api, call, process, signal } from '@codenotch/process';

export const issueInvoice = process({
    id: 'IssueInvoice',
    description: 'Issues the invoice of an order',
    auth: { scope: 'internal', roles: ['Accountant'] },
    trigger: [api.post('/orders/{orderId}/invoice'), call()],
    run: async (ctx, input: { orderId: string; amount: string; customerEmail: string }): Promise<{ invoiceId: string }> => {
        const invoiceId = ctx.uuid();
        await ctx.tables.Invoice.write(invoiceId, {
            Number: `INV-${input.orderId}`,
            CustomerEmail: input.customerEmail,
            Amount: input.amount,
            DueDate: ctx.now().plus({ days: 30 }).toISOString(),
            PaidAt: null,
        });
        await ctx.sendSignal('billing.invoice.issued', { invoiceId });
        return { invoiceId };
    },
});

export const closeOrder = process({
    id: 'CloseOrder',
    description: 'Invoices an order once it is delivered',
    trigger: signal('shop.order.delivered'),
    run: async (ctx, input: { orderId: string; amount: string; customerEmail: string }): Promise<{ invoiceId: string }> => {
        const { invoiceId } = await ctx.call(issueInvoice, input);
        return { invoiceId };
    },
});
```

Accountants issue invoices through the HTTP route, and `CloseOrder` issues them for delivered
orders. The child is a run of its own, with its own journal, which the portal shows next to
its parent's. It runs:

- **whatever its `auth`**: a call from the same project does not check it, so `CloseOrder`
  calls a process that only accountants may start from outside. A process with no `auth` and
  no trigger is one that only other processes start;
- **as the same user**: the child's `ctx.user` is its parent's;
- **on the same version of the code** as its parent, for a process of the same project.

## Call a process of another file

To call a process of another file, import its handle from that file, as an app does:
`import { issueInvoice } from './issue-invoice.process'`, then
`ctx.call(issueInvoice, order)`. The import brings the handles of the file's processes and
nothing else: importing a helper function from a process file fails the compile. Keep shared
code in a module of its own, as [What a process is](README.md#where-processes-live) shows.

You can also name the process by its id, and give the type of its output:

```ts
// processes/close-month.process.ts
import { process, ProcessError } from '@codenotch/process';

export const closeMonth = process({
    id: 'CloseMonth',
    description: 'Invoices every delivered order of the month',
    auth: { scope: 'internal', roles: ['Accountant'] },
    run: async (ctx, input: { orders: { orderId: string; amount: string; customerEmail: string }[] }): Promise<{ issued: number; failed: number }> => {
        let issued = 0;
        let failed = 0;
        for (const order of input.orders) {
            try {
                await ctx.call<{ invoiceId: string }>({ process: 'IssueInvoice' }, order);
                issued += 1;
            } catch (error) {
                if (error instanceof ProcessError) {
                    ctx.log.warn('order not invoiced', { orderId: order.orderId, code: error.code });
                    failed += 1;
                    continue;
                }
                throw error;
            }
        }
        return { issued, failed };
    },
});
```

## Call a process of another project

A process of another project installed on the same runtime is named by the name that project
is installed under, and its id: `ctx.call({ project: 'billing', process: 'IssueInvoice' }, order)`.
It takes the call only when it lists `call({ exported: true })`:

```ts
trigger: [api.post('/orders/{orderId}/invoice'), call({ exported: true })],
```

- Without `exported`, the call fails with a `ProcessError` of code `process.notExported`.
- When the called process declares `auth`, the user the calling run carries must satisfy it,
  with the roles that user holds on the called project. A run that no person started, such as
  one a signal or a timer started, passes a `public` process only. A refused call fails with
  the code `process.startRefused`.
- `exported` changes nothing for the routes and tools of the process: `auth` alone opens them.

## The call handle

`ctx.call` returns a handle. Await it at once, keep it and await it later, or start several
calls before awaiting any: they run in parallel. To run many, with a limit, use
[`ctx.map`](waits-and-signals.md#run-steps-in-parallel-ctxmap).

| Member | What it does |
| --- | --- |
| `await handle` | Waits for the child's output |
| `handle.waitEvent(name)` | Waits for the next event `name` the child sends. Throws a `CallCompletedError` if the child ends first |
| `handle.onEvent(name, handler)` | Calls `handler` for each event `name`, including the ones sent before. Returns an object whose `stop()` ends it |
| `handle.sendSignal(name, payload)` | Sends a signal to this child only, which it receives with `ctx.waitSignal(name)` |
| `handle.cancel(reason?)` | Stops the child: its [compensation](errors.md#undo-something-that-is-not-a-write) runs, and awaiting the handle throws a `CancelledError` |

A child still running when its parent ends is stopped with it. To start a run that outlives
its parent, pass `{ detached: true }`: `ctx.call(issueInvoice, input, { detached: true })`.

## Follow the events of a child

A child [declares events](waits-and-signals.md#send-events-to-whoever-follows-the-run) and
sends them with `ctx.sendEvent`. Its parent follows them on the handle, typed from the
declaration. Add this process to `processes/sync-accounts.process.ts`, next to the
`SyncAccounts` process it calls:

```ts
// processes/sync-accounts.process.ts
export const syncAllAccounts = process({
    id: 'SyncAllAccounts',
    description: 'Syncs every account and logs the progress',
    auth: { scope: 'internal' },
    run: async (ctx, input: { accountIds: string[] }): Promise<{ synced: number }> => {
        const sync = ctx.call(syncAccounts, { accountIds: input.accountIds });
        sync.onEvent('progress', (progress) => {
            ctx.log.info('accounts synced', { done: progress.done, total: progress.total });
        });
        return await sync;
    },
});
```

## When the child fails

| The child… | The caller's `await` throws |
| --- | --- |
| Throws a `ProcessError` | The same `ProcessError`, with its `code`, `message` and `details` |
| Throws any other error | A `CallFailedError`, whose `errorName` is the class of the error and `processId` the child's id |
| Is stopped | A `CancelledError` |
| Gets an input that does not fit its declared type | A `ProcessError` with the code `process.invalidInput` |
| Is skipped because a run holds its [concurrency key](concurrency.md) | A `ProcessError` with the code `concurrency.skipped` |
| Lists no `call()` among its triggers | A `ProcessError` with the code `process.notCallable` |
| Belongs to another project and is not exported | A `ProcessError` with the code `process.notExported` |
| Belongs to another project, and its `auth` refuses the user the run carries | A `ProcessError` with the code `process.startRefused` |

An [ephemeral process](ephemeral-processes.md) cannot be called: the call throws a
`CallFailedError`. A chain of calls stops at 9999 levels, with the message `the call chain
reached its depth limit of 9999 calls — is a process calling itself?`.

Catch what your process can handle, as `CloseMonth` does. An error left uncaught fails the
caller's run too.

## Next steps

- [Handle errors and compensate](errors.md): undo what a failed run did.
- [Limit concurrent runs](concurrency.md): keep two runs from working on the same thing.
- [Test your processes](../testing.md): test a process and the processes it calls.
