# Payments and monetization

Codenotch gives your project four building blocks to earn from what it offers: payments,
subscriptions, prepaid credits and usage meters. The runtime takes the money through a payment
provider, keeps the terms and the balances, and counts the usage; your processes decide what
a customer gets and what it costs. This page explains how the four fit together, so that you can
choose the ones your business model needs.

## Who does what

| | The runtime | Your processes |
| --- | --- | --- |
| Payments | Sends the buyer to the provider's payment page, receives the provider's events, keeps a record of the payments it saw, keeps saved payment methods away from your code | Set the price, start the checkout, deliver the order when the payment succeeds |
| Subscriptions | Keeps each subscriber's paid term, moves it to grace and to expiry on time, announces each change | Take the payment, start and extend the term, decide what an active subscription gives access to |
| Credits | Keeps each balance, refuses a spend the balance cannot cover, never counts the same reference twice | Grant credits when a customer pays, spend them when the customer uses the service |
| Meters | Counts the units per user and per month, counts emails, SMS, chat messages and the tokens of language and decision models by itself, applies the caps an administrator sets | Count your own units, read last month's totals, bill them |

The runtime measures and keeps the books. Prices, invoices, taxes and refund rules stay in
your code: they differ from one business and one country to the next.

## The building blocks

**[Payments](payments.md)** take money once. A process opens a checkout for an amount; the
buyer pays on the provider's page, never on a page of yours; the provider's event tells your
process the result. A payment method can be saved for later charges without a redirect.

**[Subscriptions](subscriptions.md)** sell access for a period. A subscription of a plan, such
as `pro`, is active until the end of the period paid. When it ends without a renewal, the
subscription lapses into a grace period, then expires. Your processes react to each change.

**[Credits](credits.md)** sell usage in advance. A customer buys a pack of credits; each use of
the service spends some. When the balance is empty, the next spend is refused, and your process
tells the customer.

**[Usage meters](meters.md)** count usage to bill it afterwards. Your process counts the units
it delivers; at the start of each month, a process reads last month's totals and charges each
customer.

## Choose a model

| You sell… | Use |
| --- | --- |
| An order, a ticket, a one-time fee | A payment |
| Access for a month or a year | A payment and a subscription; renew with a saved payment method |
| Packs of usage, paid in advance | A payment and credits |
| Usage billed afterwards | A meter, a saved payment method, and a monthly process that charges |

The blocks combine: a subscription can include a monthly grant of credits, and a meter can
count what credits pay for. An API token can spend credits too: an administrator gives a scope
of the token a cost in credits, and each call in that scope spends from one account. See [API
tokens](../../platform-api/api-tokens.md).

## Who is the customer

Subscriptions, credits, meters, saved payment methods and the payment record all name the
customer with the same **user**: a text your project chooses and keeps stable, such as
`ctx.user.id` for a signed-in user, or the id of a customer in your own table. Use the same
value everywhere: the portal then finds the payments of one customer by this value, and lists
it beside each subscription.

## What an administrator sees

The portal's **Monetization** page shows what the runtime earns: the month's revenue per
currency, the payments observed, the usage of each meter and its cap, the subscriptions of each
plan and their grace periods. It also sets the ad tag the runtime can add to the project's
apps. See [Monetization](../../portal/monetization.md).

## Next steps

- [Take payments](payments.md): your first checkout.
- [Connectors](../integrations/README.md): the payment connector and its providers.
