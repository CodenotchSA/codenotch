# Build a React app

An app talks to its project through the `@codenotch/react` package: it starts processes and
waits for their result, reads tables and document stores and follows their changes, exchanges
live messages, receives push notifications, knows who is signed in, reads the parameters the
project shows to its apps, and switches language and theme. This page shows each of these with
a working example.

## Before you begin

- A project with an app: follow the [Quickstart](../../get-started/quickstart.md), or read
  [Web apps in a project](README.md).
- A process to start, as in [What a process is](../processes/README.md), and a table to read,
  as in [Declare a table](../data/tables.md).

A project created with `cn project new` has the packages already: `@codenotch/react`, and
`@codenotch/orm` for the queries. They need React 19 or later. There is nothing to configure:
the runtime gives the app its environment before your first component renders.

## Start a process

Everything goes through one object, `cn`, which the hook `useCodenotch` gives a function
component:

```tsx
// apps/index.tsx
import React, { useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { submitExpense } from '../processes/submit-expense.process';

const index: React.FC<{}> = () => {
    const cn = useCodenotch();
    const [message, setMessage] = useState('');

    const submit = async () => {
        const result = await cn.startProcess(submitExpense, { description: 'Train to Bern', amount: '54.00' });
        if (result.isError) {
            setMessage(result.errorMessage);
            return;
        }
        setMessage(`Expense ${result.output.id} submitted`);
    };

    return <main>
        <button onClick={submit}>Submit an expense</button>
        <p>{message}</p>
    </main>;
};

export default index;
```

`useCodenotch` is a hook: call it at the top of a function component. The object it returns
stays the same until the language or the theme changes, so it can go in the dependencies of a
`useEffect`.

The import gives the app a handle on the process with its types: a missing input field is a
compile error, and `result.output` has the type the process returns. The code of the process
stays on the runtime.

`startProcess` starts a run and waits for it to end. It resolves with a result:

| Field | What it holds |
| --- | --- |
| `isError` | `true` when the run failed, was refused or did not end in time. Check it before `output` |
| `errorMessage` | Why, when `isError` is `true` |
| `errorCode` | The code of the error the run threw, such as `expense.invalidAmount` |
| `status` | The HTTP status of the failure, such as `403` for a refused start |
| `details` | The `details` of the `ProcessError` the run threw |
| `state` | The state of the run when the call returned, such as `SUCCESS`, `ERROR` or `EXECUTING` |
| `output` | What the process returned |
| `processInstanceId` | The id of the run, as the portal's Monitoring shows it |

- **A failure is a result, not an exception.** Only a network failure while starting the
  process makes `startProcess` throw.
- **An app starts a process by its id.** It starts a process that declares no `trigger`, or
  lists `call()` among its triggers. Any other process, such as one that only a route starts,
  gives a result with `isError` and `status` `404`. See [Start a process:
  triggers](../processes/triggers.md).
- **The process decides who may start it**, with its `auth`. A visitor it refuses gets a
  result with `isError` and `status` `403`, or `401` when not signed in, and an `errorMessage`
  such as `Failed to start process: 403 Forbidden: The caller is not allowed to start this
  process`. A process without `auth` refuses every visitor: give `auth` to every process an
  app starts.
- **`startProcess` waits 30 seconds by default.** A third argument changes it, in
  milliseconds: `cn.startProcess(submitExpense, input, { timeout: 60000 })`. When the wait
  ends first, the result has `isError`, a running `state` such as `EXECUTING`, and the
  message `Process 'SubmitExpense' still EXECUTING after 30000 ms: it goes on running.` The
  run goes on. Never await from a page a process that waits for a person or a payment: let the
  process the page starts record the request, hand the long work to another process ([Call
  other processes](../processes/calling-processes.md)) and return at once, then read the
  outcome later from a table.
- **`output` is the value the process returned**, as its type says: an object, a list, a text
  or a number. A process that returns nothing ends the wait too, with no `output`.

`cn.startProcessFromId(id, input)` starts a process by an id known only at run time. It is not
typed: import the process whenever you can. An [ephemeral
process](../processes/ephemeral-processes.md) starts the same way: it runs within the start,
and its result comes without a wait.

### When a run fails

When the process throws a [`ProcessError`](../processes/errors.md), the result gives its
parts: `errorCode` its code, `errorMessage` its message, `status` the HTTP status it maps to
and `details` its details. Test the code, not the message, to tell one outcome from another,
as in this version of the `submit` function of the first example:

```tsx
// apps/index.tsx
const submit = async () => {
    const result = await cn.startProcess(submitExpense, { description: 'Train to Bern', amount: '54.00' });
    if (result.isError) {
        setMessage(result.errorCode === 'expense.invalidAmount'
            ? 'Enter an amount greater than zero.'
            : result.errorMessage);
        return;
    }
    setMessage(`Expense ${result.output.id} submitted`);
};
```

A run that fails without a `ProcessError` gives the class of the failure as `errorCode`, such as
`TypeError`, and most often the `status` `500`. A run that is stopped gives no code, and the
message `Process 'SubmitExpense' ended in STOPPED.`

## Read a table

Pass `clientDbContext` to `useCodenotch` to get `cn.tables`, one entry per table of the
project, named after the table's `name`:

```tsx
// apps/components/recent-expenses.tsx
import React, { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IExpense } from '../../tables/expense.table';

export function RecentExpenses({ status }: { status: string }) {
    const cn = useCodenotch(clientDbContext);
    const [expenses, setExpenses] = useState<IExpense[]>([]);

    useEffect(() => {
        cn.tables.Expense
            .filter((expense, $) => expense.Status === $.status, { status })
            .sort((expense) => expense.SubmittedAt, 'DESC')
            .take(20)
            .run()
            .then(setExpenses);
    }, [cn, status]);

    return <ul>
        {expenses.map((expense) => <li key={expense.Id}>{expense.Description}: {expense.Amount}</li>)}
    </ul>;
}
```

The CLI writes `generated/db-client-context.ts` from your exported tables, and `cn watch`
keeps it up to date. Pass `clientDbContext` as you import it: an object built during the
render gives a new `cn` at every render.

- **Nothing is sent before `run()`.** `filter`, `map`, `sort`, `take` and `skip` each return a
  new query; `first()` and `firstOrUndefined()` run it for one row, and resolve to `undefined`
  when no row matches. [Query your data](../data/queries.md) explains every step.
- **A condition is read, never run.** It cannot see the variables of your component: pass them
  in the second argument of `filter` and read them as `$`, as `$.status` above.
- **Values come as in a process, numbers excepted.** Decimals, dates and ids are strings. In an
  app, numbers come back as text too, integers and counts included, even when their type says
  `number`: convert them with `Number(…)` before you compute. An enum column is typed as the
  union of its values, such as `'Submitted' | 'Approved' | 'Rejected'`.
- **The app reads with the rights of its visitor**, under the table's [access
  policy](../data/access-policies.md). A table without one refuses every read from an app.
  A refused read makes `run()` reject with a `CnqlQueryError`, whose message gives the
  reason and the query as you wrote it.
- **An app never writes.** To change data, start a process.

## Read a document store

`cn.doc(store)` reads a [document store](../data/document-stores.md), typed by its
declaration. For a store `Preferences` declared in `documents/preferences.document.ts`:

```ts
// apps/lib/preferences.ts
import { getCodenotch } from '@codenotch/react';
import { Preferences } from '../../documents/preferences.document';

export function loadPreferences(userId: string) {
    return getCodenotch().doc(Preferences).read(userId);
}
```

`read(id)` gives the document with its `Id`, or `null`. `require(id)` throws when there is
none, and `list({ take, skip })` reads a page of at most 100 documents. `cn.docs.preferences`
reaches the same store by its name; it is typed when the declaration's file also exports the
document type, `export type IPreferences = InferDocument<typeof Preferences>`. The store's
access policy decides what the visitor may read; a refused read throws a
`ClientDocumentError`, whose `status` is `403` or `404`.

## Follow the changes of a table

A list on a page grows old as soon as someone else changes a record. `cn.subscribe` tells the
page of each change, so it can read its data again. There is no process to write, but the table
must announce its changes: declare it with `signals: true`, see [React to data
changes](../data/change-signals.md#turn-on-change-signals). This list stays up to date whoever
changes an expense:

```tsx
// apps/components/live-expenses.tsx
import React, { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IExpense } from '../../tables/expense.table';

export function LiveExpenses() {
    const cn = useCodenotch(clientDbContext);
    const [expenses, setExpenses] = useState<IExpense[]>([]);

    useEffect(() => {
        const refresh = () => {
            cn.tables.Expense
                .sort((expense) => expense.SubmittedAt, 'DESC')
                .take(20)
                .run()
                .then(setExpenses);
        };
        const live = cn.subscribe([cn.tables.Expense]);
        live.on('ready', refresh);
        live.on('change', refresh);
        return () => live.leave();
    }, [cn]);

    return <ul>
        {expenses.map((expense) => <li key={expense.Id}>{expense.Description}: {expense.Status}</li>)}
    </ul>;
}
```

- **Follow a table, a document store or one record**: `cn.tables.Expense`,
  `cn.doc(Preferences)`, or `{ of: cn.tables.Expense, id }`. The list takes 1 to 20 of them. A
  query, such as `cn.tables.Expense.filter(…)`, cannot be followed.
- **The access policy decides**, as for a read. A visitor who reads only the rows granted to
  them hears of those rows alone. See [Who may follow the
  changes](../data/change-signals.md#follow-the-changes-from-an-app).
- **A change says which record changed, never what it holds.** The handler receives
  `{ table, id, op, fields }`, with `document` in place of `table` for a document: read the
  record again to see it.
- **Load your data in `ready`.** It comes when the page starts to follow the changes, and again
  after each reconnection. Nothing is kept for a page while it is disconnected.
- **`refused` comes when one of the sources is refused**, with a `status`, a `code` and a
  `message`. Nothing is followed then, and the page does not try again.
- **Call `leave()`** when the component goes away, as the effect above does.

## Exchange live messages

`cn.room` joins a room, where the pages of the app and the processes of the project write to
each other live: who has the page open, what a colleague is writing, how far a task has got.
[Exchange live messages in a room](rooms.md) shows both sides.

## Follow a live stream

A route of the project can answer with a live stream: of your signals, or of the changes of a
table when a rule of your own decides who follows them. [Stream live
updates](../project-api/streaming.md) shows the process behind such a route. `cn.follow` opens
the stream from the page and calls a handler for each event. This list reloads when an expense
is submitted or decided, through the route `/updates`:

```tsx
// apps/components/expense-feed.tsx
import React, { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IExpense } from '../../tables/expense.table';

export function ExpenseFeed() {
    const cn = useCodenotch(clientDbContext);
    const [expenses, setExpenses] = useState<IExpense[]>([]);

    useEffect(() => {
        const refresh = () => {
            cn.tables.Expense
                .sort((expense) => expense.SubmittedAt, 'DESC')
                .take(20)
                .run()
                .then(setExpenses);
        };
        const stream = cn.follow('/updates', { onReady: refresh, onSignal: refresh });
        return () => stream.dispose();
    }, [cn]);

    return <ul>
        {expenses.map((expense) => <li key={expense.Id}>{expense.Description}: {expense.Status}</li>)}
    </ul>;
}
```

- **The route is a route of the project's API**: `'/updates'` for `api.get('/updates')`. A
  full address works too. The browser sends the visitor's session, and the process decides who
  may follow what.
- **Give the handler of the stream you open.** A signal stream calls `onSignal` for each
  signal, a change stream `onChange` for each change. Both call `onReady` first.
- **The stream is a hint, the API is the truth.** Nothing is kept for a page while it is
  disconnected: reload what the page shows in `onReady`, which comes at each connection, and
  on each event.
- **The browser reconnects by itself**, when the network drops and when the runtime closes the
  stream after an hour. `onError(event, closed)` then comes with `closed` `false`. With
  `closed` `true` the browser gave up: the route refused the stream, because the visitor signed
  out, may not follow it, or the route does not exist.
- **Dispose of the stream** when the component goes away, as the effect above does.

The handlers and the events are in the [React API
reference](../../reference/react-api.md#live-streams).

## Receive push notifications

`cn.push` subscribes the browser to the notifications your processes send with
`ctx.webPush.send`, even when the app is closed, and hands the page the clicks on them. Only an
app whose manifest has a `pwa` section receives them. [Send push
notifications](push-notifications.md) shows both sides, and the [React API
reference](../../reference/react-api.md#web-push) lists the members of `cn.push`.

## Know who is signed in

```tsx
// apps/components/greeting.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

export function Greeting() {
    const cn = useCodenotch();
    const user = cn.getLoggedUser();

    if (!user) {
        return <p>Welcome. Sign in to see your expenses.</p>;
    }
    return <p>Welcome, {user.firstName}.{user.roles.includes('Manager') && ' You can approve expenses.'}</p>;
}
```

The user has an `id`, the one `ctx.user.id` gives your processes, and a `firstName`,
`lastName`, `email`, `lang`, their `roles` on this project and their `groups`: `Internal` or
`External`. For a visitor who is not signed in, `getLoggedUser()` gives `undefined` and
`cn.isUserLogged()` gives `false`. A suspended user is still signed in: `isUserLogged()` gives
`true`, and `user.suspended` holds `{ reason }`, so a public page can tell them why everything
else refuses them. It is `null` for anyone else.

Use the user to adapt the page, never to protect anything: hiding a button does not stop a
call. Who may open the app, start a process or read a table is declared on each of them. See
[Control who opens an app](access-and-sign-in.md).

## Read a parameter

A [parameter](../integrations/parameters.md) reaches the apps only when the manifest marks it
`clientVisible`:

```json
{ "name": "supportEmail", "type": "string", "default": "help@example.com", "clientVisible": true }
```

```tsx
// apps/components/support-link.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

export function SupportLink() {
    const cn = useCodenotch();
    const email = cn.params.supportEmail.getValue();

    return email ? <a href={`mailto:${email}`}>Contact support</a> : null;
}
```

`getValue()` gives a string, a number or a boolean, as the parameter's type says, or
`undefined` when it has no value. The CLI types `cn.params` in `generated/client-params.d.ts`.
The runtime writes the values into the page each time it serves it: a value changed in the
portal reaches the app at its next page load. Secrets and connectors never reach an app.

## Switch language and theme

```tsx
// apps/components/settings-bar.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

export function SettingsBar() {
    const cn = useCodenotch();

    return <nav>
        {cn.getLanguages().map((language) =>
            <button key={language} disabled={language === cn.getLanguage()} onClick={() => cn.setLanguage(language)}>
                {language.toUpperCase()}
            </button>)}
        <button onClick={() => cn.setTheme(cn.getTheme() === 'dark' ? 'light' : 'dark')}>
            Switch theme
        </button>
    </nav>;
}
```

Every component that calls `useCodenotch()` renders again when the language or the theme
changes.

- **The languages** are the `languages` of the manifest. The app starts in the first one,
  whatever the user's language. [Translate your project](translations.md) shows how to start in
  the user's language and how to write the texts.
- **The theme** starts from the visitor's system preference, or from the `_theme` parameter of
  the address, such as `?_theme=dark`. `setTheme` puts the class `light` or `dark` on the
  `<html>` element, which your CSS and the `dark:` variants of Tailwind read. The choice is not
  kept between visits: store it yourself if it must last.

## Show a dialog

`cn.showDialog` renders an element in a modal overlay above the page, from anywhere:

```tsx
// apps/components/withdraw-button.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

export function WithdrawButton({ onConfirm }: { onConfirm: () => void }) {
    const cn = useCodenotch();

    const ask = () => {
        const dialog = cn.showDialog(
            <div className="confirm">
                <p>Withdraw this expense?</p>
                <button onClick={() => { dialog.close(); onConfirm(); }}>Withdraw</button>
                <button onClick={() => dialog.close()}>Cancel</button>
            </div>
        );
    };

    return <button onClick={ask}>Withdraw</button>;
}
```

The dialog does not close by itself: keep the handle and call `close()`.

## Edit code in the page

`CodeEditor` is a code editor with the highlighting of VS Code, which follows the app's theme:

```tsx
// apps/components/rules-editor.tsx
import React, { useState } from 'react';
import { CodeEditor } from '@codenotch/react';

export function RulesEditor() {
    const [rules, setRules] = useState('{\n    "maxAmount": 500\n}');

    return <CodeEditor language="json" value={rules} onChange={setRules} style={{ height: 300 }} />;
}
```

It loads its editor from the jsDelivr CDN, so the browser needs internet access. Its props are
listed in the [React API reference](../../reference/react-api.md#codeeditor).

## Call the project's API

`cn.env` holds the environment of the app: where the runtime answers (`clusterUrl`), the
project's uri, the app's name, the current language and theme. To call a [route of the
project](../project-api/routes.md), build its address from it:

```ts
// apps/lib/api.ts
import { getCodenotch } from '@codenotch/react';

export async function listOpenExpenses(): Promise<unknown> {
    const { clusterUrl, uri } = getCodenotch().env;
    const response = await fetch(`${clusterUrl}/${uri}/api/expenses?status=open`);
    if (!response.ok) {
        throw new Error(`The API answered ${response.status}`);
    }
    return response.json();
}
```

The page and the API share the runtime's address, so the request carries the user's session.
The [React API reference](../../reference/react-api.md#the-environment-cnenv) lists every
field of `cn.env`.

## Outside a function component

`useCodenotch` works only in a function component. Elsewhere:

- **In a plain module**, `getCodenotch()` returns the same object, as in [Read a document
  store](#read-a-document-store). It is always current but renders nothing again.
- **In a class component**, `withCodenotch(Component)` passes it as the `cn` prop and renders
  the component again when the language or the theme changes. The component's props extend
  `WithCodenotchProps`.
- **Anywhere else**, `onCodenotchChange(listener)` calls you back when the language or the
  theme changes; call `dispose()` on what it returns to stop.

A class component wrapped with `withCodenotch`:

```tsx
// apps/components/language-badge.tsx
import React from 'react';
import { withCodenotch, type WithCodenotchProps } from '@codenotch/react';

class LanguageBadge extends React.Component<WithCodenotchProps> {
    render() {
        return <span>{this.props.cn.getLanguage()}</span>;
    }
}

export default withCodenotch(LanguageBadge);
```

## Next steps

- [Control who opens an app](access-and-sign-in.md): scopes, roles and the sign-in link.
- [Exchange live messages in a room](rooms.md): let people work on a page together.
- [Translate your project](translations.md): the texts of your apps in every language.
- [React API reference](../../reference/react-api.md): everything `@codenotch/react` exports.
