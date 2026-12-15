# Limit concurrent runs

By default, every start of a process creates a run, even when another run is doing the same
work. A `concurrency` declaration limits how many runs may hold the same key at once, and says
what happens to a start beyond the limit: skip it, queue it, or replace the run in place.

## Before you begin

- [What a process is](README.md) and [Start a process: triggers](triggers.md).

## Declare a key

A customer who clicks **Export** twice should get one export. This process computes a key
from its input and skips a start while a run holds the same key:

```ts
// processes/export-customer-data.process.ts
import { api, process, url } from '@codenotch/process';

interface ExportRequest {
    customerId: string;
}

export const exportCustomerData = process({
    id: 'ExportCustomerData',
    description: 'Exports the data of a customer, never twice at once',
    auth: { scope: 'internal' },
    trigger: api.post('/customers/{customerId}/export'),
    concurrency: {
        key: (input: ExportRequest) => `export:${input.customerId}`,
        onConflict: 'ignore',
    },
    run: async (ctx, input: ExportRequest): Promise<{ exportId: string }> => {
        const response = await ctx.fetch<{ exportId: string }>(
            url.build('https://exports.example.com/api/customers', { path: [input.customerId, 'exports'] }),
            { method: 'POST', idempotencyKey: true },
        );
        return { exportId: response.json().exportId };
    },
});
```

| Key | What it is |
| --- | --- |
| `key` | A function of the input that returns the key, computed when the run starts. Type its parameter as the process's input |
| `limit` | How many runs may hold the same key at once. Default `1` |
| `onConflict` | What a start beyond the limit does: `'ignore'`, `'queue'` or `'replace'` |

Rules worth knowing:

- **Keys are shared by every process of the project.** Two processes that compute the same
  key share its limit. Start each key with what it protects, such as `export:`. To build a
  key from an object, use [`canonicalJson`](standard-library.md#stable-json-for-keys): plain
  `JSON.stringify` depends on the order of the keys.
- **A run holds its key until it ends**: completed, failed or stopped. A run that loops with
  `ctx.continueAsNew` keeps it from one round to the next.
- **A key function that throws or returns an empty text** lets the run start without a key.
- **Ephemeral processes take no `concurrency`**: the deployment refuses it.

## Skip the start: ignore

With `'ignore'`, no run starts while the key is held. What the starter sees depends on how
it started the process:

| Started by | What happens |
| --- | --- |
| An HTTP route | `409` with `{ "skipped": true, "reason": "an instance already holds the concurrency key" }` |
| Its id, for a process with [`call()`](triggers.md#start-a-process-by-its-id): an app, the portal, `cn project run`, the start endpoint | `409` with `An instance already holds the process's concurrency key` |
| `ctx.call` | The call throws a `ProcessError` with the code `concurrency.skipped` |
| A signal, a timer or an event | No run starts |

## Wait for a turn: queue

With `'queue'`, the start waits until a run with the key ends, then runs. Waiting starts run
in the order they came, and the queue survives restarts. This process posts the entries of
each account to a ledger one at a time, while different accounts run in parallel:

```ts
// processes/post-ledger-entry.process.ts
import { process, signal } from '@codenotch/process';

interface LedgerEntry {
    accountId: string;
    entryId: string;
    amount: string;
}

export const postLedgerEntry = process({
    id: 'PostLedgerEntry',
    description: 'Posts the entries of an account to the ledger, one at a time',
    trigger: signal('ledger.entry.created'),
    concurrency: {
        key: (input: LedgerEntry) => `ledger:${input.accountId}`,
        onConflict: 'queue',
    },
    run: async (ctx, input: LedgerEntry): Promise<void> => {
        await ctx.fetch('https://ledger.example.com/api/entries', {
            method: 'POST',
            body: { account: input.accountId, entry: input.entryId, amount: input.amount },
            idempotencyKey: true,
        });
    },
});
```

A queued start through an HTTP route answers `202` at once, with
`{ "queued": true, "instanceId": "…" }`.

## Keep only the latest: replace

With `'replace'`, the new start stops the run that holds the key, then runs. The stopped run's
[compensation](errors.md#undo-something-that-is-not-a-write) runs, as for any stopped run. This
process waits for
changes to settle and rebuilds a product page once, after the last change:

```ts
// processes/rebuild-catalog-page.process.ts
import { process, signal } from '@codenotch/process';

interface ProductChange {
    productId: string;
}

export const rebuildCatalogPage = process({
    id: 'RebuildCatalogPage',
    description: 'Rebuilds the public page of a product after its last change',
    trigger: signal('catalog.product.changed'),
    concurrency: {
        key: (input: ProductChange) => `catalog-page:${input.productId}`,
        onConflict: 'replace',
    },
    run: async (ctx, input: ProductChange): Promise<void> => {
        await ctx.wait({ seconds: 30 });
        await ctx.fetch(`https://cdn.example.com/api/pages/products/${input.productId}/rebuild`, { method: 'POST' });
    },
});
```

`'replace'` works with a `limit` of `1` only. Any other limit refuses the deployment:
`onConflict 'replace' requires limit 1 — replacing one of several holders is ambiguous`.

## Allow several runs at once: limit

A `limit` above `1` lets that many runs hold the key at the same time, with `'ignore'` or
`'queue'` for the starts beyond it. For example, `key: () => 'reports'`, `limit: 3` and
`onConflict: 'queue'` let three reports render at once, whoever asks.

## Next steps

- [Call other processes](calling-processes.md): what a call gets when its start is skipped.
- [Handle errors and compensate](errors.md): what a replaced run undoes.
- [Requests, responses and errors](../project-api/requests-and-responses.md): the answers of
  an HTTP route.
