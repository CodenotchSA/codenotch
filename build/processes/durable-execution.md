# Durable execution and the replay rule

The runtime runs every process durably: it records each step a run takes, so the run
survives restarts and new deployments and can wait for months. This page explains how a run
resumes, the one rule your process code must follow for that to work, and how to keep long
runs healthy.

## Before you begin

- [What a process is](README.md).

## How a run resumes

Take this process, which opens a trial and closes it 14 days later:

```ts
// processes/start-trial.process.ts
import { process } from '@codenotch/process';

export const startTrial = process({
    id: 'StartTrial',
    description: 'Opens a 14-day trial, then closes it',
    auth: { scope: 'external' },
    run: async (ctx, input: { email: string }): Promise<{ trialId: string }> => {
        const trialId = ctx.uuid();
        const endsAt = ctx.now().plus({ days: 14 });
        await ctx.sendSignal(`trials.${trialId}.opened`, { email: input.email, endsAt: endsAt.toISOString() });

        await ctx.waitUntil(endsAt);

        await ctx.sendSignal(`trials.${trialId}.closed`, { email: input.email });
        return { trialId };
    },
});
```

Each call on `ctx` is a step, and the runtime records every step and its result in the run's
**journal**: the id it generated, the time, the signal it sent, the wait until 14 days later.
Then the run waits. Nothing executes while it waits, and a restart of the runtime loses
nothing.

Fourteen days later the wait ends. The runtime does not keep a paused function in memory: it
runs `run` again **from the top**. This is the **replay**. For each step already in the
journal, `ctx` hands back the recorded result instead of doing the work again: `ctx.uuid()`
returns the same id, `ctx.now()` the same time, and the first signal is not sent twice. Past
the last recorded step, the code runs for real, sends the second signal, and records it.

The same happens when the runtime restarts, when a signal arrives for a waiting run, and when
a new version of the project is deployed: see [Deploy new code to running
processes](versioning.md).

## The replay rule

Replay works only if the code asks for the same steps, in the same order, every time it runs
from the same journal. Two rules follow:

- **Everything that touches the outside world goes through `ctx`**: data, HTTP calls, emails,
  waits, signals, other processes. The process sandbox has no `fetch`, no `setTimeout` and no
  Node.js modules: use `ctx.fetch`, `ctx.wait` and [activities](activities.md).
- **Never use `Date.now()`, `new Date()`, `Math.random()` or `crypto.randomUUID()` in a
  process**: use `ctx.now()`, `ctx.random()` and `ctx.uuid()`. They return the same values at
  every replay.

> [!WARNING]
> `ctx.uuid()`, `ctx.random()` and the sandbox's `crypto` are not secret. A durable run draws
> them from a generator whose starting value its journal keeps: whoever reads the journal can
> compute them. Never use them for a password, a token or a link that must not be guessed.
> Create such a value in an [activity](activities.md), with `randomBytes` from `node:crypto`,
> and name the field of the result so that it ends with `Token`: the journal then shows it as
> `<redacted>`.

Plain JavaScript between the steps is free: conditions, loops, computations. It runs again
at each replay, so keep it quick and free of side effects.

`ctx.now()` is the time of the run's last recorded step: it moves forward only at an `await`.
Two calls without an `await` between them return the same instant.

`ctx.log` writes to the runtime's console once: a replay does not write the line again.

## Run several steps at once

You may start several `ctx` calls at once with `Promise.all`:

```ts
// processes/summarize-customer.process.ts
import { process } from '@codenotch/process';
import { Customer } from '../tables/customer.table';
import { Invoice } from '../tables/invoice.table';

export const summarizeCustomer = process({
    id: 'SummarizeCustomer',
    description: 'Reads a customer and their invoices',
    auth: { scope: 'internal' },
    run: async (ctx, input: { customerId: string }): Promise<{ name: string; invoices: number }> => {
        const [customer, invoices] = await Promise.all([
            ctx.table(Customer).require(input.customerId),
            ctx.table(Invoice).filter((i) => i.CustomerId.Equal(input.customerId)).run(),
        ]);
        return { name: customer.Name, invoices: invoices.length };
    },
});
```

Each call takes its place in the journal when your code makes it, not when it ends: here the
customer first, then the invoices. A replay asks for them in the same order and gets the same
results. [`ctx.map`](waits-and-signals.md#run-steps-in-parallel-ctxmap) works the same way.

In a durable run, the runtime carries out the data calls, HTTP calls and activities of one
batch one after the other, in that order: `Promise.all` keeps your code short, it does not make
these steps faster. The processes it calls and the waits it starts do run side by side.

Never put `ctx.run` in a `Promise.all` with other `ctx` calls: a call made while its function
runs fails the run with `ctx commands ('activity') cannot be used inside ctx.run`.

## Record a value from the real world: ctx.run

When you need a value the rule forbids, such as the real clock, compute it inside
`ctx.run`. The function runs once, live, and its result is recorded: every replay gets the
recorded value. This process measures how fast a partner API answers:

```ts
// processes/check-partner-api.process.ts
import { process, timer } from '@codenotch/process';

export const checkPartnerApi = process({
    id: 'CheckPartnerApi',
    description: 'Measures how fast the partner API answers',
    trigger: timer('PT5M'),
    run: async (ctx): Promise<{ status: number; elapsedMs: number }> => {
        const startedAt = await ctx.run(() => Date.now());
        const response = await ctx.fetch('https://api.partner.example.com/health');
        const endedAt = await ctx.run(() => Date.now());

        ctx.log.info('partner api checked', { status: response.status, elapsedMs: endedAt - startedAt });
        return { status: response.status, elapsedMs: endedAt - startedAt };
    },
});
```

Inside `ctx.run`, `Date` and `Math.random` are the real ones. Never call `ctx` inside the
function: such a call throws. `ctx.run` records values, it does not perform effects.

## When a replay takes another path

If a replay asks for a step that differs from the journal, the runtime does not guess: it
**halts** the run. The portal shows it as **Halted (waiting for code)**, with the error
`engine.diverged` and the step where the code and the journal differ. A halted run tries again
by itself at the next deployment of the project. To end it instead, stop it from its page in
the portal, or with `cn project instance <id> --stop`.

A run halts when its code reads something outside `ctx` and takes another path, or when a
process declared with `versioning: 'upgrade'` meets new code that does not fit what the run
already did.

A run is replayed when it resumes, so code that breaks the rule can run without a fault until
the day its wait ends. A development runtime shows the fault sooner. When a run has taken
several steps in a row, the runtime replays it once before the run waits or ends, and halts it
if the replay takes another path or gives another result. The runtime that runs your tests does
the same. A production runtime does not make this check: there, a run halts when it resumes.
To turn the check off on a development runtime, set
[`PROCESS_REPLAY_CHECK`](../../reference/configuration.md#runtime) to `false`.

The steps the run took before it halted are done: an email it sent is sent. [Deploy new code to running processes](versioning.md) explains how to change the
code of a process safely.

## What runs once, and what may run twice

A step is recorded when it ends. If the runtime stops while a step is in flight, such as an
HTTP call, the step runs again when the run resumes. Steps that reach the outside world run
**at least once**. Make them safe to repeat:

- a write by id writes the same row twice;
- `ctx.fetch` with `idempotencyKey: true` lets the API recognise the same request (see [Call
  an HTTP API](http-calls.md));
- an activity receives an `io.idempotencyKey` that stays the same across attempts.

## Keep the journal small

Every result goes into the journal and comes back at each replay. Ask for conclusions, not
whole data sets: filter and aggregate in your [queries](../data/queries.md), and return from
activities only what the process needs.

A process that loops for a long time, such as a monthly cycle, ends each round with
`ctx.continueAsNew(input)`. It closes the journal and starts the same run again from the top
with a fresh journal and the input it passes:

```ts
// processes/run-account-cycle.process.ts
import { process, signal } from '@codenotch/process';

export const runAccountCycle = process({
    id: 'RunAccountCycle',
    description: 'Closes the monthly cycle of an account, month after month',
    trigger: signal('billing.account.opened'),
    run: async (ctx, input: { accountId: string; cycle?: number }): Promise<void> => {
        const cycle = input.cycle ?? 1;
        await ctx.waitUntil(ctx.now().plus({ months: 1 }));
        await ctx.sendSignal(`billing.account.${input.accountId}.cycleClosed`, { cycle });

        await ctx.continueAsNew({ accountId: input.accountId, cycle: cycle + 1 });
    },
});
```

Two limits end a run with an error, which its own code cannot catch. A process that started
the run with `ctx.call` catches it like any failure of the call.

- **10,000 journal entries in one round**: the run fails with the code `history.limit`. End the
  round earlier with `ctx.continueAsNew`.
- **1,000 rounds in a row without waiting**: the run fails with the code `generations.limit`.
  The count starts again each time the run waits: for a timer, a signal, a user task, or a
  called process that has not ended. A loop that waits in each round, like the one above, never
  meets it. A batch that goes from round to round without waiting does several pages of work
  in each round.

## What a run keeps from its start

`ctx.params`, `ctx.user` and `ctx.project` are read when the run starts and stay the same for
its whole life: a run that waits a month keeps the parameter values it started with.
Connectors are different: each call uses the connector registered at that moment.

## See the journal

In the portal, open **Monitoring**, then a run: its timeline lists every step with its input,
its result and its duration. From a terminal:

```bash
cn project instance <id> --history
```

`<id>` is the id of the run, which `cn project run` and `cn project instances` print.

The journal keeps every input and result as it is, in the runtime's database: the rows your run
read, the HTTP responses it received, and its parameters, secret ones included. Where the
journal is shown, in the portal, the terminal, test reports and logs, `<redacted>` replaces:

- a field whose name looks secret, such as `password`, `secret`, `token`, `apiKey`,
  `authorization`, `cookie`, `credentials`, `privateKey` or `connectionString`, a name that
  contains `password`, `secret`, `apikey`, `passphrase`, `credential`, `privatekey` or
  `connectionstring`, or a name that ends with `token`. Case and punctuation do not count:
  `api_key` and `API-KEY` are `apikey`;
- a field named after one of the project's secret or connector parameters;
- the value of a secret parameter of 8 characters or more, wherever it appears, a URL
  included.

Everything else shows. The body of a `ctx.fetch` response is kept as text, so its fields are not
masked by their names: only the values of secret parameters are.

## Next steps

- [Wait, signal and combine](waits-and-signals.md): the durable waits.
- [Deploy new code to running processes](versioning.md): change a process while runs wait.
- [Ephemeral processes](ephemeral-processes.md): the processes that run once, without a
  journal.
