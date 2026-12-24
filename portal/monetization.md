# Monetization

The **Monetization** page of the portal shows what your runtime earns from and lets you steer
it: the payments your projects took, the usage they count, the subscriptions they sell, and an
ad tag for your apps. This guide goes through its five tabs: **Overview**, **Ads**,
**Payments**, **Metering** and **Subscriptions**.

## Before you begin

- The **Admin** role on the portal.
- Projects that take payments, count usage or sell subscriptions: see [Payments and
  monetization](../build/monetization/README.md). The portal shows what they record; it does
  not set prices or send invoices.

## Overview

**Overview** shows three cards:

- **Ads**: **Active** or **Off**, the ad network and which apps show the tag, and whether
  `ads.txt` is published.
- **Payments**: **Ready** with the payment providers registered, or **Not set up**.
  **Connectors** opens the page where you register them.
- **Subscriptions**: the runtime tracks the subscriptions your processes grant.

Below, **Revenue this month** sums the payments the runtime observed this month, per currency:
the amount collected, the refunds and the chargebacks. Ad earnings stay in your ad network's own
dashboard.

## Ads

**Ads** puts one ad tag on the pages of your apps. Ad networks account per domain, and your
projects share one, so a runtime has one tag. To show ads:

1. Under **Ad tag**, choose the **Provider**: **Google AdSense**, with your **Publisher ID**
   (`ca-pub-…`), or **Other network (paste the snippet)**, with its **Head snippet**.
2. Tick **Enabled**.
3. Under **Where it appears**, pick the apps. With none picked, the tag goes on every app.
   **Public pages only** leaves out the apps that require signing in.
4. Click **Save**.

Ad networks also read an `ads.txt` file at the root of your domain, and most do not pay without
it. The **ads.txt** section says whether it is published, and gives the line to publish for
AdSense. Publish it with **Configuration → Files**: see [Host a
file](connectors.md#host-a-file).

> [!WARNING]
> The head snippet is injected into your apps as you typed it, with the same rights as the apps
> themselves. Paste only what your ad network gave you.

## Payments

**Payments** lists the **Payment connectors** registered on the runtime: a project that declares
a payment connector cannot be deployed until one exists. **Manage in Connectors** opens the
**Connectors** page. See [Connectors, parameters and hosted files](connectors.md).

**Observed payments** lists each payment that passed through the runtime: checkouts, provider
events and refunds. Each shows **When**, its **Reference** and the provider's reference,
the **User** it is attributed to, its **Project**, its **Provider**, its **Amount** with what was
refunded, and its **Status**: `paid`, `pending`, `failed`, `canceled`, `refunded`,
`partiallyRefunded` or `unknown`, with a `chargeback` badge when the buyer disputed it. Type a
user id in **Filter by user** to see the payments of one customer.

The provider's own dashboard stays the record of what you were paid: the portal shows what your
runtime saw. See [Take payments](../build/monetization/payments.md).

## Metering

Projects count usage per user and per month, in meters: their own, such as `exports`, and the
runtime's, such as `email.sent`, `sms.sent`, `chat.sent`, `llm.tokens.input`,
`llm.tokens.output`, `llm.tools.webSearch` and `decision.tokens.input`. See [Usage
meters](../build/monetization/meters.md).

**Usage** shows the totals of a month: click the previous or the current month. Each line gives
the **Project**, the **Meter**, the **Total** (with the units counted without a user), how many
**Users** it splits across, and its **Cap**: **uncapped**, or the cap, in red once reached.

A cap limits a meter of a project for the month, all users together: once it is reached, the
meter refuses until the month ends. A connector call on a capped meter, such as an email, fails
before anything is sent. To set a cap:

1. Under **Caps**, type the **Project**, the **Meter**, such as `llm.tokens.output`, and the
   number of **Units**.
2. Click **Set cap**.

**Clear**, next to a cap, removes it. Caps protect you from a runaway process: cap the LLM
tokens of a project before you open it to the public.

## Subscriptions

**Plans** shows one card per plan of each project: how many subscriptions are active, how many
are in their grace period, and how many expired.

**Subscriptions** lists each one: the **Subscriber**, the **Plan**, the **Project**, the date it is
**Paid until**, and its **State**: `active`, `grace`, `pending` or `expired`. **ends at term**
marks a subscription that will not renew.

When a subscription is not renewed in time, it enters a grace period before it expires: 7 days
by default. To change it:

1. Under **Grace period**, type the **Project** and the **Plan**, or leave them blank for all.
2. Type the number of **Days**: `0` for no grace.
3. Click **Set grace**.

**Clear** goes back to the default. See [Subscriptions](../build/monetization/subscriptions.md).

## Credits

Credit accounts are not on this page: top up the account of an API token on the token's page,
see [API tokens](api-tokens.md#charge-credits-for-a-token), and see
[Credits](../build/monetization/credits.md) for how a project grants and spends them.

## Next steps

- [Payments and monetization](../build/monetization/README.md): what a project does with
  payments, credits, meters and subscriptions.
- [Connectors, parameters and hosted files](connectors.md): register a payment provider.
- [API tokens](api-tokens.md): sell access to an API with priced scopes.
