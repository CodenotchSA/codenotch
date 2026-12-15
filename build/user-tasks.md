# Ask a person: user tasks

Some steps need a person: an approval, a review, a form only a human can fill in. A user task
gives that work to a person, a role or anyone holding a link, with a form; your process waits
for the answer, for minutes or for weeks, and continues with what the person entered. This
page shows how to create a task, design its form, choose who gets it, tell them, escalate it,
and react to its end.

## Before you begin

- [Wait, signal and combine](processes/waits-and-signals.md): a task is a wait.
- [Step 5 of the tutorial](../tutorials/add-an-approval.md) builds a first approval task.
- The roles you assign tasks to are declared in your manifest. See [Tour of a
  project](../get-started/project-tour.md#the-manifest).

## Create a task and wait for the answer

```ts
// processes/review-refund.process.ts
import { process, signal } from '@codenotch/process';

export const reviewRefund = process({
    id: 'ReviewRefund',
    trigger: signal('refunds.requested'),
    run: async (ctx, input: { orderId: string; amount: string; reason: string }): Promise<{ approved: boolean }> => {
        const task = await ctx.userTask({
            title: `Refund for order ${input.orderId}`,
            description: 'Check the order and decide on the refund.',
            assign: { role: 'Support' },
            priority: 'high',
            dueIn: { days: 2 },
            tags: ['refund'],
            context: { order: input.orderId, amount: input.amount, reason: input.reason },
            form: {
                fields: [
                    { type: 'markdown', content: 'Refunds above **CHF 200** need a comment.' },
                    {
                        key: 'decision', type: 'select', label: 'Decision', required: true,
                        options: [{ value: 'approve', label: 'Approve' }, { value: 'reject', label: 'Reject' }],
                    },
                    { key: 'comment', type: 'textarea', label: 'Comment', maxLength: 500 },
                ],
            },
        });

        await ctx.chat().send(`A refund waits for a decision: ${task.portalUrl}`);

        const outcome = await task.outcome;
        const answer = outcome.output as { decision: 'approve' | 'reject'; comment?: string };
        return { approved: answer.decision === 'approve' };
    },
});
```

`ctx.userTask` creates the task and returns its handle. `await task.outcome` waits until a
person completes the form: the run survives restarts and new deployments while it waits.
The outcome has `output`, the values entered, `completedBy`, the id of the person, and
`completedAt`. Cast `output` to the shape of your form, as above.

| Field | What it says |
| --- | --- |
| `title` | What the task is, as people see it in their list. Required |
| `form` | The fields to fill in. Required |
| `assign` | Who gets the task. Required |
| `description` | More about the task, shown above the form |
| `context` | Read-only data shown beside the form, such as the order or the amount |
| `priority` | `low`, `normal` (the default), `high` or `critical` |
| `tags` | Free labels, to filter the task lists and to recognise the task in a trigger |
| `due` or `dueIn` | A deadline, absolute or relative. It sorts the lists and marks a late task as overdue; it never changes the task by itself |

## Design the form

| Field `type` | Value |
| --- | --- |
| `text`, `textarea` | A text. `minLength`, `maxLength`, `pattern` |
| `number` | A number. `min`, `max`, `step` |
| `boolean` | `true` or `false` |
| `select` | One of the `options`, each `{ value, label? }` |
| `multiselect` | Several of the `options`. `minItems`, `maxItems` |
| `date` | A date, `yyyy-MM-dd`. `min`, `max` |
| `datetime` | A date and time, ISO 8601. `min`, `max` |
| `markdown` | No value: a text block written in Markdown, in `content` |

Every field but `markdown` has a `key`, the name of its value in the output, and takes `label`,
`description`, `placeholder`, `required`, `readonly` and `default`.

The runtime checks every answer against the form, whoever sends it: a missing required value,
an unknown key or a value of the wrong type refuses the completion, and the task stays open. The
output holds exactly the values of the fields a person can edit. The form is fixed when the task
is created: a new deployment never changes the form of an open task.

## Choose who gets the task

| `assign` | Who | Where they find it |
| --- | --- | --- |
| `{ user: '<id>' }` | One internal user, by id | **Tasks**, **My tasks** in the portal |
| `{ role: 'Support' }` | Any holder of a role of the project | **Tasks**, **Queue**: one of them clicks **Claim this task**, and can release it back to the queue |
| `{ public: true }` | Anyone holding the task's link, signed in or not | The link only |

Administrators see every task, under **All tasks**. External users never see the portal: give
a customer or a partner a public task, never an assigned one. See [Work on
tasks](../portal/tasks.md).

## Tell people about the task

The runtime does not notify anyone: your process does, with the links of the handle.

- `task.portalUrl` is the task's page in the portal, an absolute address. The people the task
  is assigned to open it after signing in. Put it in the chat message or the email that tells
  them, as in the example above.
- `task.shareUrl`, for a public task, opens the task without an account. Whoever holds it can
  complete the task once: the first valid answer wins, and `completedBy` stays empty. The link
  works for 30 days, and stops when the task ends.

```ts
// processes/collect-feedback.process.ts
import { process, signal } from '@codenotch/process';

export const collectFeedback = process({
    id: 'CollectFeedback',
    trigger: signal('orders.delivered'),
    run: async (ctx, input: { orderId: string; email: string }): Promise<{ rating: number }> => {
        const task = await ctx.userTask({
            title: `Feedback on order ${input.orderId}`,
            assign: { public: true },
            form: {
                fields: [
                    { key: 'rating', type: 'number', label: 'Your rating, from 1 to 5', required: true, min: 1, max: 5 },
                    { key: 'comment', type: 'textarea', label: 'Anything to add?' },
                ],
            },
        });

        await ctx.email().send({
            to: input.email,
            subject: 'How was your order?',
            text: `Tell us in one minute: ${task.shareUrl}`,
        });

        const outcome = await task.outcome;
        return { rating: (outcome.output as { rating: number }).rating };
    },
});
```

## Escalate a late task

Race the outcome against a timer. The task stays open when the timer wins, so you can remind
someone, then wait again:

```ts
// processes/approve-contract.process.ts
import { process, signal } from '@codenotch/process';

export const approveContract = process({
    id: 'ApproveContract',
    trigger: signal('contracts.submitted'),
    run: async (ctx, input: { contractId: string; managerId: string }): Promise<{ signed: boolean }> => {
        const task = await ctx.userTask({
            title: `Sign contract ${input.contractId}`,
            assign: { user: input.managerId },
            form: { fields: [{ key: 'signed', type: 'boolean', label: 'I approve this contract', required: true }] },
        });

        const first = await ctx.race({ done: task.outcome, late: ctx.wait({ days: 2 }) });
        if (first.key === 'late') {
            await ctx.chat().send(`Contract ${input.contractId} has waited two days: ${task.portalUrl}`);
        }

        const outcome = await task.outcome;
        return { signed: (outcome.output as { signed: boolean }).signed };
    },
});
```

## Manage a task from its process

| Member of the handle | Does |
| --- | --- |
| `id` | The task's id |
| `outcome` | Settles when the task is completed |
| `get()` | The task as it stands: `state` (`open`, `inProgress`, `completed` or `cancelled`), assignee, priority, tags, due date, output |
| `assign(userId)` | Gives the task to another user. For a task assigned to a user, or a role task someone claimed |
| `cancel()` | Cancels the task; `false` when it had already ended |

When a task is cancelled, by the process or by an administrator, `outcome` fails with a
`ProcessError` of code `userTask.cancelled`, which you can catch.

A task never outlives a run that failed or was cancelled: the runtime cancels it, so nobody
works on a form no process waits for. To keep the task in that case, create it with
`ctx.userTask(definition, { detached: true })`.

A task that ended, completed or cancelled, stays on the runtime with its answer until an
administrator deletes it, in the portal or through the platform API. See [Work on
tasks](../portal/tasks.md).

## React to tasks nobody waits for

A process can start whenever a task of the project ends: a detached task that outlived its
run, or a task an administrator created in the portal.

```ts
// processes/on-refund-reviewed.process.ts
import { process, userTaskEvent, type UserTaskCompletedEvent } from '@codenotch/process';

export const onRefundReviewed = process({
    id: 'OnRefundReviewed',
    trigger: userTaskEvent.completed(),
    run: async (ctx, input: UserTaskCompletedEvent): Promise<void> => {
        if (!input.tags.includes('refund')) {
            return;
        }
        ctx.log.info('refund reviewed', { task: input.taskId, by: input.completedBy, output: input.output });
    },
});
```

The trigger hears every task of the project: tell them apart by `title` or `tags`. The input
of `userTaskEvent.completed()` has `taskId`, `title`, `tags`, `output`, `completedBy` and
`completedAt`; the input of `userTaskEvent.cancelled()`, `UserTaskCancelledEvent`, has
`cancelledBy`, `null` when a process cancelled the task, and `cancelledAt`. A process that
waits for its own task needs no trigger: its `outcome` is enough.

## Let the assistant draft the answer

When the runtime's assistant is set up, the person working on a task can click **Draft with AI**
on its page: the assistant fills the form from the task's title, description and context, and
the person checks the values before completing. The draft never completes the task by itself.
See [The assistant](../portal/assistant.md).

## Test your tasks

In a test, complete a task as a person would, with `env.userTask(id).complete({ decision:
'approve' })`, or cancel it with `.cancel()`. The id is the one the process created:
`const [task] = await run.activityCalls('userTask.create')`. See [Step 7 of the
tutorial](../tutorials/test-the-processes.md) and [Test your processes](testing.md).

## Next steps

- [Work on tasks](../portal/tasks.md): what people see in the portal.
- [Wait, signal and combine](processes/waits-and-signals.md): more ways to wait and race.
