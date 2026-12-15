# Subscriptions

A subscription gives a customer access to a plan, such as `pro`, for a period they paid. The
runtime keeps each subscriber's term and moves it on time: when the period ends without a
renewal, the subscription lapses into a grace period, then expires. Your processes take the
payments, start and extend the terms, and decide what an active subscription gives access to.
This page shows how to start a subscription, check it, renew it and react to its changes.

## Before you begin

- [Take payments](payments.md): a subscription starts after a payment, and renews with a saved
  payment method.
- [Start a process: triggers](../processes/triggers.md).

## How a subscription moves

| State | Means | `isActive` |
| --- | --- | --- |
| `active` | Paid until `paidUntil` | `true` |
| `grace` | The period ended without a renewal; the customer keeps access while you try to renew | `true` |
| `expired` | Over for good: the grace ended, or the subscription was canceled | `false` |

The runtime announces four changes, each as an event your processes can start on or wait for:

| Event | When |
| --- | --- |
| `activated` | Your process started a subscription |
| `renewed` | Your process extended a live subscription |
| `lapsed` | The period ended without a renewal: the grace starts. The moment to charge and extend |
| `expired` | The grace ended, the period of a subscription canceled at period end ended, or the subscription was canceled at once |

The grace lasts 7 days by default. An administrator sets it per plan or per project, on the
**Subscriptions** tab of the portal's **Monetization** page, or with
`cn runtime subscriptions grace set <project> <plan> <days>`. With a grace of 0 days, a
subscription that is not renewed expires at the end of its period.

The runtime never charges anyone by itself: renewing is your code.

## Start a subscription

Take the payment, then activate the plan for the customer:

```ts
// processes/subscribe-pro.process.ts
import { api, process } from '@codenotch/process';

export const subscribePro = process({
    id: 'SubscribePro',
    auth: { scope: 'external' },
    trigger: api.post('/subscriptions/pro'),
    run: async (ctx): Promise<void> => {
        const user = ctx.user.id;
        const session = await ctx.payment().checkout({
            reference: `pro-${ctx.instanceId}`,
            amountMinor: 990,
            currency: 'chf',
            productName: 'Pro plan, one month',
            successUrl: `${ctx.project.baseUrl}/app/#/account`,
            cancelUrl: `${ctx.project.baseUrl}/app/#/plans`,
            savePaymentMethod: true,
            user,
        });
        await ctx.respond(200, { redirectUrl: session.redirectUrl });

        const first = await ctx.race({ paid: session.outcome, late: ctx.wait({ hours: 1 }) });
        if (first.key === 'paid' && first.value.type === 'payment.succeeded') {
            await ctx.subscription('pro').activate({ user }, { period: { months: 1 } });
        }
    },
});
```

`ctx.subscription(plan)` is the plan's handle. The plan needs no declaration: its name is
yours, made of letters, digits, `-` and `_`. A subscription always belongs to a `user`, the
customer id your project uses everywhere (see [Who is the
customer](README.md#who-is-the-customer)). `savePaymentMethod: true` keeps the card for the
renewals.

A term is either `{ period }`, such as `{ months: 1 }` or `{ days: 14 }` (months, weeks, days,
hours, minutes, counted in UTC), or `{ until }`, an ISO 8601 date and time.

## Check a subscription

`isActive` is the one question to ask before you give access: it is `true` while the
subscription is active or in grace.

```ts
// processes/export-report.process.ts
import { api, process, ProcessError } from '@codenotch/process';

export const exportReport = process({
    id: 'ExportReport',
    auth: { scope: 'external' },
    trigger: api.post('/reports'),
    run: async (ctx, input: { month: string }): Promise<{ month: string }> => {
        if (!(await ctx.subscription('pro').isActive({ user: ctx.user.id }))) {
            throw new ProcessError('plan.required', { status: 403, message: 'This report needs the Pro plan.' });
        }
        return { month: input.month };
    },
});
```

## Renew on lapse

Start a process on the `lapsed` event of the plan: it charges the saved payment method and
extends the term. A durable process can wait between attempts as long as the grace lasts:

```ts
// processes/renew-pro.process.ts
import { process, subscriptionEvent, type SubscriptionLapsedEvent } from '@codenotch/process';

export const renewPro = process({
    id: 'RenewPro',
    trigger: subscriptionEvent.lapsed('pro'),
    run: async (ctx, input: SubscriptionLapsedEvent): Promise<{ renewed: boolean }> => {
        for (const delay of [null, { days: 1 }, { days: 3 }]) {
            if (delay !== null) {
                await ctx.wait(delay);
            }
            const charge = await ctx.payment().chargeSavedMethod({
                user: input.user,
                amountMinor: 990,
                currency: 'chf',
                reference: `renew-${input.subscriptionId}-${input.paidUntil}`,
            });
            if (charge.outcome === 'succeeded') {
                await ctx.subscription('pro').extend({ user: input.user }, { period: { months: 1 } });
                return { renewed: true };
            }
        }
        return { renewed: false };
    },
});
```

If no attempt succeeds, the grace runs out and the runtime expires the subscription. An
extension counts from the end of the paid period, or from now when that end is past: the
customer never pays twice for the same days, and never gets prorated money back.

The input of a subscription event has `type`, `subscriptionId`, `user`, `plan`, `state` and
`paidUntil`. The `expired` event adds `reason`: `periodEnd`, `graceOver` or `canceled`. The
triggers are `subscriptionEvent.activated(plan)`, `.renewed(plan)`, `.lapsed(plan)` and
`.expired(plan)`, with the inputs `SubscriptionActivatedEvent`, `SubscriptionRenewedEvent`,
`SubscriptionLapsedEvent` and `SubscriptionExpiredEvent`. A run can also wait for one
subscriber's change: `await ctx.subscription('pro').waitLapsed({ user })`, and `waitActivated`,
`waitRenewed`, `waitExpired`.

## The calls of the handle

| Call | Does |
| --- | --- |
| `activate({ user }, term)` | Starts a subscription. Fails with `subscription.alreadyActive` when the user already has a live one of the plan: extend it instead |
| `extend({ user }, term)` | Moves the end of the live subscription; a subscription in grace becomes active again. Fails with `subscription.notFound` when there is none |
| `get({ user })` | The live subscription: `id`, `plan`, `user`, `state`, `paidUntil`, `graceUntil`, `cancelAtPeriodEnd`, `createdAt`; `null` when there is none |
| `isActive({ user })` | `true` while active or in grace |
| `cancel({ user })` | Expires the subscription at once; the rest of the period is lost |
| `cancel({ user }, { atPeriodEnd: true })` | Keeps the paid period and expires the subscription at its end, without grace |

Once expired, a subscription is over: a customer who subscribes again gets a new one, with a
new id.

## Plans for the whole runtime

By default, a plan belongs to your project. `ctx.subscription('suite', { tenant: true })`
addresses a plan of the whole runtime instead, shared by every project installed on it: one
subscription gives access in all of them. Its triggers take the same option:
`subscriptionEvent.lapsed('suite', { tenant: true })`.

## Test your subscription processes

Subscriptions run for real in a process test: a test cannot mock them. Activate the
subscription a test needs as the system with `env.subscriptions`, which takes the arguments of
the step: `await env.subscriptions.activate({ plan: 'pro', user, period: { months: 1 } })`.
`env.subscriptions` also has `extend`, `get`, `isActive` and `cancel`.

`env.subscriptionEvent.lapsed('pro', { user })` delivers a change as the runtime does: the
process with the matching trigger starts, and a run waiting for that subscriber resumes. Only
the event is simulated: no subscription is created or changed. See [Test your
processes](../testing.md).

## Next steps

- [Credits](credits.md): include a grant of credits in a plan.
- [Monetization](../../portal/monetization.md): the subscriptions and grace periods in the
  portal.
