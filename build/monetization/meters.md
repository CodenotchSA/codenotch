# Usage meters

A meter counts usage per customer and per calendar month, so that you can bill it afterwards or
limit it. Your processes count their own units, such as exports or reports; the runtime counts
the emails, SMS, chat messages and the tokens of language and decision models by itself. An
administrator can cap a meter. This page shows how to count units, read the totals, bill last
month's usage, and what a cap does.

## Before you begin

- [Payments and monetization](README.md): when to choose a meter rather than credits.
- [Take payments](payments.md#charge-a-saved-payment-method), to charge the usage you bill.

## Count units

`ctx.meter(name)` is a meter of your project. A name without a dot is yours, needs no
declaration, and is made of up to 100 letters, digits, `-` and `_`:

```ts
// processes/export-data.process.ts
import { api, process } from '@codenotch/process';

export const exportData = process({
    id: 'ExportData',
    auth: { scope: 'external' },
    trigger: api.post('/exports'),
    run: async (ctx, input: { dataset: string }): Promise<void> => {
        const counted = await ctx.meter('exports').add({ user: ctx.user.id }, 1);
        if (!counted.applied) {
            await ctx.respond(429, { error: 'The monthly export limit of this service is reached.' });
            return;
        }
        // ... run the export of input.dataset
        await ctx.respond(202, { dataset: input.dataset });
    },
});
```

`add(target, amount)` counts a positive integer of units in the current month, for `{ user }`,
or for nobody with `{}`. The answer is `{ applied, replayed, total }`; `applied: false` means
the meter reached its cap and nothing was counted.

A step that runs again counts once. When several runs may report the same unit, give a
`reference` of up to 200 characters, such as `ctx.meter('exports').add({ user }, 1, {
reference: exportId })`: a reference never counts twice on a meter. The runtime remembers a
reference for 90 days.

## The runtime's meters

Dotted names belong to the runtime, which counts them by itself:

| Meter | Counts |
| --- | --- |
| `email.sent` | One per email a connector sent |
| `sms.sent` | One per SMS a connector sent |
| `chat.sent` | One per chat message a connector sent |
| `llm.tokens.input` | The input tokens of each `ctx.llm().generate`. The texts and the searches that the [search by meaning](../data/text-search.md#search-by-meaning) turns into vectors count there too, for no user |
| `llm.tokens.output` | The output tokens of each `ctx.llm().generate` |
| `llm.tools.webSearch` | The web searches the model made in each `ctx.llm().generate`, as the provider counts them |
| `llm.tools.webFetch` | The web pages the model read in each `ctx.llm().generate` |
| `llm.tools.codeExecution` | The times the model ran code in each `ctx.llm().generate` |
| `decision.tokens.input` | The input tokens of each `ctx.decision().ask`, images included |

They count once the provider accepted the call, for the user who started the run. A run
started by a webhook or a timer has no user: pass `{ meterUser }` in the call's options to
count for the right customer, such as `ctx.email().send(message, { meterUser: customerId })`.
Without either, the units are counted for nobody. Counting never makes the call fail: when a
count cannot be written, the message goes out and the total misses it.

Your processes read these meters like their own. `add` on one fails with `metering.reserved`.

## Read the totals

| Call | Answers |
| --- | --- |
| `total({ user?, period? })` | One total: the user's, or without `user` the units counted for nobody. The current month by default; `0` when nothing was counted |
| `breakdown({ period?, limit?, after? })` | Every user's total of one month: `{ items: [{ user, total }], totalCount, next }`, 100 per page by default, 500 at most. `user` is `null` on the row of the units counted for nobody. Pass `next` as `after` until it is `null` |

A period is a month in UTC, written `'2026-09'`. Units only land in the current month, so a
month that is over never changes: read it and bill it.

A call the runtime cannot read, such as a name with other characters, an amount that is not a
positive integer, or a period that is not `YYYY-MM`, fails with `metering.invalid`.

## Bill last month

At 06:00 UTC on the first day of each month, this process charges each customer for last
month's exports:

```ts
// processes/bill-usage.process.ts
import { process, timer } from '@codenotch/process';

export const billUsage = process({
    id: 'BillUsage',
    trigger: timer('0 6 1 * *'),
    run: async (ctx): Promise<{ billed: number }> => {
        const period = ctx.now().startOf('month').minus({ days: 1 }).toISOString().slice(0, 7);
        const exports = ctx.meter('exports');
        let billed = 0;
        let cursor: string | undefined;
        do {
            const page = await exports.breakdown({ period, after: cursor });
            for (const row of page.items) {
                if (row.user === null) {
                    continue;
                }
                await ctx.payment().chargeSavedMethod({
                    user: row.user,
                    amountMinor: row.total * 50,
                    currency: 'chf',
                    reference: `exports-${period}-${row.user}`,
                });
                billed++;
            }
            cursor = page.next ?? undefined;
        } while (cursor !== undefined);
        return { billed };
    },
});
```

The reference of each charge names the month and the customer, so a charge that runs again
never bills twice. Pricing, invoices and taxes stay your code: the meter only counts.

## Caps

An administrator can cap a meter of a project: a ceiling on the project's total for the month,
all users together. A meter without a cap has no limit. Once the cap is reached, the meter
refuses for the rest of the month:

- `add` answers `applied: false` when the units would take the total over the cap;
- a call on a capped runtime meter, such as an email send, an LLM call or a question to a
  decision model, fails with `metering.capped` before anything is sent. Calls already under way when the cap is reached
  still go out, so the total can end slightly above it.

Caps are set on the **Metering** tab of the portal's **Monetization** page, which also shows the
usage of the month, or with `cn runtime metering cap <project> <meter> <cap>`.
`cn runtime metering` lists the totals.

## Test your meter processes

Meters run for real in a process test: a test cannot mock them. Add the usage a test needs as
the system with `env.meter`, which takes the arguments of the step:
`await env.meter.add({ name: 'exports', user, amount: 3 })`. `env.meter` also has `total` and
`breakdown`. A runtime meter counts itself and refuses `add`, in a test too. See [Test your
processes](../testing.md).

## Next steps

- [Credits](credits.md): sell usage in advance instead.
- [Monetization](../../portal/monetization.md): the usage and the caps in the portal.
