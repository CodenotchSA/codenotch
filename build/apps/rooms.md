# Exchange live messages in a room

People who open the same page can work on it together: they see who else is there, what a
colleague is writing, and what a process has done, as it happens. A room carries these messages
between the pages of your app and the processes of your project. This page shows how to declare
a room, decide who joins it, and send and receive messages on both sides.

## Before you begin

- [Build a React app](react.md): the hook and the `cn` object.
- [Start a process: triggers](../processes/triggers.md): how a process starts.
- The examples use the `Expense` table of the [tutorial](../../tutorials/store-data.md), and a
  role `Manager` declared in `manifest.json`.

To refresh a page when records change, you need no room: see [Follow the changes of a
table](react.md#follow-the-changes-of-a-table).

## How it works

1. Your project declares a type of room, such as `ExpenseRoom`, and the messages that go
   through it.
2. A page joins a room of that type by an id you choose, such as the id of an expense. The
   pages that join with the same id are in the same room.
3. A process decides who joins.
4. The members write to each other, and no process runs for it. Your processes write to the
   room too.

A room stores nothing. A message reaches the pages that are in the room when it is sent, and a
page that is away misses it. Keep what must last in a table.

## Declare the room and decide who joins

```ts
// processes/expense-room.process.ts
import { defineRoom, messages, process, room } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export type PageMessages = { writing: { field: string } };
export type ProcessMessages = { decided: { status: string } };

export const ExpenseRoom = defineRoom({
    name: 'ExpenseRoom',
    presence: 'full',
    client: messages<PageMessages>(),
    server: messages<ProcessMessages>(),
});

export const joinExpenseRoom = process({
    id: 'JoinExpenseRoom',
    description: 'Lets the employee and the managers into the room of an expense',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: room(ExpenseRoom).join(),
    run: async (ctx, input): Promise<void> => {
        const expense = await ctx.table(Expense).require(input.room);
        if (expense.EmployeeId !== ctx.user.id && !ctx.user.roles.includes('Manager')) {
            return ctx.respond(403, { error: 'This expense is not yours.' });
        }
        await ctx.room(ExpenseRoom, input.room).accept();
    },
});
```

`defineRoom` takes:

| Key | What it is |
| --- | --- |
| `name` | The name of the type, unique in the project: a letter, then letters, digits or `_`, 63 characters at most |
| `presence` | What the members learn of each other. `'none'` by default. See [Show who is there](#show-who-is-there) |
| `client` | The messages the pages send, each with the type of its content |
| `server` | The messages your processes send, each with the type of its content |

Export the declaration: your app and your other processes import it. The runtime checks every
message against it, so nothing else goes through the room. A message is named with a letter,
then letters, digits, `.`, `_` or `-`, 64 characters at most, and never `ready`, `members` or
`refused`, the room's own events.

The process with the trigger `room(ExpenseRoom).join()` runs each time a page asks to join:

- **`input.room` is the id the page asks for**, and `ctx.user` the person who asks.
- **`ctx.room(ExpenseRoom, input.room).accept()` lets the page in.**
- **Anything else keeps it out.** `ctx.respond(status, body)` refuses with a reason of yours. A
  run that ends without accepting refuses with `403`, so a case you forget never opens a room.
- **The process must declare `auth`**, as for a route. See [Who may start a
  process](../processes/triggers.md#who-may-start-a-process).
- **It decides again each time the page reconnects**, at least once an hour. Someone who lost
  the right to be there leaves the room then.
- **One process decides for each type of room.** The deployment refuses a second one, and warns
  when a type has none: nobody can join its rooms.

## Join from a page

This component shows who has the expense open, who is writing, and the decision as soon as it
is taken:

```tsx
// apps/components/expense-activity.tsx
import React, { useEffect, useRef, useState } from 'react';
import { useCodenotch, type IJoinedRoom, type IRoomMember } from '@codenotch/react';
import { ExpenseRoom, type PageMessages, type ProcessMessages } from '../../processes/expense-room.process';

export function ExpenseActivity({ expenseId }: { expenseId: string }) {
    const cn = useCodenotch();
    const room = useRef<IJoinedRoom<PageMessages, ProcessMessages>>(undefined);
    const [members, setMembers] = useState<IRoomMember[]>([]);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        const joined = cn.room(ExpenseRoom, expenseId).join();
        joined.on('ready', (ready) => setMembers(ready.members));
        joined.on('members', (current) => setMembers(current));
        joined.on('refused', () => setNotice('You cannot follow this expense.'));
        joined.on('writing', ({ field }, from) => {
            const author = joined.members.find((member) => member.id === from);
            setNotice(`${author?.user?.name} is writing the ${field}`);
        });
        joined.on('decided', ({ status }) => setNotice(`Decision: ${status}`));
        room.current = joined;
        return () => joined.leave();
    }, [cn, expenseId]);

    return <section>
        <p>Here now: {members.map((member) => member.user?.name).join(', ')}</p>
        <textarea onChange={() => room.current?.send('writing', { field: 'comment' })} />
        <p role="status">{notice}</p>
    </section>;
}
```

Open the page in two browsers: each one shows the other arrive, and tells when the other writes.

`cn.room(ExpenseRoom, id).join()` returns at once, and `on(name, handler)` tells what happens
next:

| Name | When | What the handler receives |
| --- | --- | --- |
| `ready` | The page is in the room: the first time, and after each reconnection | `{ member, members, count }`: this page's own member, everyone in the room, and how many they are |
| `members` | Someone joined or left | The members now in the room, then what changed |
| `refused` | The page may not join | `{ status, body }`: the answer of the process |
| A message of the room, such as `writing` | A page or a process sent it | Its content, then who sent it: the id of a member, or `null` for a process |

- **`send(name, content)` reaches every other member**, never the page that sends. With a third
  argument, `{ to: member.id }`, it reaches that member alone.
- **You can send at once.** A message sent before `ready`, or while the connection is down,
  leaves when the page is in the room.
- **The page reconnects by itself**, and `ready` comes again. It may have missed messages:
  reload in `ready` what the page shows from your tables.
- **A refusal is final.** To try again, after a sign-in for example, call `join()` again.
- **Call `leave()`** when the component goes away, as the effect above does.

## Send from a process

Any process of the project sends to a room with `ctx.room(type, id).send`:

```ts
// processes/decide-expense.process.ts
import { process } from '@codenotch/process';
import { Expense } from '../tables/expense.table';
import { ExpenseRoom } from './expense-room.process';

export const decideExpense = process({
    id: 'DecideExpense',
    description: 'Records the decision of a manager and tells whoever has the expense open',
    auth: { scope: 'internal', roles: ['Manager'] },
    run: async (ctx, input: { id: string; status: 'Approved' | 'Rejected' }): Promise<void> => {
        await ctx.table(Expense).write(input.id, { Status: input.status });
        await ctx.room(ExpenseRoom, input.id).send('decided', { status: input.status });
    },
});
```

- Every page in the room receives the message. When the room is empty, nothing happens and the
  run goes on.
- A message that is not declared under `server`, or whose content does not fit its type, fails
  the run with a `ProcessError` of code `room.message.refused`.

## Show who is there

`presence`, in the declaration, says what the members learn of each other:

| `presence` | What a page knows |
| --- | --- |
| `'none'` (the default) | Nothing about the others |
| `'count'` | How many members the room has, in `count` |
| `'connection'` | An id for each member, in `members`, and who sent each message |
| `'full'` | The same, and the user id and the name of each member who is signed in, in `user` |

- **A member is an open page, not a person.** Someone with two tabs open is two members, with
  the same `user`.
- **A member gets a new id when its page reconnects.** Never store it.
- **Writing to one member needs `'connection'` or `'full'`**: the other two give no id.
- **`'full'` shows every member the name of the others.** Choose it when they may know each
  other: a team, not the visitors of a public page.

## Limits

| What | Limit |
| --- | --- |
| The id of a room | 1 to 128 letters, digits, `.`, `_`, `:`, `~` and `-`. Two ids that differ only by their letter case are the same room |
| The content of a message | 16 KB of JSON |
| The messages a page sends | 50 per second. Beyond that, they wait and leave later |
| The members of a room | 200. The next page to join is refused with `409` |
| What a page follows at once | 20 rooms and sources of `cn.subscribe` together |

## Test the room

A process test starts the join process like any other. `run.response.room` is the room it let
the caller into, and `run.sentRoomMessages()` lists what a run sent:

```ts
// tests/expense-room.test.ts
import { expect, test } from '@codenotch/sdk/testing';

const id = '9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c';

test('a manager joins the room of an expense, and the room hears of the decision', async ({ env }) => {
    const manager = await env.user({ email: 'manager@example.com', roles: ['Manager'] });
    await env.table('Expense').seed([{
        Id: id, EmployeeId: 'someone-else', EmployeeEmail: 'ada@example.com', Description: 'Train to Bern',
        Amount: '54.00', Status: 'Submitted', SubmittedAt: '2026-11-30T08:00:00Z',
    }]);

    const joined = await env.start('JoinExpenseRoom', { input: { room: id }, user: manager });
    expect(joined.response).toMatchObject({ room: { type: 'ExpenseRoom', id } });

    const decision = await env.start('DecideExpense', { input: { id, status: 'Approved' }, user: manager });
    await expect(decision).toSucceed();
    expect(await decision.sentRoomMessages()).toEqual([
        { type: 'ExpenseRoom', room: id, kind: 'decided', payload: { status: 'Approved' } },
    ]);
});
```

A test does not join a room as a page: to see the messages between pages, open the app twice.
See [Test your processes](../testing.md).

## Next steps

- [Follow the changes of a table](react.md#follow-the-changes-of-a-table): refresh a page
  without a room.
- [Send push notifications](push-notifications.md): reach people whose page is closed.
- [React API](../../reference/react-api.md#rooms): every member of a room.
