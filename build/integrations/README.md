# Connectors

A connector connects your project to an external service: an email server, an SMS gateway, a
team chat, a file store, a payment provider, an LLM, an HTTP API, a Git repository, or to a
program installed on the runtime's machine. Your
project declares which kinds of service it needs, and the administrator of each runtime chooses
the services and holds their credentials. This page explains how connectors work, lists the
kinds and their providers, and shows how a process sends emails, SMS and chat messages and
exchanges files.

## Before you begin

- [Parameters](parameters.md): a connector is a parameter of type `connector`.
- [What a process is](../processes/README.md).

## How connectors work

1. **The project declares a connector parameter**, with the kind of service it needs:
   `{ "name": "mailer", "type": "connector", "kind": "email" }`.
2. **An administrator registers a connector entry on the runtime**: a provider, such as SMTP
   or SendGrid, with its settings and its credentials. The runtime keeps the credentials;
   neither your code nor the portal shows them again.
3. **The administrator binds the project's parameter to the entry.** Several projects can bind
   to the same entry.
4. **Your process calls the connector by the name of its own parameter**, such as
   `ctx.email()`, never by a provider or a credential.

Change the provider of the entry, rotate its password or bind the parameter to another entry:
your code does not change, and the next call uses the new connection.

## Kinds and providers

| Kind | What it does | Providers | In a process |
| --- | --- | --- | --- |
| `email` | Sends emails | SMTP (`smtp`), SendGrid (`sendgrid`) | `ctx.email()` |
| `sms` | Sends text messages | Twilio (`twilio`) | `ctx.sms()` |
| `chat` | Posts to a team chat, and hears its messages | Slack (`slack`), Microsoft Teams (`teams`), Telegram (`telegram`) | `ctx.chat()` |
| `objectStorage` | Reads and writes files in a bucket that exists outside Codenotch | S3 and S3-compatible servers such as MinIO (`s3`), Azure Blob Storage (`azureBlob`), Local folder (`localFolder`, development runtimes only) | `ctx.objectStorage()` |
| `fileTransfer` | Exchanges files with an SFTP server | SFTP (`sftp`) | `ctx.fileTransfer()` |
| `payment` | Takes payments | Stripe (`stripe`), PayPal (`paypal`), Mock payment (`mock`, development runtimes only) | `ctx.payment()`, see [Take payments](../monetization/payments.md) |
| `llm` | Asks a language model | Anthropic (`anthropic`), OpenAI (`openai`), Google Gemini (`gemini`), any OpenAI-compatible server (`openaiCompatible`) | `ctx.llm()`, see [Use an LLM](llm.md) |
| `decision` | Answers typed questions with probabilities | TypeSafe (`typesafe`) | `ctx.decision()`, see [Ask a decision model](decision-models.md) |
| `signingKey` | Signs tokens and data with a private key | Private key in PEM form (`pem`), Mock signing key (`mock`, development runtimes only) | `ctx.signingKey()`, see [Sign with a private key](signing-keys.md) |
| `http` | Calls an HTTP API whose address and credential the administrator keeps | HTTP API (`generic`) | `ctx.http()`, see [Call an HTTP API through a connector](http-apis.md) |
| `git` | Reads and commits the files of a Git repository | Git repository (`generic`), Mock Git repository (`mock`, development runtimes only) | `ctx.git()`, see [Read and write files in a Git repository](git-repositories.md) |
| `command` | Runs a program installed on the runtime's machine | Program on this host (`local`) | `ctx.command()`, see [Run a program of the runtime's machine through a connector](commands.md) |
| `database` | Reads an external database | PostgreSQL (`postgresql`), SQL Server (`sqlserver`), SQLite (`sqlite`) | `ctx.query()`, see [Query an external database](external-databases.md) |

`cn runtime params providers` lists the providers of a runtime with the settings each one
takes.

## Declare a connector parameter

```json
    "parameters": [
        { "name": "mailer", "type": "connector", "kind": "email", "requires": ["attachments"], "description": "Sends the invoices." },
        { "name": "alerts", "type": "connector", "kind": "chat", "description": "The operations channel." }
    ],
```

`kind` is required. `requires` lists the capabilities the bound provider must offer: the
runtime refuses to bind the parameter to an entry that lacks one, and refuses to deploy the
project while the parameter is bound to such an entry. The capabilities, and the providers that
offer them:

| Kind | Capability | Means | Offered by |
| --- | --- | --- | --- |
| `email` | `attachments` | Sends attachments | SMTP, SendGrid |
| `sms` | `senderId` | Sends under an alphanumeric sender name | Twilio |
| `chat` | `channelOverride` | Posts to another channel than the entry's | Slack, Telegram |
| `chat` | `webhookEvents` | Delivers the messages it receives | Slack |
| `objectStorage` | `presignedUrls` | Creates temporary download links | S3, Azure Blob Storage, Local folder |
| `payment` | `openAmount` | Charges the amount your code sets at checkout | Stripe, PayPal, Mock payment |
| `payment` | `partialRefunds` | Refunds part of a payment | Stripe, PayPal, Mock payment |
| `payment` | `savedPaymentMethods` | Keeps a payment method for later charges | Stripe, Mock payment |
| `payment` | `webhookEvents` | Delivers payment events | Stripe, PayPal, Mock payment |
| `llm` | `structuredOutput` | Answers in a JSON schema you give | Anthropic, OpenAI, Gemini |
| `llm` | `imageInput`, `pdfInput` | Reads images, PDFs | All for images; Anthropic, OpenAI, Gemini for PDFs |
| `llm` | `webSearch`, `webFetch`, `codeExecution` | Searches the web, reads web pages, runs code, for the model | Anthropic all three; OpenAI `webSearch`, `codeExecution`; Gemini `webFetch`, `codeExecution` |
| `llm` | `reasoningEffort` | Takes how much the model reasons, as `effort` | Anthropic, OpenAI, Gemini |
| `decision` | `imageInput` | Reads images | TypeSafe |
| `database` | `schemaDiscovery` | Extracts the schema of the database | PostgreSQL, SQL Server, SQLite |

A call that needs a capability the bound provider lacks fails with `<kind>.capabilityMissing`,
such as `email.capabilityMissing`. A model call that asks for a tool its provider does not run
fails with `llm.unsupportedTool`: see [Use an LLM](llm.md#let-the-model-search-the-web-or-run-code).

## Call a connector from a process

`ctx.<kind>()` without a name uses the project's only connector parameter of that kind. When
the manifest declares several of a kind, you must name the one you mean, such as
`ctx.chat('alerts')`: a call without a name then fails with `connector.ambiguous`.

A call through a parameter that no administrator has bound fails with `connector.notBound`. For
a connector the project can do without, ask before the call:

```ts
if (await ctx.connectors.isBound('alerts')) {
    await ctx.chat('alerts').send(`Order ${input.orderNumber} is late`);
}
```

`ctx.connectors.isBound` answers `false` exactly when a call would fail with
`connector.notBound`, and says nothing else about the connector: not its provider, not its
entry. It takes the name of a connector parameter of the manifest: any other name fails with
`connector.invalid`, so a typo does not read as unbound. The answer is a step of the run, as a
call is. An administrator can bind or unbind the connector afterwards, so a later call still
handles `connector.notBound`.

Each call is a step of the run, recorded in its journal like every `ctx` call: a replay gets the
recorded answer and does not call the service again. The runtime finds the entry, its settings
and its credentials at each call, so a new binding or a rotated password applies to the next
call, even in a run already started.

A call that fails on a temporary error, such as a timeout or a service that is unavailable for
a moment, is tried again, three times in all by default. Sending an email, an SMS or a chat
message is the exception: it is tried once, because no messaging service detects duplicates
and a second attempt could deliver the message twice. Running a program through a `command`
connector is tried once too. When a duplicate does no harm, pass a
retry policy: `ctx.email().send(message, { retry: { attempts: 3, backoff: 'PT10S' } })`. A send
is delivered at least once: a message that was being sent when the runtime stopped can be sent
again when the run resumes, since the runtime cannot know whether the service received it.

### Send an email

```ts
// processes/send-shipping-notice.process.ts
import { process, signal } from '@codenotch/process';

export const sendShippingNotice = process({
    id: 'SendShippingNotice',
    trigger: signal('orders.shipped'),
    run: async (ctx, input: { orderNumber: string; email: string }): Promise<void> => {
        await ctx.email().send({
            to: input.email,
            subject: `Order ${input.orderNumber} has shipped`,
            text: `Your order ${input.orderNumber} is on its way.`,
            html: `<p>Your order <b>${input.orderNumber}</b> is on its way.</p>`,
        });
    },
});
```

A message takes `to`, `cc` and `bcc` (one address or a list), `subject`, `text` and `html` (at
least one of them), `replyTo`, `from` and `fromName` (to replace the entry's sender, which
some providers refuse), and `attachments`. An attachment is `{ fileName, content }`, or a stored
file: a PDF your process rendered or a file a caller uploaded, sent by reference. To write the
message from a template and attach a PDF, see [Render emails and PDFs](../renderings.md); to
receive files, see [Receive files](../project-api/uploads.md).

### Send an SMS

```ts
// processes/send-pickup-code.process.ts
import { process, signal } from '@codenotch/process';

export const sendPickupCode = process({
    id: 'SendPickupCode',
    trigger: signal('orders.ready'),
    run: async (ctx, input: { phone: string; code: string }): Promise<void> => {
        await ctx.sms().send({ to: input.phone, text: `Your order is ready. Pickup code: ${input.code}` });
    },
});
```

Write `to` in international form, such as `+41791234567`. `senderId` replaces the entry's sender
name, with the `senderId` capability.

### Post to a chat

```ts
// processes/announce-order.process.ts
import { process, signal } from '@codenotch/process';

export const announceOrder = process({
    id: 'AnnounceOrder',
    trigger: signal('orders.created'),
    run: async (ctx, input: { orderNumber: string; total: string }): Promise<void> => {
        await ctx.chat().send(`New order ${input.orderNumber}: ${input.total}`);
    },
});
```

The message goes to the entry's channel. `send({ text, channel })` posts to another channel,
with the `channelOverride` capability. A Microsoft Teams entry posts through the webhook of a
channel's workflow, **Post to a channel when a webhook request is received**: it posts to that
channel only.

### Store a file in a bucket

An `objectStorage` connector reaches storage that already exists outside Codenotch, such as an
S3 bucket or an Azure Blob container that other systems read and write. It is not where a
project keeps its own files: keep those in its tables and [document
stores](../data/document-stores.md#keep-files-in-a-store), which need no connector.

```ts
// processes/export-monthly-report.process.ts
import { process } from '@codenotch/process';

export const exportMonthlyReport = process({
    id: 'ExportMonthlyReport',
    auth: { scope: 'internal' },
    run: async (ctx, input: { month: string; csv: string }): Promise<{ downloadUrl: string }> => {
        const key = `reports/${input.month}.csv`;
        await ctx.objectStorage().put(key, input.csv, { contentType: 'text/csv' });
        const downloadUrl = await ctx.objectStorage().downloadUrl(key, { hours: 24 });
        return { downloadUrl };
    },
});
```

The handle also has `get(key)`, `list(prefix)`, `exists(key)` and `delete(key)`.
`downloadUrl(key, validity)` gives a link anyone can download the file from until it expires,
with the `presignedUrls` capability: the best way to hand a large file to a user. A route can
also answer with a file of the bucket, `ctx.respond(200, { object: key })`: the runtime streams
it to the caller, and its bytes never pass through the run. See [Requests, responses and
errors](../project-api/requests-and-responses.md#choose-the-format-of-the-answer).

On a development runtime, the **Local folder** provider stands in for a bucket, with nothing to
install: register an entry with it and bind your `objectStorage` parameter to that entry.

```bash
cn runtime params set localfiles --type connector --connector '{"kind":"objectStorage","provider":"localFolder","settings":{}}'
cn project params set <parameter> --ref localfiles
```

`<parameter>` is the name of your `objectStorage` parameter. The provider keeps the files in
the runtime's data folder, and its download links work until they expire or the runtime
restarts. A production runtime does not have this provider.

### Exchange files over SFTP

```ts
// processes/import-supplier-invoices.process.ts
import { process, timer } from '@codenotch/process';

export const importSupplierInvoices = process({
    id: 'ImportSupplierInvoices',
    trigger: timer('PT1H'),
    run: async (ctx): Promise<{ imported: number }> => {
        const sftp = ctx.fileTransfer();
        const files = await sftp.list('outbox');
        let imported = 0;
        for (const file of files) {
            if (file.isDirectory || !file.name.endsWith('.xml')) {
                continue;
            }
            const xml = await sftp.download(file.path);
            await ctx.sendSignal('invoices.received', { fileName: file.name, xml });
            await sftp.delete(file.path);
            imported++;
        }
        return { imported };
    },
});
```

Every path is relative to the root folder of the entry and cannot leave it. The handle also has
`upload(path, content)` and `exists(path)`.

### Text and binary content

A body you store or upload is a `string`, written as UTF-8 text, or a `Uint8Array`, written as
bytes. `get` and `download` read text by default; pass `{ binary: true }` to read bytes. Reading
a binary file as text fails with `objectStorage.binaryContent` or `fileTransfer.binaryContent`.

Every body is recorded in the run's journal and limited to 8 MB. Keep large files out of your
runs: hand them to users with `downloadUrl` or a `{ object }` answer rather than reading them
in a process.

## Connector events

Some services send messages to your project: a payment that succeeded, a message posted in a
chat. Such a **connector event** can start a process or wake a run that waits for it.

| Kind | Events | Start a process | Wait in a run |
| --- | --- | --- | --- |
| `payment` | Checkouts, payments, refunds, disputes | `connectorEvent.payment.succeeded()` and the others | A checkout's `outcome`. See [Take payments](../monetization/payments.md) |
| `chat` | A message posted in the channel. Slack only: Teams and Telegram deliver no events | `connectorEvent.chat.message()` | `ctx.chat().waitMessage()` |
| Any | Any event type of the provider | `connectorEvent('<parameter>', '<type>')` | `ctx.waitConnectorEvent('<parameter>', '<type>')` |

This process answers `status` in the chat:

```ts
// processes/answer-status.process.ts
import { connectorEvent, process, type ChatMessageEvent } from '@codenotch/process';

export const answerStatus = process({
    id: 'AnswerStatus',
    trigger: connectorEvent.chat.message(),
    run: async (ctx, input: ChatMessageEvent): Promise<void> => {
        if (input.payload.text.trim().toLowerCase() === 'status') {
            await ctx.chat().send({ text: 'All systems run normally.', channel: input.payload.channel });
        }
    },
});
```

The run's input is the event: `type`, `eventRef` (the provider's id of the event) and `payload`.
A chat message's payload has `text`, `user`, `channel`, `ts`, `threadTs` and `raw`, the event
as the provider sent it. The project's own messages never arrive, so a process that answers
in the channel does not start itself again. `connectorEvent.chat.message('alerts')` names the
parameter when the project declares several chat connectors. For an event type the typed
triggers do not cover, `connectorEvent('alerts', 'app_mention')` takes any type; its payload is
the provider's JSON.

A run can also wait for the next message:

```ts
// processes/confirm-deploy.process.ts
import { process } from '@codenotch/process';

export const confirmDeploy = process({
    id: 'ConfirmDeploy',
    auth: { scope: 'internal' },
    run: async (ctx, input: { version: string }): Promise<{ confirmed: boolean }> => {
        await ctx.chat().send(`Deploy ${input.version} to production? Answer "yes" in this channel.`);
        const deadline = ctx.wait({ hours: 1 });
        while (true) {
            const first = await ctx.race({ reply: ctx.chat().waitMessage(), late: deadline });
            if (first.key === 'late') {
                return { confirmed: false };
            }
            if (first.value.payload.text.trim().toLowerCase() === 'yes') {
                return { confirmed: true };
            }
        }
    },
});
```

A wait takes the next event of its type that reaches the connector, from any channel and any
person: check it, and wait again when it is not the one you expect. An event that arrives while
no run waits is not kept for a later wait. See [Wait, signal and
combine](../processes/waits-and-signals.md) for `ctx.race`.

### Receive events from a provider

A provider sends its events to an address of the runtime, one per connector entry. An
administrator enables it and gives it to the provider, in the provider's webhook settings:

```bash
cn runtime params events <entry> --enable
```

The command prints the address. It carries a secret: whoever holds it can post events, so give
it to the provider only. On top of it, the runtime checks each event with the provider's own
signature: fill in the entry's **Signing secret** for Slack, its **Webhook signing secret** for
Stripe, its **Webhook ID (for event verification)** for PayPal. The Mock payment provider needs
nothing.

## Check a connector entry

The **Test** button of an entry on the portal's **Connectors** page, or
`cn runtime params test <entry>`, signs in to the service or opens the connection, and says
whether it works and why not. It sends nothing anyone can see.

In your process tests, each connector parameter is bound to a test connector of its kind, which
reaches no service: the messaging kinds record what they send, the storage kinds and `git` keep
their files in memory, `signingKey` signs with a key of its own, `payment` is the Mock payment
provider, a `database` refuses every query, and `llm`, `decision`, `http` and `command` refuse
every call until the test mocks them. Replace a connector with a mock on its handle, such as
`env.email().mock({ send })`: the mock receives what the process sent. See [Test your
processes](../testing.md).

## When a call fails

Every failure is a `ProcessError` with a code, which your code can catch:

| Code | Means |
| --- | --- |
| `connector.notBound` | The project declares no parameter of that kind or name, or the parameter is not bound to an entry |
| `connector.ambiguous` | A call without a name, while the project declares several parameters of the kind |
| `connector.misconfigured` | The bound entry is missing, invalid or of another kind |
| `connector.credentialsMissing` | The entry lacks a credential |
| `<kind>.capabilityMissing` | The call needs a capability the provider lacks |
| `<kind>.invalid` | The call itself is wrong, such as a missing recipient |
| `<kind>.tooLarge` | A body or a file is over its limit |
| `<kind>.failed` | The service refused the call |

The message names what is missing, such as `parameter 'mailer' of project 'shop' is not bound
to a tenant connector entry`.

## Next steps

- [Use an LLM](llm.md), or [ask a decision model](decision-models.md).
- [Call an HTTP API through a connector](http-apis.md).
- [Run a program of the runtime's machine through a connector](commands.md).
- [Take payments](../monetization/payments.md).
- [Connectors, parameters and hosted files](../../portal/connectors.md): how an administrator
  registers and binds connectors.
