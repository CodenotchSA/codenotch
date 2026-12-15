# What a process is

A process is the server-side logic of a Codenotch project: a TypeScript function that the
runtime starts on a trigger and runs durably, step by step, for a second or for months. This
page explains what a process declares, what a run is, and where to go for each thing a
process can do.

## A process at a glance

This process starts when an invoice is issued, waits 30 days, and emails the customer if the
invoice is still unpaid:

```ts
// processes/remind-unpaid-invoice.process.ts
import { process, signal } from '@codenotch/process';

export const remindUnpaidInvoice = process({
    id: 'RemindUnpaidInvoice',
    description: 'Reminds the customer of an invoice still unpaid after 30 days',
    trigger: signal('billing.invoice.issued'),
    run: async (ctx, input: { invoiceId: string }): Promise<{ reminded: boolean }> => {
        await ctx.wait('P30D');

        const invoice = await ctx.tables.Invoice.require(input.invoiceId);
        if (invoice.PaidAt !== null) {
            return { reminded: false };
        }

        await ctx.email().send({
            to: invoice.CustomerEmail,
            subject: `Invoice ${invoice.Number} is still unpaid`,
            text: `Our records show that invoice ${invoice.Number} is not paid yet.`,
        });
        return { reminded: true };
    },
});
```

It uses an `Invoice` [table](../data/tables.md) and an email
[connector](../integrations/README.md). Two things make it a process:

- `trigger` says what starts it, and nothing else does: here, every
  [signal](waits-and-signals.md#signals) named `billing.invoice.issued`.
- `run` is the code of each run. It receives `ctx`, the toolbox of the run, and the `input`
  of the start. What it returns is the run's output.

It declares no `auth`: no person starts it, only its signal. A process that people start,
through an HTTP route, an agent tool or its id, says who may with `auth`.

`ctx.wait('P30D')` really waits 30 days. The runtime records every step of the run, so the
wait survives restarts and new deployments of the project.

## What a process declares

| Key | Required | What it is |
| --- | --- | --- |
| `id` | Yes | The name of the process, unique in the project. The portal, `cn project run` and the API use it |
| `run` | Yes | The function each run executes: `async (ctx, input) => output` |
| `auth` | With a route or a tool | The people who may start it: a scope and, optionally, roles. Without it, no person starts the process. See [Triggers](triggers.md#who-may-start-a-process) |
| `description` | No | One sentence, shown in the portal and in the project's OpenAPI description |
| `trigger` | No | The ways it starts, and the only ones: one [trigger](triggers.md) or an array. Without it, the process has [`call()`](triggers.md#start-a-process-by-its-id): other processes of the project call it, and the people `auth` admits start it by its id |
| `kind` | No | `'durable'` (the default) or [`'ephemeral'`](ephemeral-processes.md) |
| `versioning` | No | What a run in progress does with new code. See [Deploy new code to running processes](versioning.md) |
| `concurrency` | No | How many runs may work on the same thing at once. See [Limit concurrent runs](concurrency.md) |
| `events` | No | The events a run sends to whoever follows it. See [Wait, signal and combine](waits-and-signals.md#send-events-to-whoever-follows-the-run) |

The types of `input` and of the output are part of the process: the CLI reads them when it
compiles the project. The runtime refuses a start whose input does not fit the type, and uses
the types to describe the process in the portal's **Run** form, in the project's OpenAPI
description and to AI agents.

A payload your code hands to the runtime, such as the data of a signal or of an event, or the
input of `ctx.continueAsNew`, travels as JSON. Declare its type with `interface` or `type`. The
compiler refuses a member that JSON does not keep, such as a `Map`, a `Set`, a function, a
`bigint`, a `Promise` or binary data, and names it. A `Date`, an `Instant` or a `Decimal`
arrives as its text.

Every deployment checks every declaration. A route or a tool without `auth`, an unknown key or a
trigger the runtime cannot serve refuses the whole deployment, with each problem and its file,
such as:

```text
process 'CreateInvoice': an api route is called by people and the process declares no auth — say who may call it, e.g. auth: { scope: 'internal' }
```

## Runs

A run is one execution of a process, from its start to its end. The portal calls it an
*instance*. Each run has an id, `ctx.instanceId`, and a state: **Running** while it has steps
to carry out, **Waiting** while it waits for a timer, a signal or a person, **Completed**,
**Error**, **Stopped**, or **Halted (waiting for code)** when its recorded steps no longer match
its code (see [Durable execution](durable-execution.md)).

`ctx.user` is who started the run: a signed-in user, the identity of an API token, or the
system user (`ctx.user.kind` is `'system'`) for a run the platform started on a timer, a
signal, a deployment or an event. A visitor who is not signed in, starting a `public`
process, is the system user too.

- `ctx.user.id` is the user's id on the runtime: a UUID in lower case, the same for every run,
  and the one in the portal's address of the user. It can be the `Id` of a table that keeps
  one row per user. The system user's id is `'system'`.
- `ctx.user.roles` lists the roles the caller holds on this project, read when the run starts.
  The roles of the portal, such as **Admin**, are not in it.

## Where processes live

A process is a `process()` call in a file named `*.process.ts`, usually in the `processes/`
folder. A file may declare several. Export what `process()` returns: it is the process's typed
handle, which your [apps](../apps/react.md) pass to `cn.startProcess` and other processes pass
to [`ctx.call`](calling-processes.md).

A process runs in a sandbox of the runtime, not in Node.js. It may import
`@codenotch/process`, `@codenotch/orm` and the modules of your project, and nothing else:
code that needs Node.js or an npm package goes into an
[activity](activities.md). The CLI warns about any other import when it compiles, and refuses
a Node.js module:

```text
'fs' is part of the Node.js standard library, which does not exist in the V8 engine of the Codenotch runtime. A process cannot use it.
```

Code that several processes share goes into a module of the project. Type the `ctx` it
receives with `Context`, which accepts the `ctx` of any process:

```ts
// processes/preferences.ts
import type { Context } from '@codenotch/process';
import { Preference } from '../tables/preference.table';

export async function themeOf(ctx: Context): Promise<string> {
    const preference = await ctx.table(Preference).read(ctx.user.id);
    return preference?.Theme ?? 'light';
}
```

## What a process can do

| To… | Use | See |
| --- | --- | --- |
| Read and write data | `ctx.tables.<Table>`, `ctx.table()`, `ctx.doc()`, `ctx.data`, `ctx.query()` | [Read and write records](../data/read-and-write.md), [Query your data](../data/queries.md) |
| Wait, send and receive signals, run steps in parallel | `ctx.wait()`, `ctx.waitSignal()`, `ctx.sendSignal()`, `ctx.race()`, `ctx.map()` | [Wait, signal and combine](waits-and-signals.md) |
| Start another process | `ctx.call()` | [Call other processes](calling-processes.md) |
| Call an HTTP API | `ctx.fetch()` | [Call an HTTP API](http-calls.md) |
| Run Node.js code and npm packages | `ctx.activity()` | [Run Node.js code in activities](activities.md) |
| Send email and SMS, take payments, ask an LLM, call an API or a Git repository through a connector | `ctx.email()`, `ctx.sms()`, `ctx.payment()`, `ctx.llm()`, `ctx.http()`, `ctx.git()`… | [Connectors](../integrations/README.md) |
| Manage the tenant's users and their roles | `ctx.users`, `ctx.permissions` | [Manage users from a process](users.md) |
| Read the project's parameters | `ctx.params` | [Parameters](../integrations/parameters.md) |
| Ask a person to decide | `ctx.userTask()` | [Ask a person: user tasks](../user-tasks.md) |
| Render an email or a PDF | `ctx.render` | [Render emails and PDFs](../renderings.md) |
| Answer an HTTP request | `ctx.respond()`, `ctx.request` | [Requests, responses and errors](../project-api/requests-and-responses.md) |
| Undo what a failed run did | `{ undoOnFailure: true }`, `ctx.onCompensate()` | [Handle errors and compensate](errors.md) |
| Compute with dates, money, hashes | `Instant`, `Decimal`, `hash`… | [The standard library](standard-library.md) |

Every member of `ctx` is listed in the [Process API reference](../../reference/process-api.md).

## Next steps

- [Start a process: triggers](triggers.md): every way a process starts, and who may start it.
- [Durable execution and the replay rule](durable-execution.md): the one rule your process
  code must follow.
- [Test your processes](../testing.md): run them with a clock you control.
