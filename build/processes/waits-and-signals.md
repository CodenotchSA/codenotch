# Wait, signal and combine

A run can stop and wait, for a duration, until a date or for a signal from another process,
for as long as it takes. It can also run several steps at once and give up on slow ones. This
page covers durable waits, signals, `ctx.race`, `ctx.map`, `ctx.withTimeout`, and the events
a run sends to whoever follows it.

## Before you begin

- [What a process is](README.md) and [Durable execution](durable-execution.md).

## Wait for a duration or until a date

`ctx.wait` waits for a duration, `ctx.waitUntil` until an instant:

```ts
// processes/follow-up-quote.process.ts
import { process } from '@codenotch/process';

export const followUpQuote = process({
    id: 'FollowUpQuote',
    description: 'Follows up a quote after three days, and expires it at the end of the month',
    auth: { scope: 'internal' },
    run: async (ctx, input: { quoteId: string }): Promise<void> => {
        await ctx.wait({ days: 3 });
        await ctx.sendSignal(`sales.quote.${input.quoteId}.followUp`, { quoteId: input.quoteId });

        await ctx.waitUntil(ctx.now().endOf('month'));
        await ctx.sendSignal(`sales.quote.${input.quoteId}.expired`, { quoteId: input.quoteId });
    },
});
```

A duration is an ISO-8601 text (`'PT5M'`, `'P3D'`), a number of milliseconds, an object
(`{ days: 3 }`) or a [`Duration`](standard-library.md#dates-and-durations). An instant is an
`Instant` or an ISO-8601 text; an instant in the past ends the wait at once.

A month or a year has no fixed length, so `ctx.wait` refuses them. Add them to an instant
instead: `ctx.waitUntil(ctx.now().plus({ months: 1 }))`.

Waits on instants already past end one after the other, at once: for a date entered in the
past, or after the runtime was stopped. A process whose steps must stay apart, such as
reminders, checks the time between them itself.

Waits are durable: they survive restarts and deployments, and nothing executes while a run
waits. In a test, `env.advance('P3D')` moves the clock: see [Test your
processes](../testing.md).

## Signals

A signal is a named message with a payload. `ctx.sendSignal(name, payload)` broadcasts it,
and it reaches:

- every process with a [`signal()` trigger](triggers.md#signals) on that name, which starts;
- every run waiting with `ctx.waitSignal(name)`, which resumes with the payload;
- the apps following it through a [stream](../project-api/streaming.md), and the webhooks
  registered on it.

Names are segments separated by dots, and listening is hierarchical: a listener on
`sales.discounts` hears `sales.discounts.requested` and `sales.discounts.42.decided`. Names
ignore letter case. To reach one run only, put an id in the name, as this pair of processes
does:

```ts
// processes/discounts.process.ts
import { api, process } from '@codenotch/process';

export const requestDiscount = process({
    id: 'RequestDiscount',
    description: 'Asks a sales manager to approve a discount, two days at most',
    auth: { scope: 'internal' },
    trigger: api.post('/discounts'),
    run: async (ctx, input: { quoteId: string; percent: number }): Promise<{ outcome: 'approved' | 'rejected' | 'expired' }> => {
        const requestId = ctx.uuid();
        await ctx.respond(202, { requestId });
        await ctx.sendSignal('sales.discounts.requested', { requestId, quoteId: input.quoteId, percent: input.percent });

        const first = await ctx.race({
            decision: ctx.waitSignal<{ approved: boolean }>(`sales.discounts.${requestId}.decided`),
            timeout: ctx.wait('P2D'),
        });

        if (first.key === 'timeout') {
            return { outcome: 'expired' };
        }
        return { outcome: first.value.approved ? 'approved' : 'rejected' };
    },
});

export const decideDiscount = process({
    id: 'DecideDiscount',
    description: 'Approves or rejects a discount request',
    auth: { scope: 'internal', roles: ['SalesManager'] },
    trigger: api.post('/discounts/{requestId}/decision'),
    run: async (ctx, input: { requestId: string; approved: boolean }): Promise<void> => {
        await ctx.sendSignal(`sales.discounts.${input.requestId}.decided`, { approved: input.approved });
    },
});
```

`ctx.respond(202, …)` answers the HTTP caller at once, while the run goes on waiting: see
[Requests, responses and errors](../project-api/requests-and-responses.md).

Rules worth knowing:

- **A signal reaches only the runs that already wait for it.** It is not kept for a run that
  starts waiting later, nor for a run busy with other steps between two waits. See [Never miss
  a decision](#never-miss-a-decision).
- **Each signal is a write**: the runtime keeps it in its signal log, with one delivery for each
  run and trigger it reaches. Send signals for events, not for every change of a value.
- **Signals are shared by every project of the runtime.** A process of another project that
  listens to the same name hears yours. Start your names with your project's name.
- **The platform's events are not signals.** Names starting with `connectors.`, `usertasks.`,
  `subscriptions.`, `datastores.` or `processes.` are reserved: sending one fails, and so does
  waiting for one. A `signal()` trigger on one fails `cn validate` and the compile, which say
  how to hear it instead. Use the typed waits and triggers, such as `waitChange` for [data
  changes](../data/change-signals.md).

An administrator can also send a signal by hand: in the portal, **Monitoring**, then
**Signals**, then **Send a signal**.

### Never miss a decision

A run waits only while it stands on `ctx.waitSignal`. A signal sent while it does anything
else, such as sending a reminder between two waits, is lost. When a signal carries a decision,
keep the decision in a table: the deciding process writes it, then sends the signal. The
waiting run reads the table each time it wakes, and wakes at least once a day:

```ts
// processes/discounts.process.ts
import { api, process } from '@codenotch/process';
import { DiscountRequest } from '../tables/discount-request.table';

export const requestDiscount = process({
    id: 'RequestDiscount',
    description: 'Asks a sales manager to approve a discount, five days at most',
    auth: { scope: 'internal' },
    trigger: api.post('/discounts'),
    run: async (ctx, input: { quoteId: string; percent: number }): Promise<{ outcome: string }> => {
        const requestId = ctx.uuid();
        await ctx.table(DiscountRequest).write(requestId, { QuoteId: input.quoteId, Percent: input.percent, Decision: null });
        await ctx.respond(202, { requestId });
        const deadline = ctx.now().plus({ days: 5 });

        for (;;) {
            // The table holds the decision: one made while the run was busy is not lost
            const request = await ctx.table(DiscountRequest).require(requestId);
            if (request.Decision !== null) {
                return { outcome: request.Decision };
            }
            if (!ctx.now().isBefore(deadline)) {
                return { outcome: 'expired' };
            }
            await ctx.race({
                decided: ctx.waitSignal(`sales.discounts.${requestId}.decided`),
                nextCheck: ctx.wait({ days: 1 }),
            });
        }
    },
});

export const decideDiscount = process({
    id: 'DecideDiscount',
    description: 'Approves or rejects a discount request',
    auth: { scope: 'internal', roles: ['SalesManager'] },
    trigger: api.post('/discounts/{requestId}/decision'),
    run: async (ctx, input: { requestId: string; approved: boolean }): Promise<void> => {
        await ctx.table(DiscountRequest).write(input.requestId, { Decision: input.approved ? 'approved' : 'rejected' });
        await ctx.sendSignal(`sales.discounts.${input.requestId}.decided`, {});
    },
});
```

`DiscountRequest` is a table with a `Decision` column, `p.enum(['approved', 'rejected']).nullable()`.

## Wait for the first of several things: ctx.race

`ctx.race` takes named waits and ends with the first one to finish. It answers its name,
`key`, and its result, `value`, as the example above shows with a decision and a two-day
timeout. The other waits no longer matter to the run.

## Run steps in parallel: ctx.map

`ctx.map(items, { concurrency }, fn)` runs `fn` for each item, at most `concurrency` at a
time, and returns the results in the order of the items. In a durable run, the data calls,
HTTP calls and activities of the items are still carried out one after the other: see [Run
several steps at once](durable-execution.md#run-several-steps-at-once).

```ts
// processes/refresh-prices.process.ts
import { process, TimeoutError, url } from '@codenotch/process';

export const refreshPrices = process({
    id: 'RefreshPrices',
    description: 'Reads the current price of each product from the supplier',
    auth: { scope: 'internal' },
    run: async (ctx, input: { skus: string[] }): Promise<{ prices: { sku: string; price: string | null }[] } | { timedOut: true }> => {
        const lookups = ctx.map(input.skus, { concurrency: 5 }, async (sku) => {
            const response = await ctx.fetch<{ price: string }>(url.build('https://api.supplier.example.com/v1/prices', { path: [sku] }));
            return { sku, price: response.ok ? response.json().price : null };
        });

        try {
            return { prices: await ctx.withTimeout('PT2M', lookups) };
        } catch (error) {
            if (error instanceof TimeoutError) {
                return { timedOut: true };
            }
            throw error;
        }
    },
});
```

## Give up after a while: ctx.withTimeout

`ctx.withTimeout(duration, promise)` throws a `TimeoutError` when the promise does not end
in time, as the example above does after two minutes. It stops waiting for the work, it does
not stop the work: steps already started go on and their results are ignored.

## Send events to whoever follows the run

A signal goes to every listener. An **event** goes to whoever follows one run: the process
that [called it](calling-processes.md#follow-the-events-of-a-child), or a client following
the run through the [platform API](../../platform-api/following-runs.md). Declare the events
with `events()`, then send them with `ctx.sendEvent`. Both sides are typed:

```ts
// processes/sync-accounts.process.ts
import { events, process, url } from '@codenotch/process';

export const syncAccounts = process({
    id: 'SyncAccounts',
    description: 'Pushes accounts to the CRM, one by one, and reports its progress',
    auth: { scope: 'internal' },
    events: events<{ progress: { done: number; total: number } }>(),
    run: async (ctx, input: { accountIds: string[] }): Promise<{ synced: number }> => {
        let done = 0;
        for (const accountId of input.accountIds) {
            await ctx.fetch(url.build('https://crm.example.com/api/accounts', { path: [accountId, 'sync'] }), {
                method: 'POST',
                idempotencyKey: true,
            });
            done += 1;
            await ctx.sendEvent('progress', { done, total: input.accountIds.length });
        }
        return { synced: done };
    },
});
```

To watch the events of a run from a terminal, run `cn project instance <id> --follow`.

## Next steps

- [Call other processes](calling-processes.md): start a child run and follow it.
- [Ask a person: user tasks](../user-tasks.md): wait for a person's decision.
- [React to data changes](../data/change-signals.md): wait for a record to change.
