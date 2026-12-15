# Run Node.js code in activities

An activity is a function your process calls to run code that needs Node.js: an npm
package, a Node.js module, heavy computation. It runs outside the process sandbox, and its
result is recorded in the run's journal. This page shows how to write an activity, call it,
and handle its failures.

## Before you begin

- [What a process is](README.md) and [Durable execution](durable-execution.md).

## Write an activity

An activity is an `activity()` of `@codenotch/process/activity`, exported from a file named
`*.activity.ts`. This one parses a bank statement with the npm package `csv-parse`, installed
in the project with `npm install csv-parse`:

```ts
// activities/parse-bank-statement.activity.ts
import { activity } from '@codenotch/process/activity';
import { parse } from 'csv-parse/sync';

export interface StatementLine {
    date: string;
    amount: string;
    reference: string;
}

export const parseBankStatement = activity(async (io, args: { csv: string }): Promise<StatementLine[]> => {
    const rows: Record<string, string>[] = parse(args.csv, { columns: true, skip_empty_lines: true });
    if (rows.length > 0 && !('Reference' in rows[0])) {
        throw Object.assign(new Error('The statement has no Reference column.'), { code: 'statement.invalid' });
    }
    io.log.info('statement parsed', { lines: rows.length });
    return rows.map((row) => ({ date: row['Date'], amount: row['Amount'], reference: row['Reference'] }));
});
```

The function receives `io`, the services of the call, and the arguments the process passes.
A file may export several activities.

| `io` member | What it is |
| --- | --- |
| `io.log` | `debug`, `info`, `warn` and `error`: lines written to the runtime's console |
| `io.idempotencyKey` | A key that stays the same across the attempts of one call. Pass it to APIs that recognise repeated requests |
| `io.signal` | An `AbortSignal` that fires when the call's timeout elapses. Pass it to long network calls |
| `io.project` | The name the project is installed under |
| `io.baseUrl` | The address of the runtime, for its public routes |

The CLI compiles each activity file with the npm packages it imports into one bundle. Name
the file `*.activity.ts`: a file that declares an activity under another name is not
deployed as one, and the CLI warns about it.

## Call it from a process

Import the activity and pass it to `ctx.activity` with its arguments. The call is typed from
the activity:

```ts
// processes/import-bank-statement.process.ts
import { process } from '@codenotch/process';
import { parseBankStatement } from '../activities/parse-bank-statement.activity';

export const importBankStatement = process({
    id: 'ImportBankStatement',
    description: 'Reads a bank statement and announces each payment in it',
    auth: { scope: 'internal', roles: ['Accountant'] },
    run: async (ctx, input: { csv: string }): Promise<{ payments: number }> => {
        const lines = await ctx.activity(parseBankStatement, { csv: input.csv }, { timeout: 'PT30S' });

        for (const line of lines) {
            await ctx.sendSignal('billing.bankPayment.received', { date: line.date, amount: line.amount, reference: line.reference });
        }
        return { payments: lines.length };
    },
});
```

The arguments and the result travel as JSON: pass and return plain data.

## What an activity may do

An activity runs on Node.js, with the network and the npm packages it imports. It may not use
the file system, start child processes or worker threads, or load native addons: such a call
fails the activity with the code `node.accessDenied`.

A deployment stores the bundle as it is, whatever modules it names. A module the activity
runtime cannot load fails the call that needs it, with the code `activity._unexpected`.

An activity holds no credentials and has no access to your project's data. The process
passes what the activity needs, a parameter's value included, and stores what it returns.

## Results, retries and timeouts

The result is recorded in the journal: when the run replays, `ctx.activity` returns it
without running the activity again. An activity runs again only when the runtime stopped
before it could record the result, or to retry a failed attempt. Write activities that are
safe to run twice, with `io.idempotencyKey` for the APIs they call.

The options of `ctx.activity(handle, args, options)`:

| Option | What it does |
| --- | --- |
| `timeout` | How long one attempt may take, such as `'PT30S'`. When it elapses, `io.signal` fires and the attempt fails |
| `retry` | How to try again: `{ attempts, interval }` or `{ attempts, backoff }`, as for [`ctx.fetch`](http-calls.md#retries-and-timeouts) |

The runtime retries an attempt that timed out or that the activity runtime itself could not
complete: three attempts in all by default. **An error your activity throws is not
retried**: it ends the call at once.

## Handle a failure

An error the activity throws reaches the process as a `ProcessError`. Its `code` is the
`code` property of the thrown error, or `node.error` when it has none, and its `message` is
the error's message. Above, a statement without a `Reference` column fails the call with the
code `statement.invalid`. Catch it in the process like any [error](errors.md).

## Change an activity safely

You may change the code of an activity at any time, even while runs wait: their recorded
results stay as they are, and the new code applies to the calls that come next.

An activity is a plain function on the Node.js side: a unit test can call it with a fake `io`.
To replace it in process tests, see [Test your processes](../testing.md).

## Next steps

- [Call an HTTP API](http-calls.md): call an API from the process itself, without an
  activity.
- [Handle errors and compensate](errors.md): what to do when a step fails.
- [Deploy new code to running processes](versioning.md): change processes while runs wait.
