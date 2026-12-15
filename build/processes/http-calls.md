# Call an HTTP API

`ctx.fetch` calls an HTTP API from a process. The runtime sends the request, records the
response in the run's journal, and tries again when the network fails. This page shows how to
send a request, read the response, handle failures, and keep a request from taking effect
twice.

## Before you begin

- [What a process is](README.md) and [Durable execution](durable-execution.md).
- The key of the API you call, declared as a secret [parameter](../integrations/parameters.md)
  of your project.

## Send a request

This process converts an amount with the rates of an exchange-rate API, whose key is the
project's parameter `ratesApiKey`:

```ts
// processes/convert-amount.process.ts
import { Decimal, process, ProcessError, url } from '@codenotch/process';

interface LatestRates {
    base: string;
    rates: Record<string, string>;
}

export const convertAmount = process({
    id: 'ConvertAmount',
    description: 'Converts an amount with the exchange rates of the day',
    auth: { scope: 'internal' },
    run: async (ctx, input: { amount: string; from: string; to: string }): Promise<{ amount: string }> => {
        const response = await ctx.fetch<LatestRates>(
            url.build('https://api.rates.example.com/v1/latest', { query: { base: input.from } }),
            {
                headers: { Authorization: `Bearer ${ctx.params.ratesApiKey}` },
                timeout: 'PT10S',
            },
        );
        if (!response.ok) {
            throw new ProcessError('rates.unavailable', { status: 502, message: `The rates service answered ${response.status}.` });
        }

        const rate = response.json().rates[input.to];
        if (rate === undefined) {
            throw new ProcessError('rates.unknownCurrency', { message: `No rate for ${input.to}.` });
        }
        return { amount: Decimal.from(input.amount).times(rate).toFixed(2) };
    },
});
```

The options of `ctx.fetch(url, options)`:

| Option | What it does |
| --- | --- |
| `method` | `'GET'` (the default), `'POST'`, `'PUT'`, `'PATCH'`, `'DELETE'`, `'HEAD'` or `'OPTIONS'` |
| `headers` | The request headers |
| `body` | A text, sent as it is, or an object, sent as JSON with `Content-Type: application/json` unless you set one. Sent with any method |
| `idempotencyKey` | `true` adds an `Idempotency-Key` header that stays the same if the request is sent again |
| `timeout` | How long one attempt may take, such as `'PT10S'` |
| `retry` | How to try again after a network failure: `{ attempts, interval }` or `{ attempts, backoff }` |

The response has `status`, `ok` (`true` for a 2xx status), `headers` (lowercase names),
`body` (the body as text) and `json()`, which parses the body and throws when it is not JSON.

[`url.build`](standard-library.md#urls) builds the address with its query, escaped.

## Check the status yourself

**A response with an error status is not an error.** `ctx.fetch` returns a `404` or a `500`
like any other response: check `ok` or `status`, and decide what your process does. Throwing
a [`ProcessError`](errors.md), as above, ends the run with a code its caller can read.

## Retries and timeouts

When a request cannot reach the server, or an attempt takes longer than `timeout`, the
runtime tries again: three attempts in all by default, one second apart and then twice as long
each time. `retry` changes that:

- `{ attempts: 5, interval: 'PT2S' }`: five attempts, two seconds apart;
- `{ attempts: 5, backoff: 'PT2S' }`: five attempts, two seconds apart and then twice as long
  each time.

The runtime makes at most 10 attempts, and waits at most one minute between two. It never
retries a response with an error status: that is a response, not a failure.

## Avoid sending a request twice

The response is recorded in the journal: when the run replays, `ctx.fetch` returns the
recorded response and sends nothing. But a request in flight when the runtime stops is sent
again when the run resumes, and a retry sends it again too. For a request that creates
something, set `idempotencyKey: true`, and the API recognises the second request if it
supports the `Idempotency-Key` header:

```ts
// processes/create-shipment.process.ts
import { process, ProcessError } from '@codenotch/process';

export const createShipment = process({
    id: 'CreateShipment',
    description: 'Books the shipment of an order with the carrier',
    run: async (ctx, input: { orderId: string; address: string }): Promise<{ trackingNumber: string }> => {
        const response = await ctx.fetch<{ trackingNumber: string }>('https://api.carrier.example.com/v2/shipments', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ctx.params.shippingApiKey}` },
            body: { reference: input.orderId, address: input.address },
            idempotencyKey: true,
            retry: { attempts: 5, backoff: 'PT2S' },
            timeout: 'PT30S',
        });
        if (response.status === 422) {
            throw new ProcessError('shipment.invalidAddress', { message: 'The carrier cannot deliver to this address.' });
        }
        if (!response.ok) {
            throw new ProcessError('shipment.failed', { status: 502, message: `The carrier answered ${response.status}.` });
        }
        return { trackingNumber: response.json().trackingNumber };
    },
});
```

## What ctx.fetch refuses

`ctx.fetch` throws a `ProcessError` when it cannot return a response. Its `code` says why:

| Code | When |
| --- | --- |
| `fetch.blockedUrl` | On a production runtime, the address, or an address it redirects to, is not a public address: `localhost`, a private network such as `10.0.0.0/8` or `192.168.0.0/16`, a link-local address. A development runtime reaches any address |
| `fetch.tooManyRedirects` | The server redirected more than 10 times |
| `fetch.responseTooLarge` | The body is larger than 8,000,000 bytes |
| `fetch.invalid` | The address or the method is missing or not supported |

A network failure that lasts through every attempt throws too.

To reach an API of a private network from a production runtime, use an [`http`
connector](../integrations/http-apis.md) instead: `ctx.http(binding).fetch(path, options)` takes
the same options, and the operator sets its address and its credential.

## Redirects and binary content

`ctx.fetch` follows redirects. When a redirect leads to another origin (scheme, host or
port), it stops sending the `Authorization` and `Cookie` headers you set.

The body of the response is read as text. To download binary content, such as an image or a
zip file, call the API from an [activity](activities.md).

## Next steps

- [Connectors](../integrations/README.md): email, payments, storage and LLMs without
  writing HTTP calls.
- [Run Node.js code in activities](activities.md): use an API's npm client.
- [Test your processes](../testing.md): answer `ctx.fetch` calls with `env.onFetch` in tests.
