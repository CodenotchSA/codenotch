# Step 7: Test your processes

In this step you write tests for the whole flow: an expense is submitted, the manager
approves it, the employee gets the email. The tests are [vitest](https://vitest.dev) tests:
`cn project test` starts a runtime in test mode beside them, with your project deployed into
a throwaway environment, and the tests drive it. The whole flow runs in a second or two.

## Before you begin

- [Step 6: Send an email with a PDF](send-an-email.md).
- `vitest` and `@codenotch/sdk` among the `devDependencies` of the project. A project
  `cn project new` created has them; otherwise:

```bash
npm install --save-dev vitest@~4.0.18 @codenotch/sdk@<version>
```

`<version>` is the version of the project's `@codenotch/process` package, such as `1.2.4`.

## Write the tests

Create the file `tests/expenses.test.ts`:

```ts
// tests/expenses.test.ts
import { expect, test, type SentEmail } from '@codenotch/sdk/testing';

test('an approved expense is recorded and its employee receives the receipt', async ({ env }) => {
    await env.table('Expense').seed([]);
    const sent: SentEmail[] = [];
    env.email().mock({ send: (message) => { sent.push(message); } });

    const employee = await env.user({ email: 'ada@example.com' });
    const submit = await env.start<{ id: string }>('SubmitExpense', {
        input: { description: 'Train to Geneva', amount: '42.50' },
        user: employee,
    });
    const { id } = submit.output;

    const [approval] = await env.runs('ApproveExpense');
    const [task] = await approval.activityCalls('userTask.create');
    await env.userTask(task.id).complete({ decision: 'approve', comment: 'Thanks!' });

    expect(approval.output).toEqual({ status: 'Approved' });
    expect(await env.table('Expense').rows()).toContainMatch({ Id: id, Status: 'Approved' });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: ['ada@example.com'] });
    expect(sent[0].attachments).toHaveLength(1);
});

test('an amount that is not positive is refused', async ({ env }) => {
    const employee = await env.user({ email: 'grace@example.com' });
    const run = await env.start('SubmitExpense', {
        input: { description: 'Lunch', amount: '-5' },
        user: employee,
    });

    await expect(run).toFail('expense.invalidAmount');
});
```

What each part does:

- `env` is the test environment, a fixture every test receives: your project, deployed with
  an empty database.
- `env.table('Expense').seed([])` empties the table. The database is not reset between
  tests, so seed every table a test depends on.
- `env.email().mock(…)` replaces the email connector: nothing is sent, and the test keeps
  what would have been. Without the mock the environment's own email connector would take
  the message and send nothing; the mock is how the test reads it.
- The templates render for real, and the PDF is a placeholder page: the test needs no browser
  and mocks nothing of the rendering. The email carries the attachment.
- `env.user(…)` creates a user, and `env.start` starts a process as that user: the process's
  `auth` is checked exactly as in production. Users stay for the following tests of the same
  `cn project test`: give each test its own email.
- `env.runs('ApproveExpense')` finds the run the signal started, and `activityCalls` the
  task it created. Here an activity call is a call the run made through `ctx`, which the test
  environment records, not a call of one of your project's
  [activities](../build/processes/activities.md): `activityCalls('userTask.create')` lists the
  run's calls of `ctx.userTask`. `env.userTask(id).complete(…)` answers the task as a manager
  would: the form is checked, and the waiting run continues.
- `expect` is vitest's: `toMatchObject` checks the fields listed and ignores the others,
  `toContainMatch` finds one row among many. `toFail` checks that a run failed, with that
  error code; `toSucceed` checks that it succeeded.
- A test sees a run fail only if it checks it. Reading `submit.output` checks it: a failed
  run throws its error there. A test that only reads tables after a run says
  `await expect(run).toSucceed()` first, or a failed run shows up as a wrong table instead of its
  error.

## Run the tests

```bash
cn project test
```

```text
 RUN  v4.0.18 /home/ada/expenses

 ✓ tests/expenses.test.ts (2 tests) 1203ms
   ✓ an approved expense is recorded and its employee receives the receipt  987ms
   ✓ an amount that is not positive is refused  216ms

 Test Files  1 passed (1)
      Tests  2 passed (2)

✓ 2 test(s): 2 passed, 0 failed (report: /home/ada/expenses/tests/test-report.json)
```

The CLI also writes the full report to `tests/test-report.json`: each test, and for a failure,
the values compared and the journals of the runs it caused.

To run one test, give its file and its line: `cn project test tests/expenses.test.ts:5`.
`cn project test --watch` keeps the environment up and reruns the tests when you change a
process; `--coverage` adds to the report which processes the tests exercised, and which none
ever started.

## What you did

- You tested the whole flow, a person's decision included, in a second or two.
- You replaced the email connector with a mock, and let the platform do the rest for real.

## Next steps

- [Step 8: Deploy to a server](deploy.md).
- [Test your processes](../build/testing.md): everything the test environment can do,
  including moving the clock forward.
