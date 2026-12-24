# React to data changes

A table or a document store can announce every change of its records. An app then keeps what it
shows up to date, and a process waits for the next change of a record, starts on every change,
or streams the changes. This page shows each way, what a change carries, and the rules that
keep a process from waking itself up.

## Before you begin

- A table or a store to watch: see [Declare a table](tables.md) or [Document
  stores](document-stores.md). The examples use the `Invoice` table of [Declare a
  table](tables.md).
- How processes start and wait: see [Start a process: triggers](../processes/triggers.md) and
  [Wait, signal and combine](../processes/waits-and-signals.md).

## Turn on change signals

Add `signals: true` to the declaration, next to `name`, in `defineEntity()` or
`defineDocument()`, and deploy. From then on, every committed change of a record sends a
signal: a record created, updated or deleted, whoever made the change, a process, an API call
or a person in the portal.

- A table or a store that does not turn them on sends nothing, and costs nothing. A wait on it
  never ends, and a trigger on it never starts a run.
- A table that turns them on pays for each change: the runtime also writes the signal, and one
  delivery for each run or trigger that listens. Turn them on for records that change at a
  human pace, such as an invoice's status, not for a table written on every request.
- Each deployment applies the flag as declared: deploying without it stops the signals.

## What a change carries

A change says what happened, never what the record holds:

```text
{
    project: 'billing',
    datastore: 'Invoice',
    kind: 'table',                       // or 'document'
    recordId: '0199f000-0000-7000-8000-0000000000a1',
    op: 'updated',                       // 'created', 'updated' or 'deleted'
    fields: ['Status', 'PaidAt'],        // the top-level fields the write touched, empty for a delete
    by: { user: null, instance: '…' },   // the user behind an API write, or the run behind a process write
    at: '2026-10-22T09:30:03.120Z',
}
```

Its type is `RecordChange`, from `@codenotch/process`. When the record's content matters, read
it after the change: you get its current state, which may be newer than the change.

## Wait for the next change

In a running process, `waitChange()` waits for the next change of one record, or of any record
without an id:

```ts
const first = await ctx.race({
    change: ctx.table(Invoice).waitChange(input.invoiceId),
    timeout: ctx.wait({ days: 30 }),
});
if (first.key === 'change' && first.value.fields.includes('Status')) {
    const invoice = await ctx.table(Invoice).require(input.invoiceId);
    ctx.log.info('invoice changed', { status: invoice.Status });
}
```

The wait is durable, like every wait of a process: it survives restarts and can last for
months. `ctx.doc(Preferences).waitChange(id)` does the same on a document store.

## Start a process on every change

The `table()` trigger starts a run for each change of the table, with the change as input:

```ts
// processes/on-invoice-change.process.ts
import { process, table, type RecordChange } from '@codenotch/process';
import { Invoice, type IInvoice } from '../tables/invoice.table';

export const onInvoiceChange = process({
    id: 'OnInvoiceChange',
    trigger: table(Invoice),
    run: async (ctx, change: RecordChange<IInvoice>): Promise<void> => {
        if (change.op !== 'updated' || !change.fields.includes('Status')) {
            return;
        }
        const invoice = await ctx.table(Invoice).read(change.recordId);
        if (invoice?.Status === 'Paid') {
            ctx.log.info('invoice paid', { number: invoice.Number });
        }
    },
});
```

- No `auth`: no person starts this process, only the changes of the table.
- `table(Invoice, invoiceId)` listens to one record only.
- `document(Preferences)` listens to a document store.
- `table('Invoice', null, { project: 'billing' })` names the project that owns the table, when
  it is another project.

## Follow the changes from an app

A page follows a table, a document store or one record with `cn.subscribe`, without a process:

```tsx
const live = cn.subscribe([cn.tables.Invoice, { of: cn.tables.Customer, id: customerId }]);
live.on('ready', reload);
live.on('change', reload);
```

`reload` stands for your own function, which reads again what the page shows. [Build a React
app](../apps/react.md#follow-the-changes-of-a-table) has a complete component.

The [access policy](access-policies.md) decides who may follow what, by the `read` it gives the
visitor:

| `read` | Following the whole table or store | Following one record |
| --- | --- | --- |
| `'all'` | Every change | Its changes |
| `'rls'` | The changes of the records granted to the visitor | Its changes when the record is granted to the visitor, refused otherwise |
| `'none'` | Refused | Refused |

- **One refused source refuses the whole subscription.** So does a table or a store that does
  not turn its change signals on.
- **The rights are checked again** each time the page reconnects, at least once an hour.
- **A page never learns who made a change**, unlike a process.
- **A grant is not a change.** Someone who is given a record hears of it at its next change.

## Stream the changes to an app

When a rule of your own decides who follows the changes, let a process check it. A process
started by an HTTP request can answer with a live stream of the changes, as Server-Sent
Events, instead of a body:

```ts
// processes/follow-invoices.process.ts
import { process, api } from '@codenotch/process';
import { Invoice } from '../tables/invoice.table';

export const followInvoices = process({
    id: 'FollowInvoices',
    auth: { scope: 'internal' },
    trigger: api.get('/invoices/changes'),
    run: async (ctx): Promise<void> => {
        await ctx.table(Invoice).streamChanges();
    },
});
```

The caller receives a `ready` event once the stream is live, then one `change` event per
change. Pass an id to `streamChanges()` to follow one record. See [Stream live
updates](../project-api/streaming.md).

## Rules

- **One write, one change.** A bulk write sends one change per row it touches. A `table()`
  trigger starts one run per change: on a busy table, prefer one process that waits in a loop
  and handles the changes it receives.
- **A process hears its own writes.** A process that writes the table it listens to must react
  on the fields it reads, never on the ones it writes, or it wakes itself up forever. In a wait
  loop, skip the changes whose `by.instance` is `ctx.instanceId`.
- **Only writes made through Codenotch count.** A change made directly in the database sends
  nothing, and neither does the deletion of an expired record by a
  [retention](tables.md#how-long-rows-live). The records an [import](export-and-import.md)
  creates or updates send their changes.
- **A change is sent once.** When the runtime stops right after a write, the change is sent a
  few minutes late, never twice. A failure at the very moment the change is sent can still lose
  it: when every change matters, read the data to reconcile.
- **No dot in names.** A change is addressed by project, table or store, and record, so a table
  or store name cannot contain `.`.

## Record changes in the audit trail

A document store declared with `audit: true` records every write and delete in the runtime's
audit trail: who made it, which document and when, never the values. Administrators read and
export these events on the portal's [Audit trail](../../portal/audit-trail.md) page. Turn it on
for the stores that hold personal data, or whose changes an auditor must be able to trace.
Tables have no audit option yet.

## Next steps

- [Wait, signal and combine](../processes/waits-and-signals.md): combine a wait with others.
- [Build a React app](../apps/react.md#follow-the-changes-of-a-table): follow the changes from a
  page.
- [Stream live updates](../project-api/streaming.md): follow a stream from an app.
- [Process API](../../reference/process-api.md): `RecordChange` and the triggers in full.
