# Render emails and PDFs

A template turns your data into an email or a PDF: an order confirmation, an invoice, a
receipt. You write templates in the `templates/` folder of your project, preview them on your
machine, and render them from a process with `ctx.render`. The runtime stores each PDF, so a
process can attach it to an email, hand it to a model or serve it for download. This page shows
how to write, preview, render, send and serve your documents, and what PDF printing needs.

## Before you begin

- [Connectors](integrations/README.md): to send an email, your project needs an `email`
  connector.
- [Step 6 of the tutorial](../tutorials/send-an-email.md) walks through a complete example,
  with an email written in React with react-email.
- The examples keep the invoice of an order in an `Order` table with the columns `CustomerId`
  and `InvoiceFileId`. See [Declare a table](data/tables.md).

## Write a template

A template is a `.ts` or `.tsx` file of the `templates/` folder whose default export is
`template.email(...)` or `template.pdf(...)`, from `@codenotch/process/template`. You never list
templates in the manifest: the CLI finds them when it compiles the project. A file of the folder
without a default export is a helper the templates can import.

An email template returns the `subject`, the `html` and, optionally, the plain `text`:

```ts
// templates/order-confirmation.email.ts
import { template } from '@codenotch/process/template';

export interface OrderConfirmationData {
    number: string;
    total: string;
}

export default template.email((data: OrderConfirmationData) => ({
    subject: `Order ${data.number} confirmed`,
    html: `<p>Thank you for your order <b>${data.number}</b>.</p><p>Total: ${data.total}</p>`,
    text: `Thank you for your order ${data.number}.\nTotal: ${data.total}`,
}));
```

A PDF template returns the `html` of the document, which the runtime prints with Chromium. Its
optional first argument sets the page: `format` (`A3`, `A4`, `A5`, `Letter` or `Legal`; `A4` by
default), `margins` (such as `'20mm'` or `'0.5in'`; 20 mm by default) and `landscape`:

```ts
// templates/invoice.pdf.ts
import { template } from '@codenotch/process/template';

export interface InvoiceData {
    number: string;
    customer: string;
    lines: { label: string; amount: string }[];
    total: string;
}

const escape = (text: string): string =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default template.pdf({ format: 'A4', margins: '20mm' }, (data: InvoiceData) => ({
    html: `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: Helvetica, Arial, sans-serif; font-size: 12px; }
        tr { break-inside: avoid; }
        @page { @bottom-right { content: "Page " counter(page) " of " counter(pages); } }
    </style>
</head>
<body>
    <h1>Invoice ${escape(data.number)}</h1>
    <p>${escape(data.customer)}</p>
    <table>
        ${data.lines.map(line => `<tr><td>${escape(line.label)}</td><td>${escape(line.amount)}</td></tr>`).join('')}
        <tr><th>Total</th><th>${escape(data.total)}</th></tr>
    </table>
</body>
</html>`,
}));
```

- **A template's name is its path under `templates/`, without the extension**:
  `templates/invoice.pdf.ts` is `invoice.pdf`. The `.email` and `.pdf` endings are a
  convention, not a rule.
- **The render function must be pure**: data in, document out. Never read a table, call a
  service or read the clock in a template; give it everything in its data. That is what lets
  you preview it without a runtime.
- **Build the HTML as you like**: template literals, React with react-email, any npm package.
  The CLI bundles the template with what it imports. Escape every value that comes from a user
  before you insert it in HTML, or use a library that does, such as React.
- **Print CSS works as in Chromium**: `@page` and its margin boxes, the page counters,
  `break-inside: avoid`. Embed your fonts in the template rather than relying on the fonts
  installed where the runtime prints.

## Preview a template

Render a template on your machine, without a runtime:

```bash
cn project preview order-confirmation.email '{"number":"A-1042","total":"CHF 120.00"}' -o preview.html
```

Open `preview.html` in your browser. `--sample` prints the data the template takes, every value
empty, to start a data file from; `@data.json` reads the data from a file. For a PDF template,
the preview is the HTML the runtime prints, not the printed pages.

## Render from a process

Import the template in your process, and render it with `ctx.render.email` or
`ctx.render.pdf`:

```ts
// processes/confirm-order.process.ts
import { process, signal } from '@codenotch/process';
import orderConfirmation from '../templates/order-confirmation.email';
import invoicePdf from '../templates/invoice.pdf';

export const confirmOrder = process({
    id: 'ConfirmOrder',
    trigger: signal('orders.paid'),
    run: async (ctx, input: { orderId: string; number: string; email: string; customer: string; total: string }): Promise<void> => {
        const invoice = await ctx.render.pdf(invoicePdf, {
            number: input.number,
            customer: input.customer,
            lines: [{ label: 'Order ' + input.number, amount: input.total }],
            total: input.total,
        }, { filename: `invoice-${input.number}.pdf`, user: input.email, tags: ['invoice'] });

        await ctx.tables.Order.write(input.orderId, { InvoiceFileId: invoice.fileId });

        const email = await ctx.render.email(orderConfirmation, { number: input.number, total: input.total });
        await email.send({ to: input.email, attachments: [invoice] });
    },
});
```

- **The import types the call**: the compiler checks the data against the type the template
  declares, and refuses an email template in `ctx.render.pdf`.
- **`ctx.render.email`** returns the `subject`, `html` and `text`. Its `send` merges your
  message over them, so a `subject` you pass wins, and sends it through the project's email
  connector. With several email connectors, name one: `email.send(message, { connector:
  'mailer' })`. Emails are sent, never stored.
- **`ctx.render.pdf`** prints the document and stores it on the runtime. You get a
  `StoredFile`, `{ fileId, filename, contentType, sizeBytes }`, never the bytes: pass it in
  `attachments`, and the runtime attaches the stored file. It is a stored file like an upload:
  `ctx.files` reads it, relabels it or deletes it. See [Receive files](project-api/uploads.md#keep-a-file).
- **The options of a PDF** describe the stored file: `filename`, `user` (who the document is
  about, such as the customer of an invoice) and `tags`, free labels such as `invoice`. The
  user and the tags let you find the document later. Always give a `filename`: without one, the
  file is named after the template, followed by `.pdf`. A `filename` may be a relative path,
  such as `2026/invoice-A-1042.pdf`; a `..` segment or a leading `/` fails the call with
  `render.invalid`.
- **A rendering is a step of the run.** When the run replays, it gets the recorded result back:
  the document is not printed a second time.

A failure is a `ProcessError` your code can catch: `render.templateNotFound` when no template
has the name, `render.invalidPayload` when the template returns something that is not an email
or a PDF, `render.invalid` when an option is refused, such as the `filename`,
`render.pdfUnavailable` when the runtime cannot print (see below).

## Serve a stored PDF

A process with an HTTP trigger can answer with a stored PDF instead of JSON, such as a download
link for the invoice the email attached:

```ts
// processes/download-invoice.process.ts
import { api, NotFoundError, process } from '@codenotch/process';

export const downloadInvoice = process({
    id: 'DownloadInvoice',
    auth: { scope: 'external' },
    trigger: api.get('/orders/{id}/invoice'),
    run: async (ctx, input: { id: string }): Promise<void> => {
        const order = await ctx.tables.Order.require(input.id);
        if (order.CustomerId !== ctx.user.id || order.InvoiceFileId === null) {
            throw new NotFoundError('No invoice for this order.');
        }
        await ctx.respond(200, { file: order.InvoiceFileId, download: true });
    },
});
```

The body is `{ file }`: a `ctx.render.pdf` result, or its `fileId`. The runtime streams the
stored bytes with their content type and their file name; they never pass through your
process. `filename` gives the file another name, and `download: true` makes the browser save
the file instead of showing it. Only the files of your own project can be served,
and your process decides who gets them: here, only the customer of the order. The other forms
an answer can take are in [Requests, responses and
errors](project-api/requests-and-responses.md#choose-the-format-of-the-answer).

To send a link without writing a route, `ctx.files.share` makes one that expires, for anyone
who holds it or for one user: see [Share a file](project-api/uploads.md#share-a-file).

## Find the stored PDFs

The portal's **Files** page lists every stored PDF beside the uploaded files: filter by source,
project, template, user, tag or file name, then preview or download it. From the terminal:

```bash
cn project renderings --tag invoice
cn project rendering <id> -o .
```

The first command lists the invoices of the project, newest first; the second downloads one
under its own file name. `<id>` is the `fileId`.

A stored PDF stays on the runtime until a process deletes it with `ctx.files.delete`, or an
administrator deletes it: on the **Files** page, one with **Delete**, or every file the filters
take with **Delete matching**.

## What PDF printing needs

The runtime prints PDFs with Chromium:

- **On your machine**, a development runtime prints with a Chromium-based browser installed in
  its usual place: Google Chrome, Microsoft Edge or, on macOS and Linux, Chromium. Nothing to
  set up.
- **In production**, the runtime prints through a Gotenberg service, at the address of the
  `GOTENBERG_URL` variable. The Docker Compose stack includes one. See [Configuration
  variables](../reference/configuration.md).

Without either, emails keep working, and `ctx.render.pdf` fails with `render.pdfUnavailable`:

```text
No PDF renderer is configured (set GOTENBERG_URL; development can instead use an installed Chrome/Edge)
```

## Next steps

- [Use an LLM](integrations/llm.md): have a model read the PDFs you render.
- [Test your processes](testing.md): a rendering runs for real in a test; read what a run
  rendered with `run.activityCalls('render.template')`.
- [Data explorer and files](../portal/data.md): the Files page of the portal.
