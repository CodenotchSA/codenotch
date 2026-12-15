# Send push notifications

A process can send a notification to a user's phone or computer, even when your app is closed:
an expense waits for approval, a long job has ended. Push is built into the runtime, with no
connector and no key to set. This page shows how a user subscribes from your app, how a process
sends, what a click on the notification does, and how a process manages a user's browsers.

## Before you begin

- An installable app: its `pwa` section gives it the service worker that receives and shows the
  notifications. An app without it receives none. See [Make an app
  installable](installable-apps.md).
- Users who sign in: a subscription belongs to a signed-in user. See [Control who opens an
  app](access-and-sign-in.md).

## How it works

1. A signed-in user allows notifications in your app, and the app subscribes their browser for
   that app.
2. A process calls `ctx.webPush.send` with the user's id and the app's name.
3. The runtime sends the notification to every browser the user subscribed for that app. The
   app's service worker shows it, whether the app is open or not.
4. A click on the notification takes the app to the address the process gave, in a window of
   the app already open or in a new one, and hands the click to the page.

Subscriptions are per app: a project can notify the users of its `index` app and those of its
`admin` app separately.

## Subscribe from the app

`cn.push`, of `@codenotch/react`, subscribes the browser for the signed-in user. This button
turns the notifications on:

```tsx
// apps/components/push-button.tsx
import React, { useEffect, useState } from 'react';
import { useCodenotch, type PushState } from '@codenotch/react';

export function PushButton() {
    const cn = useCodenotch();
    const [state, setState] = useState<PushState>();
    const [error, setError] = useState('');

    useEffect(() => {
        cn.push.state().then(setState).catch(() => setState('unsupported'));
    }, [cn]);

    const subscribe = async () => {
        try {
            await cn.push.subscribe();
            setState(await cn.push.state());
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure));
        }
    };

    return <p>
        {state === 'unsubscribed' && <button onClick={subscribe}>Turn on notifications</button>}
        {state === 'subscribed' && 'Notifications are on.'}
        {state === 'denied' && 'Notifications are blocked: allow them in the settings of your browser.'}
        {error}
    </p>;
}
```

`cn.push.state()` says where this browser stands:

| State | What it means |
| --- | --- |
| `unsupported` | The browser cannot receive push, or the app has no service worker: its manifest has no `pwa` section, or it runs under `cn react dev` |
| `denied` | The person blocked the notifications of the site. Only they can allow them again, in the settings of the browser |
| `signedOut` | Nobody is signed in, and a subscription belongs to a person |
| `unsubscribed` | The browser does not receive this user's notifications for this app |
| `subscribed` | It does |

- **Call `subscribe()` from a click**: browsers ask for the permission only then. It throws
  when the browser cannot receive push, or when the person refuses.
- **`unsubscribe()`** stops the notifications of the app in this browser.
- **A browser belongs to the last user who subscribed it.** When another user subscribes it, it
  receives their notifications from then on.
- **Signing out stops the notifications** in that browser: the next user who signs in
  subscribes it again to receive theirs.
- Some browsers, such as Safari on iPhone, accept notifications only from an app installed on
  the home screen.

`cn react dev` has no service worker, so `state()` is `unsupported` there: try push
notifications on the app the runtime serves.

`cn.push` calls these addresses of the project. The three `subscribe` ones need the user's
session: without one, they answer `401`, `A signed-in user is required to manage push
subscriptions`.

| Address | What it does |
| --- | --- |
| `GET /<uri>/notifications/publicKey` | Gives the runtime's public key, which the browser subscribes with |
| `POST /<uri>/notifications/<app>/subscribe` | Takes the browser's subscription, `PushSubscription` as JSON, and gives the browser to the signed-in user for the app |
| `GET /<uri>/notifications/<app>/subscribe` | Answers `{ "subscribed": true }` when this browser is subscribed for the signed-in user |
| `DELETE /<uri>/notifications/<app>/subscribe` | Takes the browser's subscription in its body, and unsubscribes this browser |

## Send from a process

```ts
// processes/notify-manager.process.ts
import { process } from '@codenotch/process';

export const notifyManager = process({
    id: 'NotifyManager',
    description: 'Tells a manager that an expense waits for their decision',
    run: async (ctx, input: { managerId: string; expenseId: string; description: string; amount: string }): Promise<{ sent: number }> => {
        const result = await ctx.webPush.send({
            user: input.managerId,
            app: 'index',
            title: 'An expense needs your approval',
            body: `${input.description}: ${input.amount}`,
            url: `approvals/${input.expenseId}`,
            tag: `expense-${input.expenseId}`,
            ttl: { hours: 12 },
            data: { expenseId: input.expenseId },
        });
        return { sent: result.sent };
    },
});
```

`NotifyManager` declares no trigger and no `auth`: the processes of the project start it with
`ctx.call`, and no person does. See [Call other processes](../processes/calling-processes.md).

| Field | What it is |
| --- | --- |
| `user` | The id of the user to notify: `ctx.user.id` in a run they started, or an id you stored |
| `app` | The `app.name` of the app the user subscribed in |
| `title`, `body` | The text of the notification. Both are required |
| `url` | Optional: where a click takes the app, a path inside it from its root, such as `approvals/42` or `/approvals/42`, with its query and its fragment (`#/approvals/42` for an app that routes in the fragment). Without it, a click brings the app forward where it was, or opens its home page |
| `icon` | Optional: the image shown with the notification, a path inside the app or a full address. Without it, the app's own icon |
| `tag` | Optional: a later notification with the same tag replaces this one on the device, instead of adding another |
| `ttl` | Optional: how long the push service keeps the notification for a device that is offline, as a duration such as `{ hours: 12 }` or `'PT12H'`. 24 hours by default, 28 days at most. A device that comes back later never shows it |
| `data` | Optional: an object handed to the page with the click |

A process can only notify the subscribers of its own project's apps. The result tells you
where the notification went:

- **`sent`** is the number of browsers reached. `0` means the user subscribed no browser for
  that app: it is not an error.
- **`devices`** gives the outcome of each browser, by its id: `success`, `disconnected` when the
  browser dropped its subscription (the runtime forgets it), or `error`.

A send is not retried by default, since a retry could notify twice. Pass a retry policy as the
second argument to retry anyway: `ctx.webPush.send(message, { retry: { attempts: 3 } })`. A
message whose `url` leads out of the app, whose `ttl` is over 28 days or whose `data` is not an
object fails with `webPush.invalid`, and a send the runtime cannot make fails with
`webPush.failed`.

## Open the notification in the app

A click takes a window of the app to the `url` of the notification, so an app that routes on its
path shows the right page by itself. The page also receives the click, with the `data` of the
notification, through `cn.push.onClick`. Register the handler when the app starts: the click
that opened the page reaches it too.

```ts
// apps/components/use-push-clicks.ts
import { useEffect } from 'react';
import { useCodenotch } from '@codenotch/react';

export function usePushClicks(open: (expenseId: string) => void) {
    const cn = useCodenotch();

    useEffect(() => {
        const clicks = cn.push.onClick<{ expenseId: string }>(({ data }) => {
            if (data) {
                open(data.expenseId);
            }
        });
        return () => clicks.dispose();
    }, [cn, open]);
}
```

The handler receives `{ url, data }`: `url` is where the window is after the click, and `data`
what the process gave `ctx.webPush.send`.

## Manage a user's browsers

Each browser a user subscribed for an app is one of their devices for that app. A process lists
them with `ctx.webPush.devices` and removes them with `ctx.webPush.remove`, for example to let a
user stop the notifications on a lost phone:

```ts
// processes/remove-browser.process.ts
import { process } from '@codenotch/process';

export const removeBrowser = process({
    id: 'RemoveBrowser',
    description: 'Stops the notifications of the index app on one browser of the caller, or on all of them',
    auth: { scope: 'internal' },
    run: async (ctx, input: { device?: string }): Promise<{ removed: number }> => {
        return await ctx.webPush.remove({ user: ctx.user.id, app: 'index', device: input.device });
    },
});
```

- **`ctx.webPush.devices({ user, app })`** gives the user's browsers for the app, the oldest
  first: each with its `id`, its `name`, the browser and its system such as `Chrome on Windows`,
  and `since`, when the user subscribed it. Two browsers of the same kind share a name, never
  an id.
- **`ctx.webPush.remove({ user, app, device })`** removes the browser of that id, and every
  browser of the user for the app without `device`. It answers `{ removed }`, the number of
  browsers removed. A removed browser gets no notification until the user subscribes it again.

A browser also stops receiving a user's notifications when the user unsubscribes it, signs out
in it, or another user subscribes it, and within a day when the user or the project is
deleted.

## See it work

The **Install and push** page of the [playground](../../get-started/playground.md) subscribes
your browser and sends you a notification from a process, with its sources next to it.

In your own project, deploy with `cn project refresh`, open the app from the runtime, sign in
and subscribe. Then start the process with your own id, which `cn.getLoggedUser()` gives in the
app, for example with `cn project run`. In a [test](../testing.md), a send reaches no browser,
and its `sent` is `0`: check what the run sent with `run.activityCalls('webPush.send')`.

## Next steps

- [Make an app installable](installable-apps.md): the service worker behind the notifications.
- [Call other processes](../processes/calling-processes.md): send from the process that
  decides, such as an approval.
