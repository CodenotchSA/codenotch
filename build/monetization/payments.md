# Take payments

A process takes a payment through a `payment` connector: it opens a checkout, the buyer pays on
the payment provider's page, and the provider's events tell your project how it ended. This
page shows how to declare the connector, try it on your machine with the Mock payment provider,
open a checkout, react to payment events, refund a payment and charge a saved payment method.

## Before you begin

- [Connectors](../integrations/README.md): how a project declares a connector and an
  administrator binds it.
- A table for your orders. The examples use an `Order` table with the columns `CustomerId`,
  `AmountMinor` and `Status`. See [Declare a table](../data/tables.md).

## Step 1: Declare the payment connector

In `manifest.json`:

```json
    "parameters": [
        { "name": "payments", "type": "connector", "kind": "payment", "requires": ["webhookEvents"], "description": "Takes the payments of the shop." }
    ],
```

## Step 2: Bind a provider

| Provider | Id | Settings | Saves payment methods |
| --- | --- | --- | --- |
| Stripe | `stripe` | **Secret key**, **Webhook signing secret** | Yes |
| PayPal | `paypal` | **Environment (live or sandbox)**, **Client ID**, **Client secret**, **Webhook ID (for event verification)** | No |
| Mock payment | `mock` | None. Development runtimes only | Yes |

On your machine, start with Mock payment: it takes no account and no card. Register it and bind
your parameter to it:

```bash
cn runtime params set mockpay --type connector --connector '{"kind":"payment","provider":"mock","settings":{}}'
cn project params set payments --ref mockpay
```

With a real provider, the administrator also gives the provider the address the runtime
receives its events at, as [Receive events from a
provider](../integrations/README.md#receive-events-from-a-provider) explains. Without it, your
processes never hear about a payment.

## Step 3: Open a checkout

```ts
// processes/pay-order.process.ts
import { api, process } from '@codenotch/process';

export const payOrder = process({
    id: 'PayOrder',
    auth: { scope: 'external' },
    trigger: api.post('/orders/{id}/pay'),
    run: async (ctx, input: { id: string }): Promise<void> => {
        const order = await ctx.tables.Order.require(input.id);

        const session = await ctx.payment().checkout({
            reference: input.id,
            amountMinor: order.AmountMinor,
            currency: 'chf',
            productName: `Order ${input.id}`,
            successUrl: `${ctx.project.baseUrl}/shop/#/orders/${input.id}`,
            cancelUrl: `${ctx.project.baseUrl}/shop/#/cart`,
            user: order.CustomerId,
        });
        await ctx.respond(200, { redirectUrl: session.redirectUrl });

        const first = await ctx.race({ outcome: session.outcome, late: ctx.wait({ hours: 24 }) });
        if (first.key === 'outcome') {
            const paid = first.value.type === 'payment.succeeded';
            await ctx.tables.Order.write(input.id, { Status: paid ? 'Paid' : 'PaymentFailed' });
        } else {
            const payment = await ctx.payment().get(session.paymentRef);
            await ctx.tables.Order.write(input.id, { Status: payment.status === 'paid' ? 'Paid' : 'Abandoned' });
        }
    },
});
```

- `amountMinor` is an integer in the smallest unit of the currency: `4990` is CHF 49.90.
  `currency` is the ISO 4217 code, such as `chf` or `eur`.
- `reference` is your own reference, such as the order id. The provider's events carry it back.
- `successUrl` and `cancelUrl` are where the provider sends the buyer back. Build them from
  `ctx.project.baseUrl`, never from a host name you write down.
- `user` names the customer the payment belongs to. It is optional; see [Who is the
  customer](README.md#who-is-the-customer).
- `customerEmail` fills in the provider's page, and `metadata` passes your own keys to the
  provider.

`ctx.respond` answers the caller at once with the address of the provider's page, while the
run goes on: your app sends the buyer there. The session's `outcome` settles with the first
`payment.succeeded` or `payment.failed` event of this checkout; a failed payment is a result,
not an error. A buyer who closes the page sends no event, so the outcome never settles alone:
always race it with a timer, and ask the provider with `ctx.payment().get(paymentRef)` when the
timer wins. The answer of `get` is the authority on a payment: its `status` is `pending`,
`paid`, `canceled`, `refunded`, `partiallyRefunded` or `unknown`.

## Try it with Mock payment

Call your route from your app. The buyer lands on a page of your local runtime that shows the
product, the amount and three buttons:

- **Pay**, followed by the amount, marks the payment paid and sends the events
  `checkout.completed` and `payment.succeeded`, then returns to `successUrl`.
- **Simulate failure** sends `payment.failed` and stays on the page, so you can try again.
- **Cancel** marks the payment canceled and returns to `cancelUrl`, without an event, like a
  buyer who leaves a real payment page.

Mock payment keeps its payments in memory: a restart of the runtime forgets the pending
checkouts. A production runtime does not offer it.

## Step 4: React to payment events

A process can start on a payment event, whichever run opened the checkout. This one catches
every successful payment, including one that arrives after the run above stopped waiting:

```ts
// processes/on-payment-succeeded.process.ts
import { connectorEvent, process, type PaymentSucceededEvent } from '@codenotch/process';

export const onPaymentSucceeded = process({
    id: 'OnPaymentSucceeded',
    trigger: connectorEvent.payment.succeeded(),
    run: async (ctx, input: PaymentSucceededEvent): Promise<void> => {
        const { paymentRef, reference } = input.payload;
        if (paymentRef === null || reference === null) {
            return;
        }
        const payment = await ctx.payment().get(paymentRef);
        if (payment.status === 'paid') {
            await ctx.tables.Order.write(reference, { Status: 'Paid' });
        }
    },
});
```

An event announces; the provider stays the authority. Read the payment with `get` before you
deliver anything. The events are the same whatever the provider:

| Trigger | Event `type` | Input type |
| --- | --- | --- |
| `connectorEvent.payment.checkoutCompleted()` | `checkout.completed` | `CheckoutCompletedEvent` |
| `connectorEvent.payment.succeeded()` | `payment.succeeded` | `PaymentSucceededEvent` |
| `connectorEvent.payment.failed()` | `payment.failed` | `PaymentFailedEvent` |
| `connectorEvent.payment.refundSucceeded()` | `refund.succeeded` | `RefundSucceededEvent` |
| `connectorEvent.payment.refundFailed()` | `refund.failed` | `RefundFailedEvent` |
| `connectorEvent.payment.chargebackOpened()` | `chargeback.opened` | `ChargebackOpenedEvent` |
| `connectorEvent.payment.chargebackClosed()` | `chargeback.closed` | `ChargebackClosedEvent` |
| `connectorEvent.payment.other()` | `other` | `OtherPaymentEvent` |

The payload has `paymentRef`, `reference` (each `null` when the provider names none),
`provider`, `providerType` (the provider's own event type) and `raw` (the event as the provider
sent it). A provider that sends the same event again starts nothing: the runtime recognises it.
A process with several triggers, such as `trigger: [connectorEvent.payment.refundSucceeded(),
connectorEvent.payment.refundFailed()]`, takes the union of their inputs and tells them apart by
`input.type`. With several payment connectors, name the parameter:
`connectorEvent.payment.succeeded('payments')`.

## Refund a payment

```ts
// processes/refund-order.process.ts
import { process, ProcessError } from '@codenotch/process';

export const refundOrder = process({
    id: 'RefundOrder',
    auth: { scope: 'internal', roles: ['Support'] },
    run: async (ctx, input: { paymentRef: string; amountMinor?: number }): Promise<{ outcome: string }> => {
        const result = await ctx.payment().refund(input.paymentRef, { amountMinor: input.amountMinor });
        if (result.outcome === 'refused') {
            throw new ProcessError('refund.refused', { message: result.error ?? 'The provider refused the refund.' });
        }
        return { outcome: result.outcome };
    },
});
```

Without `amountMinor`, the whole payment is refunded; a partial refund needs the
`partialRefunds` capability. `result.outcome` is `succeeded`, `accepted` or `refused`, with
`error` saying why. `accepted` is a normal answer: refunds take time, and the
`refund.succeeded` or `refund.failed` event tells the end. Those events also arrive for a
refund made in the provider's own dashboard.

## Charge a saved payment method

To charge a customer again without sending them to a payment page, such as for a renewal or a
one-click reorder, save their payment method during a checkout: add `savePaymentMethod: true`
and the customer's `user` to the checkout request. Once the payment succeeds, the runtime keeps
the provider's tokens for that user and project; your code never sees them. Charge later with
the same `user`:

```ts
// processes/reorder.process.ts
import { process, ProcessError } from '@codenotch/process';

export const reorder = process({
    id: 'Reorder',
    auth: { scope: 'external' },
    run: async (ctx, input: { orderId: string; amountMinor: number }): Promise<{ outcome: string }> => {
        try {
            const charge = await ctx.payment().chargeSavedMethod({
                user: ctx.user.id,
                amountMinor: input.amountMinor,
                currency: 'chf',
                reference: input.orderId,
            });
            return { outcome: charge.outcome };
        } catch (error) {
            if (error instanceof ProcessError && error.code === 'payment.noSavedMethod') {
                return { outcome: 'noSavedMethod' };
            }
            throw error;
        }
    },
});
```

`charge.outcome` is `succeeded`, `pending`, `failed` or `authenticationRequired`, which means
the bank asks the customer to confirm the payment: send them through a checkout instead. A user has one
saved method per project; a new checkout that saves one replaces it once it succeeds.

| Call | Does |
| --- | --- |
| `getSavedMethod({ user })` | `{ provider, createdAt }`, or `null` when nothing is saved |
| `deleteSavedMethod({ user })` | Forgets the saved method; `false` when there was none |
| `capabilities()` | The capabilities of the bound provider, such as `savedPaymentMethods` |

`chargeSavedMethod` fails with `payment.noSavedMethod` when the user has no saved method, and
with `payment.savedMethodMismatch` when the method was saved through another connector entry.
A call that needs a capability the provider lacks fails with `payment.capabilityMissing`.

## Test your payment processes

In a process test, the payment connector is bound to the Mock payment provider. Mock the
methods whose answers you want to decide on `env.payment()`, and deliver events with
`env.connectorEvent.payment`:

```ts
// tests/payments.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('a paid checkout marks the order paid', async ({ env }) => {
    env.payment().mock({
        get: () => ({ status: 'paid', amountMinor: 4500, currency: 'chf', refundedMinor: 0 }),
    });
    await env.table('Order').seed([{ Id: '6f1d1c8e-7d5b-4b8e-9f43-2a1d0c9b7e11', CustomerId: 'c-1', AmountMinor: 4500, Status: 'Open' }]);

    await env.connectorEvent.payment.succeeded({ paymentRef: 'pay_1', reference: '6f1d1c8e-7d5b-4b8e-9f43-2a1d0c9b7e11' });

    expect(await env.table('Order').rows()).toContainMatch({ Status: 'Paid' });
});
```

The event also settles the `outcome` of a run waiting on the checkout with that `reference`.
See [Test your processes](../testing.md).

## Next steps

- [Subscriptions](subscriptions.md): sell access for a period, and renew it with a saved
  payment method.
- [Credits](credits.md): sell usage in advance.
- [Monetization](../../portal/monetization.md): the payments an administrator sees in the
  portal.
