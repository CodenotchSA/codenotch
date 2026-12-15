# Handle errors and compensate

A run can fail: your code refuses an input, an API is down, a record is missing. This page
shows how to end a run with an error its caller understands, which errors the platform
throws, what a failed or stopped run leaves in your tables, and how to undo what it did.

## Before you begin

- [What a process is](README.md) and [Durable execution](durable-execution.md).

## End a run with a ProcessError

Throw a `ProcessError` for what the caller should know: a code for its logic, a message for
people, and optional details. `new ProcessError(code, options)` takes these options:

| Option | What it is |
| --- | --- |
| `message` | The sentence for people. Without it, the message is the code |
| `details` | JSON data for whoever catches the error |
| `status` | The HTTP status an [HTTP route](../project-api/requests-and-responses.md) answers with, from `400` to `599`. Default `400` |
| `cause` | The error that caused this one |

The `BookTrip` process [below](#undo-something-that-is-not-a-write) throws two of them. The code and
the message reach the caller: the HTTP response, the result of `cn project run`
(`[trip.flightFull] The flight is full.`), the [platform
API](../../platform-api/following-runs.md), and a parent process, which catches the same
`ProcessError` (see [Call other processes](calling-processes.md#when-the-child-fails)).

Any other error the run does not catch also fails the run. An error is an ordinary JavaScript
error: catch it with `try` and `catch` when the process can go on. A run that catches its error
and returns ends in success.

## Errors the platform throws

| Error | Thrown when |
| --- | --- |
| `NotFoundError` | `require()` finds no record. An HTTP route answers `404` |
| `ProcessError` with a platform code | A step of the platform fails: `fetch.blockedUrl`, `datastore.writeRejected`, `node.accessDenied`, `concurrency.skipped`, `process.invalidInput`, `permission.denied`… |
| `ConflictError`, of `@codenotch/orm` | A write meets a key or a unique value that another row holds |
| `TimeoutError` | `ctx.withTimeout` gives up |
| `CancelledError` | The run is stopped while it waits |
| `CallFailedError` | A called process failed with an error that is not a `ProcessError` |
| `CallCompletedError` | A called process ended before sending the event its parent waits for |

Import the classes from `@codenotch/process`, and `ConflictError` from `@codenotch/orm`. Catch
what your process can handle, by class and by `code`, as the `CloseMonth` process of [Call
other processes](calling-processes.md#call-a-process-of-another-file) does. Let the rest
through: an uncaught error fails the run.

A run that fails shows as **Error** in the portal, with its error and the step that threw it.
`cn project instances --errors` lists the failed runs of the project.

## Await every step, or its error is lost

A step is a `ctx` call that does work: a write, a query, `ctx.fetch`, `ctx.activity`, a call to
a connector such as `ctx.email().send(…)`. It returns a promise. Always `await` it:

```ts
await ctx.tables.Expense.write(input.id, { Status: 'Approved' });
await ctx.email().send({ to: [input.email], subject: 'Your expense is approved', text: 'It will be paid this month.' });
```

A step you do not await still runs. The run ends only when your code has ended and every step
it started has ended. What changes is where its error goes:

- An awaited step that fails throws at its `await`. Your code catches the error, or the run
  fails.
- A step that is not awaited and fails throws nothing. No `catch` receives the error, the run
  goes on, and it can end in success although the email was never sent.

The failed step is in the timeline of the run. When the step fails after your code has ended,
the run also logs a warning: `a step the run did not await failed: email.send: …`.

> [!IMPORTANT]
> Never leave out the `await` of a step whose failure must stop the run. Without the `await`,
> the run does not fail when the step fails.

## A write that succeeded stays

Each `write`, `patch` and `delete` of `ctx.table` and `ctx.doc`, and each `ctx.data` write, is
saved when its `await` returns. Other runs and your apps read it from that moment. There is no transaction around a
run: when the run fails or is cancelled later, the write stays as it is.

This is what you want for a counter, an audit row or a "last error" column:

```ts
// processes/check-code.process.ts
import { process, ProcessError } from '@codenotch/process';

export const checkCode = process({
    id: 'CheckCode',
    auth: { scope: 'internal' },
    run: async (ctx, input: { code: string }): Promise<{ ok: true }> => {
        const login = await ctx.tables.Login.require(ctx.user.id);
        if (input.code !== login.ExpectedCode) {
            // The count is saved before the run fails, and it stays
            await ctx.tables.Login.write(ctx.user.id, { FailedCodes: login.FailedCodes + 1 });
            throw new ProcessError('auth.invalidCode', { status: 401 });
        }
        return { ok: true };
    },
});
```

> [!IMPORTANT]
> A run that fails halfway leaves the writes it made before the failure. When that would leave
> your data in a wrong state, use one of the two ways below.

## Undo a write when the run fails

Pass `{ undoOnFailure: true }` to a write that must not outlive a failed run:

```ts
// processes/approve-expense.process.ts
import { process } from '@codenotch/process';

export const approveExpense = process({
    id: 'ApproveExpense',
    auth: { scope: 'internal' },
    run: async (ctx, input: { id: string }): Promise<void> => {
        await ctx.tables.Expense.write(input.id, { Status: 'Approved' }, { undoOnFailure: true });

        // If this call throws, the run fails and the expense gets its former status back
        await ctx.fetch('https://accounting.example.com/expenses', { method: 'POST', body: { id: input.id } });
    },
});
```

- `write`, `patch` and `delete` accept the option, on a table and on a document store. A
  `ctx.data` write accepts it in `run`: `.run({ undoOnFailure: true })`.
- The option is `false` when you leave it out.
- The undo runs when the run fails through an error it does not catch, or when the run is
  cancelled. It goes through the writes that asked for it, newest first.
- The undo restores what the write changed: a row the write created is deleted, a row it
  changed gets its former values back, a row it deleted is created again.
- The undo never overwrites a later change. When someone changed the row after your write,
  the undo of that write is skipped, without an error.
- The undo is not a transaction. Between the write and the failure, the row was visible to
  everyone.
- A table write is undone only while the runtime keeps the journal of its database writes: 7
  days by default, `JOURNAL_TTL_DAYS` in the [configuration](../../reference/configuration.md#data-retention).
  A run that fails later leaves its older table writes as they are.
- A run that catches the error and ends normally undoes nothing.

## Undo something that is not a write

The platform knows how to undo a write. For anything else, such as a payment, a booking or a
call to another system, register your own step with `ctx.onCompensate` right after the action
succeeded. This process books a hotel room and a flight. When the flight is full, the run fails,
and its handler cancels the room:

```ts
// processes/book-trip.process.ts
import { process, ProcessError } from '@codenotch/process';

export const bookTrip = process({
    id: 'BookTrip',
    description: 'Books a hotel room and a flight, or neither',
    auth: { scope: 'internal' },
    run: async (ctx, input: { tripId: string; hotelId: string; flightId: string }): Promise<{ status: 'Booked' }> => {
        const hotel = await ctx.fetch<{ reservationId: string }>('https://api.hotels.example.com/v1/reservations', {
            method: 'POST',
            body: { hotel: input.hotelId, reference: input.tripId },
            idempotencyKey: true,
        });
        if (!hotel.ok) {
            throw new ProcessError('trip.hotelUnavailable', { status: 409, message: 'The hotel has no room for these dates.' });
        }
        const { reservationId } = hotel.json();
        ctx.onCompensate(async () => {
            await ctx.fetch(`https://api.hotels.example.com/v1/reservations/${reservationId}`, { method: 'DELETE' });
        });

        const flight = await ctx.fetch('https://api.flights.example.com/v1/bookings', {
            method: 'POST',
            body: { flight: input.flightId, reference: input.tripId },
            idempotencyKey: true,
        });
        if (!flight.ok) {
            throw new ProcessError('trip.flightFull', { status: 409, message: 'The flight is full.', details: { flightId: input.flightId } });
        }
        return { status: 'Booked' };
    },
});
```

- A handler always runs when the run fails or is stopped. It needs no option.
- Handlers and the writes made with `undoOnFailure` run in one list, newest first.
- A handler that throws is logged, and the list goes on. Then the run ends with its error.
- The user tasks the run created are cancelled too, unless it created them with
  `{ detached: true }`.

## Undo and carry on: ctx.compensate

To undo without failing the run, call `await ctx.compensate()`. It runs the same list at once
and empties it: the handlers, and the writes made with `undoOnFailure`. A write made without
the option is not on the list and stays. Replace the last `throw` of `BookTrip` with:

```ts
if (!flight.ok) {
    await ctx.compensate();
    return { status: 'NotBooked' };
}
```

and declare the output as `Promise<{ status: 'Booked' | 'NotBooked' }>`. The caller then gets
an answer instead of an error.

## Write several rows as one

When several rows must be saved together or not at all, do not rely on the undo: write them
in one `ctx.data` document, which the database saves as one transaction.

```ts
await ctx.data.exec([
    ctx.data.write(Orders).insert({ Id: orderId, Status: 'Open' }),
    ctx.data.write(OrderLines).insert({ Id: ctx.uuid(), OrderId: orderId, Quantity: 2 }),
]).run();
```

If one command is refused, none is saved. Once saved, the document stays like any other write.
To have it undone when the run fails later, pass the option to `run`:
`.run({ undoOnFailure: true })`.

## Stop a run

You can stop a run that waits or works: with **Stop** on its page in the portal, with
`cn project instance <id> --stop`, or from its parent with
[`handle.cancel()`](calling-processes.md#the-call-handle). A [concurrency
declaration](concurrency.md) with `'replace'` stops runs too.

The waits of a stopped run throw a `CancelledError`, the list of undo steps runs, and the run
ends as **Stopped**.

## Retry a step instead of failing

Most failures of the outside world are short. Before you catch them, let the runtime retry:

- `ctx.fetch` and `ctx.activity` retry network failures and timeouts, three attempts by
  default, and take a `retry` option: see [Call an HTTP API](http-calls.md#retries-and-timeouts).
- Sending an email or an SMS is tried once by default, so that a message is not sent twice.
  Their `retry` option is described in [Connectors](../integrations/README.md).

## Test what a failed run leaves

In a process test, every write runs for real, and so does its undo. Start the process, make it
fail, and read the table:

```ts
// tests/approve-expense.test.ts
import { expect, test } from '@codenotch/sdk/testing';

const EXPENSE = '5d1c0000-0000-4000-8000-000000000001';

test('a failed approval leaves the expense as it was', async ({ env }) => {
    await env.table('Expense').seed([{
        Id: EXPENSE, EmployeeId: 'ada', EmployeeEmail: 'ada@example.com', Description: 'Train to Geneva',
        Amount: '42.50', Status: 'Submitted', SubmittedAt: '2026-01-05T09:00:00Z',
    }]);
    env.onFetch('https://accounting.example.com/*', () => { throw new Error('accounting is down'); });

    const manager = await env.user({ email: 'grace@example.com' });
    const run = await env.start('ApproveExpense', { input: { id: EXPENSE }, user: manager });

    expect(await env.table('Expense').get(EXPENSE)).toMatchObject({ Status: 'Submitted' });
    const [write] = await run.activityCalls('table.write');
    expect(write.undoOnFailure).toBe(true);
});
```

- The table shows the result: the status is back to `Submitted`.
- `run.activityCalls('table.write')` lists what the run handed each write. A write that asked
  for its undo carries `undoOnFailure: true`; a write that did not carries no such key. For a
  `ctx.data` write, read `run.activityCalls('cnql.write')` the same way.

## Next steps

- [Requests, responses and errors](../project-api/requests-and-responses.md): what an HTTP
  caller receives for each error.
- [Write in transactions and in bulk](../data/transactions-and-bulk-writes.md): save several
  rows together.
- [Monitor process runs](../../portal/monitoring.md): find failed runs and their errors.
- [Step 7: Test your processes](../../tutorials/test-the-processes.md): the test environment.
