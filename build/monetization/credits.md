# Credits

Credits are prepaid balances: a customer buys a pack, and each use of your service spends from
it. Your processes grant credits when a customer pays and spend them when the customer uses
the service; the runtime keeps the balances, refuses a spend the balance cannot cover, and never
counts the same movement twice. This page shows how to grant, spend and read credits.

## Before you begin

- [Take payments](payments.md): credits are usually granted after a payment.
- [Payments and monetization](README.md): when to choose credits rather than a subscription or
  a meter.

## Balances and accounts

`ctx.credits(name)` is a balance of your project, such as `reports` or `tokens`. The name needs
no declaration: up to 100 letters, digits, `-` and `_`. A credit is whatever unit you sell, one
report, one thousand words: amounts are positive integers, with no currency.

Every call names one **account**:

- `{ user }`: the account of one customer for this balance. The user is the customer id your
  project uses everywhere (see [Who is the customer](README.md#who-is-the-customer)). Granting
  creates the account.
- `{ account }`: a shared pool, such as the credits of a whole team. Its id is a GUID you
  choose, often a constant in your code. Granting with a new id creates the pool.

## Grant credits

Grant a pack when its payment succeeds:

```ts
// processes/grant-report-pack.process.ts
import { connectorEvent, process, type PaymentSucceededEvent } from '@codenotch/process';

export const grantReportPack = process({
    id: 'GrantReportPack',
    trigger: connectorEvent.payment.succeeded(),
    run: async (ctx, input: PaymentSucceededEvent): Promise<void> => {
        const { paymentRef, reference } = input.payload;
        if (paymentRef === null || reference === null || !reference.startsWith('pack-')) {
            return;
        }
        const payment = await ctx.payment().get(paymentRef);
        const order = await ctx.tables.Order.require(reference);
        if (payment.status === 'paid') {
            await ctx.credits('reports').grant({ user: order.CustomerId }, 50, {
                reference,
                kind: 'purchased',
            });
        }
    },
});
```

`kind` is `purchased` for credits the customer paid for, or `promotional` for credits you give
away, such as a welcome bonus. The history keeps the two apart. The answer is
`{ replayed, balance }`.

## Spend credits

Spend before you do the work, and stop when the spend is refused:

```ts
// processes/build-report.process.ts
import { api, process, ProcessError } from '@codenotch/process';

export const buildReport = process({
    id: 'BuildReport',
    auth: { scope: 'external' },
    trigger: api.post('/reports/build'),
    run: async (ctx, input: { month: string }): Promise<{ month: string; remaining: number }> => {
        const spent = await ctx.credits('reports').spend({ user: ctx.user.id }, 1, {
            reference: ctx.instanceId,
            reason: `Report ${input.month}`,
        });
        if (!spent.applied) {
            throw new ProcessError('credits.exhausted', { status: 402, message: 'You have no report credits left.' });
        }
        // ... build the report
        return { month: input.month, remaining: spent.balance };
    },
});
```

The answer is `{ applied, replayed, balance }`. `applied: false` means nothing moved: the
balance is too low, or the account does not exist. It is a result to branch on, not an error.

## The rules

- **A balance never goes below zero.** A spend that the balance cannot cover is refused and
  writes nothing.
- **Every grant and every spend carries a `reference`**: an order id, a run id, up to 200
  characters, unique per account. The same reference with the same values answers the recorded
  result with `replayed: true` and moves nothing, so a step that runs again never charges or
  grants twice. The same reference with other values fails with `credits.referenceConflict`.
- **To take credits back, spend them** with a `reason`. There is no other way to remove
  credits.
- **Credits stay in their project and their account.** There are no transfers between
  accounts, no conversion to money, and promotional credits do not expire.
- A call the runtime cannot read, such as a name with other characters, an amount that is not a
  positive integer, or an account of another project, fails with `credits.invalid`.

## Read a balance and its history

```ts
// processes/my-credits.process.ts
import { api, process } from '@codenotch/process';

export const myCredits = process({
    id: 'MyCredits',
    auth: { scope: 'external' },
    trigger: api.get('/credits'),
    run: async (ctx) => {
        const reports = ctx.credits('reports');
        const balance = await reports.get({ user: ctx.user.id });
        const history = await reports.history({ user: ctx.user.id }, { limit: 20 });
        return { balance, movements: history.items };
    },
});
```

`get` answers the balance, `0` when the account does not exist. `history` answers the
movements, newest first, as `{ items, totalCount }`: 50 per page by default, 200 at most. Each
movement has its `kind` (`grant.purchased`, `grant.promotional` or `spend`), a signed `amount`,
`balanceAfter`, `reference`, `reason` and `createdAt`. For the next page, pass the last item's
`createdAt` as `before`.

## Credits outside your processes

- **API tokens spend credits too.** An administrator can give a scope of an API token a cost in
  credits and link the token to an account: each call in that scope spends from it, and a call
  the account cannot pay answers `402`. See [API tokens](../../platform-api/api-tokens.md).
- **An administrator manages accounts** with `cn runtime credits`: create an account, grant
  credits, read its movements, each with where it came from. A token's page, on the portal's
  **API tokens** page, creates the account the token spends from and grants credits to it.

## Test your credit processes

Credits run for real in a process test: a test cannot mock them. Set an account up as the
system with `env.credits`, which takes the arguments of the step:
`await env.credits.grant({ name: 'reports', target: { user }, amount: 1, kind: 'promotional', reference: 'welcome' })`.
`env.credits` also has `spend`, `get` and `history`. What a run did with credits is in its
journal: `await run.activityCalls('credits.spend')`. See [Test your processes](../testing.md).

## Next steps

- [Usage meters](meters.md): bill usage afterwards instead of in advance.
- [Subscriptions](subscriptions.md): grant credits with each period of a plan.
