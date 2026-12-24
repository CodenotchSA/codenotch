# Receive files

A route can take files from its callers, such as the photo of a receipt or a spreadsheet to
import. The caller uploads them as `multipart/form-data`, the runtime stores them, and your run
receives a reference to each file in its input, never the bytes. This guide shows how to declare
a file, send it, keep it, read it, pass it on and share it, and the limits that apply.

## Before you begin

- [Routes](routes.md): how a request becomes the input of a run.
- [Requests, responses and errors](requests-and-responses.md): what a route sends back.

## Declare a file in the input

A property of the input typed `StoredFile` is a file; `StoredFile[]` is several. This route
attaches the photo of a receipt to an expense:

```ts
// processes/attach-receipt.process.ts
import { api, process, ProcessError, type StoredFile } from '@codenotch/process';

export const attachReceipt = process({
    id: 'AttachReceipt',
    description: 'Keeps the photo of a receipt for an expense',
    auth: { scope: 'internal' },
    trigger: api.post('/expenses/{id}/receipt'),
    run: async (ctx, input: { id: string; receipt: StoredFile }): Promise<StoredFile> => {
        if (!['image/png', 'image/jpeg', 'application/pdf'].includes(input.receipt.contentType)) {
            throw new ProcessError('receipt.unsupportedType', { status: 415, message: 'Send a PNG, a JPEG or a PDF.' });
        }
        return await ctx.files.keep(input.receipt, { user: ctx.user.id, tags: ['receipt', `expense-${input.id}`] });
    },
});
```

- A file is a property at the top level of the input, never inside another object.
- A route that takes files must have a body: declare it with `api.post`, `api.put` or
  `api.delete`. A file on `api.get` fails the deployment, and so does a file in the input of a
  process with an `mcp.tool` trigger: a tool takes no file.
- The route's OpenAPI document describes its body as `multipart/form-data`, each file as a
  binary part.

## Send the files

The caller sends a `multipart/form-data` request. Each file is a part named after its input
key; for a `StoredFile[]`, repeat the name once per file:

```bash
curl -X POST https://<your-runtime>/expenses/api/expenses/42/receipt \
  -H "Authorization: Bearer <token>" \
  -F receipt=@receipt.jpg
```

`<your-runtime>` is the address of the runtime and `<token>` an API token or a session token.
The answer is the stored file:

```json
{ "fileId": "3b5c7f0e-…", "filename": "receipt.jpg", "contentType": "image/jpeg", "sizeBytes": 48211 }
```

- The other parts of the form are text, read like the query string: a property the input
  type declares as a `number` or a `boolean` is converted. See [How the input is
  built](routes.md#how-the-input-is-built).
- The runtime checks the caller before it reads the body. A refused caller uploads nothing.
- A browser sends the same request with a `FormData`. From a Codenotch app, `startProcess`
  takes a `File` or a `Blob` for a file and sends the form for you: see the [React API
  reference](../../reference/react-api.md).
- The platform API starts a process with files too: the input goes, as JSON, in a part named
  `input`, and each file in a part named after its key. See [Follow a process
  run](../../platform-api/following-runs.md).

## What the run receives

`input.receipt` is a `StoredFile`: `{ fileId, filename, contentType, sizeBytes }`.
`filename` is the name the caller gave the file, without its folders, or `null` when it gave
none. `contentType` is the type the caller announced: the runtime does not check it, so check it
yourself before you rely on it, as above.

A file input is filled only by a file of the same request. A `fileId` sent as JSON is refused
with `400`, and no run starts:

```text
/receipt: a file is sent as a part named 'receipt' of a multipart/form-data request, not as JSON
```

No caller reaches a stored file by guessing or reusing its id. Your processes pass files to one
another: a `StoredFile` in the input of a process started with `call()` is accepted.

## Keep a file

An uploaded file is temporary. When the run that received it ends, the runtime deletes it,
unless the run kept it with `ctx.files.keep`. A request that starts no run, refused or failed,
deletes its files at once.

| Call | What it does |
| --- | --- |
| `ctx.files.keep(file, { user?, tags? })` | Keeps an upload after its run, and sets its labels. Returns the `StoredFile` |
| `ctx.files.update(file, { user?, tags? })` | Sets the labels of a file. `user: null` clears the user; `tags` replaces the tags. A label you leave out stays as it is |
| `ctx.files.read(file)` | The bytes of the file, as a `Uint8Array`, up to 8 MB |
| `ctx.files.delete(file)` | Deletes the file |
| `ctx.files.share(file, { validity, user? })` | A link to the file, for anyone holding it or for one user, until it expires. See [Share a file](#share-a-file) |

Each call takes a `StoredFile` or its `fileId`, and only a file of your own project. The `user`
is who the file is about, such as the employee of a receipt, and the `tags` are free labels,
such as `receipt`; a tag must not contain `|`. The portal's **Files** page filters by both.

A PDF that `ctx.render.pdf` produced is a stored file too, kept from the start: the same calls
apply to it. See [Render emails and PDFs](../renderings.md).

## Read the bytes

Most processes never read a file: they pass it on, and the runtime reads the bytes there. When
your code must look inside one, `ctx.files.read` returns its bytes:

```ts
// processes/import-expenses.process.ts
import { api, process, utf8, type StoredFile } from '@codenotch/process';

export const importExpenses = process({
    id: 'ImportExpenses',
    description: 'Counts the lines of an uploaded CSV file',
    kind: 'ephemeral',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.post('/expenses/import'),
    run: async (ctx, input: { sheet: StoredFile }): Promise<{ lines: number }> => {
        const text = utf8.decode(await ctx.files.read(input.sheet));
        return { lines: text.split('\n').filter((line) => line.trim() !== '').length - 1 };
    },
});
```

The bytes are not recorded with the run. When a durable run replays, it reads the file again
and checks that it is the same file.

> [!WARNING]
> Never delete a file that another run still running has read. When that run replays, it fails
> with `files.gone`, naming the file. A run that deletes a file itself still replays: the file
> is out of use at once, and its bytes stay until that run ends.

## Pass a file on

A `StoredFile`, or its `fileId`, goes wherever the runtime takes a file:

- **The answer**: `ctx.respond(200, { file: input.receipt })` streams the file to the caller.
  An image or a PDF is shown in the browser; any other upload is sent as an attachment to save.
  See [Choose the format of the answer](requests-and-responses.md#choose-the-format-of-the-answer).
- **An email**: `attachments: [input.receipt]`. See [Send an
  email](../integrations/README.md#send-an-email).
- **A model**: `files: [input.receipt]`. See [Use an LLM](../integrations/llm.md).

## Share a file

A link lets someone open a file without a route of yours: a customer downloads an invoice, an
accountant opens a receipt. `ctx.files.share` makes one:

```ts
// processes/share-receipt.process.ts
import { api, process, type StoredFile } from '@codenotch/process';

export const shareReceipt = process({
    id: 'ShareReceipt',
    description: 'Keeps the photo of a receipt and returns a link to it for the accountant',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: api.post('/receipts/share'),
    run: async (ctx, input: { receipt: StoredFile; accountant: string }): Promise<{ link: string }> => {
        const receipt = await ctx.files.keep(input.receipt);
        const link = await ctx.files.share(receipt, { validity: { days: 7 }, user: input.accountant });
        return { link };
    },
});
```

- `validity` is how long the link works, at most 365 days: `{ days: 7 }`, `'P7D'`, or a number
  of milliseconds.
- With `user`, a user id as `ctx.user.id` gives it, only that user opens the file, signed in.
  Another user gets `403`; a browser that is not signed in goes to the sign-in page first.
  Without `user`, anyone who holds the link opens the file.
- The link is an address of the runtime: `https://<your-runtime>/file-links/<fileId>?exp=…&sig=…`.
  The file is shown as `ctx.respond` shows it: an image or a PDF in the browser, any other upload
  as an attachment. Add `&download=true` to the link to always download it.
- Only a kept file has a link. An upload that no run kept fails with `files.notKept`: keep it
  first.

> [!WARNING]
> A link cannot be revoked. It works until it expires, unless the file is deleted: then no link
> to it works any more. Anyone a link without a `user` is forwarded to opens the file. Give a
> link the shortest validity that serves its purpose, and a `user` when you know who opens it.

An Admin shares a file from the portal too: see [Data explorer and files](../../portal/data.md).

## Limits and errors

| What | Limit |
| --- | --- |
| The files of one request, together | 25 MB. The `UPLOAD_MAX_MB` variable of the runtime sets it. See [Configuration variables](../../reference/configuration.md) |
| The text parts of one request, together | 1 MB |
| A file `ctx.files.read` returns | 8 MB |

Files over the limit are refused with `413`, and no run starts:

```text
The files of a request may weigh 25 MB together: send smaller files, or raise UPLOAD_MAX_MB on the host
```

The `ctx.files` calls fail with a `ProcessError` your code can catch:

| Code | When |
| --- | --- |
| `files.notFound` | No file has this id in your project, or it was deleted |
| `files.tooLarge` | `ctx.files.read` on a file above 8 MB |
| `files.invalid` | The call names no file; or `ctx.files.share` has no validity, a validity over 365 days, or a `user` that is no user id |
| `files.notKept` | `ctx.files.share` on an upload that no run kept |
| `files.gone` | A durable run replays a read of a file deleted meanwhile. The run fails |

## Test a route that takes files

In a test, a `File` or a `Blob` in the input of `env.start` is uploaded the way a caller
uploads it:

```ts
// tests/attach-receipt.test.ts
const run = await env.start('AttachReceipt', {
    input: { id: '42', receipt: new File(['%PDF-1.7'], 'receipt.pdf', { type: 'application/pdf' }) },
});
```

See [Test your processes](../testing.md).

## Next steps

- [Requests, responses and errors](requests-and-responses.md): answer with a stored file.
- [Render emails and PDFs](../renderings.md): the documents your processes produce.
- [Data explorer and files](../../portal/data.md): the **Files** page of the portal.
