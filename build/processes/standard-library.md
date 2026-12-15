# The standard library

`@codenotch/process` comes with the helpers a process needs, since a process cannot install
npm packages: dates and durations, exact decimal numbers for money, encodings, URLs, hashes,
and validators. This page shows what each one does. The package typings describe every
method in your editor.

## Before you begin

- [What a process is](README.md).

## An example

This process splits an amount into monthly installments, to the cent, with `Decimal` for the
amounts, `Instant` for the dates and `is` to check its input:

```ts
// processes/plan-installments.process.ts
import { Decimal, Instant, is, process, ProcessError } from '@codenotch/process';

interface Installment {
    due: string;
    amount: string;
}

export const planInstallments = process({
    id: 'PlanInstallments',
    description: 'Splits an amount into monthly installments',
    auth: { scope: 'internal' },
    run: async (ctx, input: { amount: string; count: number; firstDue: string }): Promise<{ installments: Installment[] }> => {
        if (!is.isoDate(input.firstDue)) {
            throw new ProcessError('installments.invalidDate', { message: 'firstDue must be a date, such as 2026-12-01.' });
        }

        const shares = Decimal.from(input.amount).allocate(Array.from({ length: input.count }, () => 1));
        const firstDue = Instant.from(input.firstDue);
        return {
            installments: shares.map((share, index) => ({
                due: firstDue.plus({ months: index }).toISOString(),
                amount: share.toFixed(2),
            })),
        };
    },
});
```

With `{ "amount": "1000.00", "count": 3, "firstDue": "2026-12-01" }`, the shares are
`333.34`, `333.33` and `333.33`, due on the 1st of December, January and February.

## Dates and durations

An `Instant` is a moment in time, in UTC. `ctx.now()` returns one; `Instant.from` reads an
ISO-8601 text (a date or a date and time without a zone is read as UTC) or a number of
milliseconds.

| Method | What it does |
| --- | --- |
| `plus(duration)`, `minus(duration)` | Moves the instant. Adding months keeps the day when it exists: 31 January plus one month is the last day of February |
| `diff(other)` | The time from `other` to this instant, as a `Duration` |
| `isBefore(other)`, `isAfter(other)`, `equals(other)`, `Instant.compare(a, b)` | Compare two instants, or an instant and an ISO-8601 text |
| `startOf(unit)`, `endOf(unit)` | The first or last millisecond of the `'year'`, `'month'`, `'week'`, `'day'`, `'hour'`, `'minute'` or `'second'`, in UTC. Weeks start on Monday |
| `toISOString()`, `epochMillis()` | The instant as text, or as milliseconds since 1970 |

A `Duration` is a length of time. `Duration.from` reads an ISO-8601 text (`'P3D'`,
`'PT1H30M'`), a number of milliseconds or an object (`{ days: 3, hours: 2 }`). It has
`plus`, `minus`, `negated`, `isZero`, `toMillis`, `toSeconds` and `toISOString`. Months and
years have no fixed length: a duration that holds them can be added to an instant, but
`toMillis()` and `ctx.wait()` refuse it.

## Money and exact numbers

JavaScript numbers are binary fractions: `0.1 + 0.2` is not `0.3`. Never compute amounts with
them: use `Decimal`.

| Method | What it does |
| --- | --- |
| `Decimal.from(value)` | Reads a text (`'19.99'`) or a number |
| `plus`, `minus`, `times` | Exact results |
| `dividedBy(other, { decimalPlaces, rounding })` | Divides, to 20 decimal places by default |
| `round(decimalPlaces, rounding)`, `toFixed(decimalPlaces, rounding)` | Rounds, as a `Decimal` or as text with exactly that many decimals |
| `allocate(ratios)` | Splits the amount by ratios without losing a unit at its precision: write `'1000.00'` to split to the cent |
| `compare`, `equals`, `isZero`, `isNegative`, `abs`, `negated` | Compare and transform |
| `toString()`, `toNumber()` | The value as text, or as a JavaScript number, which may lose precision |

The rounding modes are `'halfEven'` (the default, also called banker's rounding), `'halfUp'`,
`'halfDown'`, `'up'`, `'down'`, `'ceil'` and `'floor'`.

## Text and bytes

`utf8.encode(text)` and `utf8.decode(bytes)` turn text into bytes and back. `base64` and `hex`
have `encode(textOrBytes)`, `decode(text)` to bytes, and `decodeToText(text)`.
`base64.encode(data, { url: true })` writes base64url, without padding.

## URLs

`url.build(base, { path, query, fragment })` builds an address and escapes each part:
`url.build('https://api.example.com/v1', { path: ['customers', id], query: { page: 2 } })`.
`url.parse(address)` returns its `scheme`, `host`, `port`, `path`, `query` and `fragment`.
`url.encodeQuery(params)` and `url.parseQuery(text)` write and read a query string.

## Hashes and signatures

`hash.sha256(data)` and `hash.hmacSha256(key, data)` return a digest, in hex by default or in
base64 with `'base64'` as their last argument. To check a signature a partner sent, compare
with `hash.timingSafeEqual(expected, received)`, never with `===`: it takes the same time
whatever the texts, so it reveals nothing about the expected one.

## Stable JSON for keys

`canonicalJson(value)` writes JSON with the object keys sorted and no spaces: the same object
always gives the same text. Use it for anything derived from an object, such as a
[concurrency key](concurrency.md) or a hash. `JSON.stringify` follows the order in which the
keys were added.

## Lists

`chunk(items, size)` splits a list into lists of `size` items, the last one shorter: handy
with [`ctx.map`](waits-and-signals.md#run-steps-in-parallel-ctxmap) to work in pages.
`uniqueBy(items, key)` removes the items whose key appeared before, and keeps the order.

## Check text: is

Each check takes any value and returns `true` or `false`, never an error: `is.email`,
`is.uuid`, `is.url` (an absolute `http` or `https` address), `is.isoDate` (`2026-01-31`),
`is.isoDateTime`, `is.isoDuration`, `is.ipv4` and `is.ipv6`.

## What else you can use

The sandbox runs modern JavaScript: `Object.groupBy`, `Map.groupBy`, `Array.prototype.toSorted`,
`at`, `flatMap`, the `Set` methods `union`, `intersection` and `difference`, `DisposableStack`,
`AsyncDisposableStack` and `SuppressedError` are all there. `console.log` writes to the
runtime's console, like `ctx.log.info`.

`Intl` is there too, with every IANA time zone, in processes and in test files. Always give it
a locale and a `timeZone`: otherwise the result depends on the machine the runtime runs on.

```ts
const due = new Intl.DateTimeFormat('fr-CH', { timeZone: 'Europe/Zurich', dateStyle: 'long' })
    .format(ctx.now().epochMillis());
```

There is no `TextEncoder`, `URL`, `btoa`, `structuredClone` or `crypto.subtle`: use `utf8`,
`url` and `base64` above.

## Next steps

- [Durable execution](durable-execution.md): why a process uses `ctx.now()` and not
  `new Date()`.
- [Wait, signal and combine](waits-and-signals.md): wait for a duration or until an instant.
- [Process API reference](../../reference/process-api.md): every export of the package.
