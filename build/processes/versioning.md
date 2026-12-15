# Deploy new code to running processes

A run can wait for weeks, and you deploy new code meanwhile. Each process declares what its
runs in progress do with the new code: keep their own, move to the new one, or start over.
This page explains each choice, how to change a process so that waiting runs can follow, and
which changes are always safe.

## Before you begin

- [Durable execution and the replay rule](durable-execution.md): how a run replays its
  journal.

## What a deployment does to runs in progress

Nothing, at the moment you deploy. Each run decides at its next **wake**: when its wait ends,
a signal reaches it, or the runtime restarts. A version of the code **fits** a run when
replaying the run's journal with it asks for the same `ctx` steps, with the same arguments, in
the same order, up to where the run is. What comes after that point is free to change: it has
not happened yet.

The `versioning` key of `process()` decides what a run does when the deployed code differs
from its own:

| `versioning` | At its next wake, the run… |
| --- | --- |
| `'pinned'` (the default) | Keeps the code it started with, always. New code is for new runs |
| `'try-upgrade'` | Moves to the deployed code if it fits. If not, it goes on with its own code and tries again at its next wake |
| `'upgrade'` | Moves to the deployed code if it fits. If not, it **halts** until a version that fits is deployed |
| `'restart'` | Moves to the deployed code if it fits. If not, it **starts over** from the top on the deployed code, with the same input |

"Deployed code" means the code, not the `version` of the manifest: a deployment that changes
the code is a new version for running processes even if you kept the same `version`, and a
deployment of identical code changes nothing. The portal labels each version with the
manifest's `version` and a short code id. In **Monitoring**, filtered on a project, **Running
on** counts the runs in progress on each version.

## Choose a mode

| Process | Choose | Because |
| --- | --- | --- |
| HTTP endpoints, runs that end in seconds | `'pinned'` | Nothing runs long enough for a deployment to matter |
| Orders, quotes, contracts: terms fixed at the start | `'pinned'` | A customer keeps the rules they saw |
| Reminders, follow-ups, onboarding sequences | `'try-upgrade'` | Fixes reach runs that wait for weeks |
| A rule change that must reach every run | `'upgrade'` | Running the old rule once more is the failure to avoid |
| Syncs and exports whose every step is safe to repeat | `'restart'` | Starting over is simpler than a patch |

A pinned run never sees new code: you never need to think about compatibility for it. The
other side is that a bug fix does not reach it either.

## Let fixes reach waiting runs: try-upgrade

Version 1 of a reminder, deployed in February:

```ts
// processes/invoice-reminder.process.ts
import { process, signal } from '@codenotch/process';

export const invoiceReminder = process({
    id: 'InvoiceReminder',
    description: 'Reminds the customer of an invoice until it is paid',
    trigger: signal('billing.invoice.issued'),
    versioning: 'try-upgrade',
    run: async (ctx, input: { invoiceId: string }): Promise<void> => {
        const invoice = await ctx.tables.Invoice.require(input.invoiceId);      // ①
        const send = (subject: string) =>
            ctx.email().send({ to: invoice.CustomerEmail, subject, text: `Invoice ${invoice.Number} is due on ${invoice.DueDate}.` });

        await send(`Your invoice ${invoice.Number}`);                            // ②
        await ctx.waitUntil(invoice.DueDate);                                    // ③
        await send(`Invoice ${invoice.Number} is overdue`);                      // ④
        await ctx.wait('P10D');                                                  // ⑤
        await send(`Final notice for invoice ${invoice.Number}`);                // ⑥
    },
});
```

The bug: ④ is sent even when the customer paid in the meantime, because the invoice was read
at ① weeks before. Version 2, deployed on 5 March, reads the invoice again after ③ and
returns when it is paid. On that day, three invoices:

| Invoice | Where its run is | At its next wake, with version 2 |
| --- | --- | --- |
| A, due 31 March | Waiting at ③ | ① ② ③ replay; the new read comes after the journal's end, so it runs. A gets the fix |
| B, due 1 March | Overdue email sent, waiting at ⑤ | Version 2 asks for a read where B's journal has ④: it does not fit. B goes on with version 1 |
| C, issued 10 March | Not started | Runs version 2 from the start |

## Bring the other runs along: ctx.patched

To give B a fix too, the new code must still replay B's journal, where ④ follows ③ directly.
`ctx.patched(name)` tells the two kinds of runs apart. Version 3:

```ts
// processes/invoice-reminder.process.ts
import { process, signal } from '@codenotch/process';

export const invoiceReminder = process({
    id: 'InvoiceReminder',
    description: 'Reminds the customer of an invoice until it is paid',
    trigger: signal('billing.invoice.issued'),
    versioning: 'try-upgrade',
    run: async (ctx, input: { invoiceId: string }): Promise<void> => {
        const invoice = await ctx.tables.Invoice.require(input.invoiceId);      // ①
        const send = (subject: string) =>
            ctx.email().send({ to: invoice.CustomerEmail, subject, text: `Invoice ${invoice.Number} is due on ${invoice.DueDate}.` });

        await send(`Your invoice ${invoice.Number}`);                            // ②
        await ctx.waitUntil(invoice.DueDate);                                    // ③
        if (ctx.patched('skip-paid')) {
            const latest = await ctx.tables.Invoice.require(input.invoiceId);
            if (latest.PaidAt !== null) {
                return;
            }
        }
        await send(`Invoice ${invoice.Number} is overdue`);                      // ④
        await ctx.wait('P10D');                                                  // ⑤
        const beforeNotice = await ctx.tables.Invoice.require(input.invoiceId);
        if (beforeNotice.PaidAt !== null) {
            return;
        }
        await send(`Final notice for invoice ${invoice.Number}`);                // ⑥
    },
});
```

The first time a run reaches `ctx.patched('skip-paid')` live, it records a marker and gets
`true`. A replay gets what the run recorded: `true` if the marker is in its journal, `false`
if the run went past that spot on older code. So A and C take the new path. B gets `false`,
replays ④ and ⑤, then reaches the new read after ⑤, which comes after its journal's end: B
moves to version 3 and checks the payment before its final notice.

A patch is for the runs that already passed the spot you change. Code after the wait every
run is parked on needs no patch.

**Remove a patch** once no run can still take the old branch: delete the `if` and keep its
content. The **Running on** counts tell you when: a patch added in version 3 can go when no
run started before version 3 is in progress. Removing it too early does no harm: a run that
still needed it stays on its own code, like any run the new code does not fit.

## Old code must not run again: upgrade

With `'upgrade'`, a run that the deployed code does not fit **halts** at its wake instead of
running its old code: it does nothing, and what woke it stays recorded. The portal shows it as
**Halted (waiting for code)**, with the step where the code and the journal differ. At each
deployment of the project, halted runs try the new code and continue if it fits. Deploy a
`ctx.patched` gate for the spot the portal names, or stop the run.

Prefer `'try-upgrade'` when old code running once more is acceptable: a halted run needs a
deployment to move again.

## Start over: restart

With `'restart'`, a run that the deployed code does not fit starts over, from the top, on the
deployed code and with the same input. Nothing is undone first. Use it when every step is
safe to repeat:

```ts
// processes/sync-customer.process.ts
import { process, ProcessError, signal } from '@codenotch/process';

export const syncCustomer = process({
    id: 'SyncCustomer',
    description: 'Copies a customer to the CRM, then checks the copy an hour later',
    trigger: signal('crm.customer.changed'),
    versioning: 'restart',
    run: async (ctx, input: { customerId: string; email: string; name: string }): Promise<void> => {
        await ctx.fetch(`https://crm.example.com/api/customers/${input.customerId}`, {
            method: 'PUT',
            body: { email: input.email, name: input.name },
            idempotencyKey: true,
        });
        await ctx.wait('PT1H');
        const check = await ctx.fetch(`https://crm.example.com/api/customers/${input.customerId}`);
        if (!check.ok) {
            throw new ProcessError('crm.customerMissing', { message: 'The CRM has no copy of the customer.' });
        }
    },
});
```

A `PUT` by id, run twice, leaves the same state. Two consequences to accept: every step
before the restart happens again, and a wait waits again, from the start.

## Loops

A run that loops with [`ctx.continueAsNew`](durable-execution.md#keep-the-journal-small)
starts each round on an empty journal, which every version fits. Under `'try-upgrade'`,
`'upgrade'` and `'restart'`, each round runs the deployed code; under `'pinned'`, every round
runs the code the run started with. The input each round passes to the next is the only
contract between versions: new code must read what old code passed.

## What "fits" does not check

A run keeps the results it recorded, in their old shape. If version 2 renames a column that
version 1 read, a run moving to version 2 replays the old result and reads `undefined` for
the new name. Gate a change in how you read a recorded result with `ctx.patched`, like a
change in the steps.

Database changes follow the same logic: a run on old code keeps using the old columns. Add the
new column first, let the runs on old code end, then remove the old one. See [Change a table
safely](../data/schema-changes.md).

## Which changes are safe

Always safe, whatever the mode:

- the code of an [activity](activities.md) or of a [template](../renderings.md): its results
  are recorded, it is not replayed;
- plain JavaScript between steps that changes neither which steps run nor their arguments;
- code after the wait every running run is parked on;
- new processes, and processes without runs in progress.

Need a `ctx.patched` gate under `'try-upgrade'`, `'upgrade'` and `'restart'`, or the runs
past the spot stay on their code, halt or start over:

- adding, removing, moving or changing the arguments of a step that a run already passed;
- changing how a recorded result is read;
- changing the wait a run is parked on: the run keeps its original wait, and the new one
  applies to the runs that reach it later.

## Next steps

- [Monitor process runs](../../portal/monitoring.md): find halted runs and the versions in
  use.
- [Deploy your project](../deploy.md): how a deployment reaches the runtime.
- [Test your processes](../testing.md): test the new code before you deploy it.
