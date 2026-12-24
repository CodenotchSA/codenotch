# Use an LLM

A process can ask a large language model to summarise a text, classify a request, extract data
from a document or draft an answer. It calls the model through an `llm` connector, so the
administrator of each runtime chooses the provider and the model, and holds the API key. This
page shows how to declare the connector, ask a model for a structured answer, give it files to
read, let it search the web or run code, and test the process.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- An account with a provider and its API key, or a model server on your machine.

## Step 1: Declare the connector

In `manifest.json`, add an `llm` connector parameter:

```json
    "parameters": [
        { "name": "assistant", "type": "connector", "kind": "llm", "requires": ["structuredOutput"], "description": "Triages the support tickets." }
    ],
```

`requires: ["structuredOutput"]` asks for a provider that enforces a JSON schema on its answers.
Leave it out if your process only reads plain text.

## Step 2: Register a model

The runtime offers four providers:

| Provider | Id | Structured answers | Reads images | Reads PDFs |
| --- | --- | --- | --- | --- |
| Anthropic (Claude) | `anthropic` | Yes | Yes | Yes |
| OpenAI | `openai` | Yes | Yes | Yes |
| Google Gemini | `gemini` | Yes | Yes | Yes |
| OpenAI-compatible: hosted services such as OpenRouter or Groq, and servers such as Ollama, vLLM or LM Studio | `openaiCompatible` | Best effort: the runtime asks for JSON and checks the answer | If the model can | No |

Every provider takes these settings:

| Setting | What it says |
| --- | --- |
| **Default model** (`defaultModel`) | The model a call uses when it names none. Required |
| **Allowed models** (`allowedModels`) | A comma-separated list of the models a call may name. Empty: any model |
| **Max output tokens** (`maxOutputTokens`) | The most tokens one call may ask for, and the limit of a call that names none. A call that asks for more fails. Empty: 16000 for a call that names none |
| **Base URL** (`baseUrl`) | A gateway, a proxy, or the address of an OpenAI-compatible service or server. Empty: the provider's API. Required for an OpenAI-compatible entry |
| **API key** (`apiKey`) | The provider's key, a credential. A local server may need none |
| **Ignore warnings** (`ignoreWarnings`) | Off by default. On, a call that goes without an option the provider does not follow writes no warning in the run's logs. See [the options](#let-the-model-search-the-web-or-run-code) |

An OpenAI entry calls OpenAI's Responses API: a gateway entered as its base URL must serve
`/responses`. Register a server that speaks only the chat completions API as an
OpenAI-compatible server.

The Anthropic, OpenAI and Gemini entries also have a switch for each tool their provider runs
for the model, such as **Web search** (`allowWebSearch`). The switches are off by default: see
[Let the model search the web or run code](#let-the-model-search-the-web-or-run-code).

An OpenAI, OpenAI-compatible or Gemini entry can also make the vectors of the [search by
meaning](../data/text-search.md#search-by-meaning), once an administrator names it with an
embedding model under **Configuration → Search**. A process does not call it for that.

An administrator registers the entry on the portal's **Connectors** page and binds the
project's parameter to it. On your machine, you can do both from the terminal:

```bash
cn runtime params set claude --type connector --connector '{"kind":"llm","provider":"anthropic","settings":{"defaultModel":"<model>"}}' --secrets '{"apiKey":"<api-key>"}'
cn project params set assistant --ref claude
```

Replace `<model>` with the id of a model of the provider and `<api-key>` with your key. With a
model server on your machine, such as Ollama, use `"provider":"openaiCompatible"` and the
settings `"baseUrl":"http://localhost:11434/v1"` and the name of a model you pulled, without
`--secrets`.

### Free models for testing

To try your process before you pay for a model, or without running one on your machine,
register a service that offers models for free:

| Service | Provider | Base URL | Free models |
| --- | --- | --- | --- |
| [Google Gemini](https://aistudio.google.com) | `gemini` | Empty | The models the Gemini API lists as free of charge |
| [Cerebras](https://cloud.cerebras.ai) | `openaiCompatible` | `https://api.cerebras.ai/v1` | The models of its free tier |
| [Groq](https://console.groq.com) | `openaiCompatible` | `https://api.groq.com/openai/v1` | The models of its free tier |
| [OpenRouter](https://openrouter.ai) | `openaiCompatible` | `https://openrouter.ai/api/v1` | The models whose id ends in `:free` |

Each service needs an account and gives you an API key. Use your own key: the limits of a free
tier belong to the account that owns the key.

```bash
cn runtime params set gemini-free --type connector --connector '{"kind":"llm","provider":"gemini","settings":{"defaultModel":"<model>"}}' --secrets '{"apiKey":"<api-key>"}'
cn project params set assistant --ref gemini-free
```

Replace `<model>` with a model the Gemini API lists as free of charge and `<api-key>` with a key
from Google AI Studio. For the other services, use `"provider":"openaiCompatible"` and add the
`baseUrl` of the table to the settings.

- **Use free models with test data only.** Some services use what you send to improve their
  models: Google does on Gemini's free tier. Read the terms of the service before you send
  anything else.
- **A Gemini entry is the closest to production.** It enforces your schema and reads images and
  PDFs with a free key as with a paid one: moving to a paid key changes nothing else.
- **With an OpenAI-compatible service, schemas are best effort.** A parameter with
  `requires: ["structuredOutput"]`, as in [Step 1](#step-1-declare-the-connector), does not
  bind to such an entry. The binding fails with this message, `<name>` being the entry's name:
  `Connector '<name>' (provider 'openaiCompatible') does not offer required capability: structuredOutput`.
  Leave `requires` out to test with these services.
- **Free tiers have low limits, and each service publishes its own.** A call over a limit
  is a temporary error, tried again three times in all by default. For a burst of calls, give
  the call a longer wait: `ctx.llm().generate(request, { retry: { attempts: 5, backoff: 'PT20S' } })`.
  A call over a daily limit fails until the service resets the limit.
- **A model may give shorter answers than the runtime asks for.** A call that names no
  `maxTokens` asks for 16000 tokens. If the service refuses the call for that, set the entry's
  **Max output tokens** to the model's limit.

## Step 3: Ask the model

```ts
// processes/summarize-ticket.process.ts
import { process } from '@codenotch/process';

interface TicketSummary {
    summary: string;
    urgent: boolean;
}

export const summarizeTicket = process({
    id: 'SummarizeTicket',
    auth: { scope: 'internal' },
    run: async (ctx, input: { text: string }): Promise<TicketSummary | null> => {
        const answer = await ctx.llm().generate<TicketSummary>({
            system: 'You triage the support tickets of a software company.',
            prompt: `Summarize this ticket in one sentence and say whether it is urgent.\n\n${input.text}`,
            schema: {
                type: 'object',
                properties: {
                    summary: { type: 'string' },
                    urgent: { type: 'boolean' },
                },
                required: ['summary', 'urgent'],
            },
        });
        if (answer.stopReason !== 'end' || answer.data === undefined) {
            return null;
        }
        return answer.data;
    },
});
```

With a `schema`, the answer carries `data`, the model's JSON checked against the schema. An
answer that does not fit fails the call with `llm.invalidJson`; your code never receives a
broken object. Without a schema, read the model's text in `answer.text`.

The call runs once. When the run replays, it gets the recorded answer back, so a model that
would answer differently the second time does not change the course of your process.

### The request

| Field | What it says |
| --- | --- |
| `prompt` | The question, as one user message |
| `messages` | A whole conversation instead of `prompt`: `{ role: 'user' \| 'assistant', content }` items. Give `prompt` or `messages`, never both |
| `system` | Instructions that frame every answer |
| `schema` | A JSON schema the answer must fit |
| `files` | Images and PDFs the model reads with the prompt (see below) |
| `model` | Another model than the entry's default. It must be one of the entry's allowed models, or the call fails with `llm.modelNotAllowed` |
| `maxTokens` | The longest answer, in tokens. By default, the entry's **Max output tokens**, else 16000 |
| `temperature` | From 0 to 2. Sent to an OpenAI-compatible server only: the Anthropic, OpenAI and Gemini models take no such setting |
| `webSearch` | `true`, or options: the model searches the web (see below) |
| `webFetch` | `true`, or options: the model reads the web pages whose address is in the conversation |
| `codeExecution` | `true`: the model runs code in the provider's sandbox |
| `effort` | `low`, `medium` or `high`: how much the model reasons before it answers. By default, the model's own level. A provider that takes none, such as an OpenAI-compatible server, answers at the model's own level, with a warning in the run's logs |

### The answer

| Field | What it holds |
| --- | --- |
| `text` | The model's answer; with a schema, the JSON text |
| `data` | With a schema, the answer as an object |
| `model` | The model that answered |
| `stopReason` | `end`, `maxTokens` when the answer was cut, or `refusal` when the provider declined to answer |
| `usage` | `inputTokens` and `outputTokens`. With a tool, also `toolUses`: how many times the model used `webSearch`, `webFetch` and `codeExecution` |
| `citations` | With a tool, the web pages the answer draws on, each once: `{ url, title? }` |

A refusal or a cut answer is a result, not an error: it has no `data`. Check `stopReason`
before you use `data`. A model that reasons before it answers spends `maxTokens` on its
reasoning first: a limit set too low ends the call with `stopReason: 'maxTokens'` and little or
no text.

## Give the model a file to read

Pass PDFs and images in `files`. A stored file, a PDF your process rendered or a file a caller
uploaded, goes by reference: the runtime gives the stored file to the model, and the bytes never
pass through your process.

```ts
// processes/check-invoice.process.ts
import { process, type StoredFile } from '@codenotch/process';

export const checkInvoice = process({
    id: 'CheckInvoice',
    auth: { scope: 'internal' },
    run: async (ctx, input: { invoice: StoredFile }): Promise<{ consistent: boolean }> => {
        const answer = await ctx.llm().generate<{ consistent: boolean }>({
            prompt: 'Do the line totals and the VAT of this invoice add up?',
            files: [input.invoice],
            schema: {
                type: 'object',
                properties: { consistent: { type: 'boolean' } },
                required: ['consistent'],
            },
        });
        return { consistent: answer.data?.consistent === true };
    },
});
```

A file is a `StoredFile` or `{ fileId }`, such as the result of `ctx.render.pdf` (see [Render
emails and PDFs](../renderings.md)) or an upload (see [Receive
files](../project-api/uploads.md)), or `{ mediaType, bytes, fileName? }` with the bytes in a
`Uint8Array`.
Bytes are recorded in the run's journal: keep them small. The runtime accepts images and PDFs
of up to 20 MB each (`llm.tooLarge` above), and only the kinds the provider reads
(`llm.unsupportedContent` otherwise). In a `messages` conversation, place files in a user
message's `content`, as `{ type: 'file', fileId }` parts beside `{ type: 'text', text }`
parts.

## Let the model search the web or run code

A model knows only what it learned before its training ended. With a tool, the provider searches
the web, reads web pages or runs code for the model, on its own servers and within the call:
your process still sends one request and receives one answer.

```ts
// processes/research-supplier.process.ts
import { process } from '@codenotch/process';

export const researchSupplier = process({
    id: 'ResearchSupplier',
    auth: { scope: 'internal' },
    run: async (ctx, input: { supplier: string }) => {
        const answer = await ctx.llm().generate({
            prompt: `What has ${input.supplier} announced in the last three months? Answer in five lines.`,
            webSearch: { maxUses: 3 },
        });
        return { summary: answer.text, sources: answer.citations ?? [] };
    },
});
```

The answer's `text` is what the model wrote after its last search, and `citations` lists the
pages it draws on.

| Tool | What the model does | Anthropic | OpenAI | Gemini |
| --- | --- | --- | --- | --- |
| `webSearch` | Searches the web | Yes | Yes | No |
| `webFetch` | Reads the pages whose address is in the conversation: in the prompt, or in a search's results | Yes | No | Yes, without its options |
| `codeExecution` | Runs code in a sandbox, to compute or to check an answer | Yes | Yes | Yes |

An OpenAI-compatible server runs no tools. Code execution returns no files: the answer keeps the
model's text.

`webSearch` and `webFetch` take `true`, or these options:

| Option | What it says |
| --- | --- |
| `maxUses` | The most searches, or the most pages read, in the call |
| `allowedDomains` | Only these sites, such as `['example.com']` |
| `blockedDomains` | Never these sites. Give `allowedDomains` or `blockedDomains`, not both |

A provider that cannot follow an option runs the call without it, and the run's logs carry a
warning that says so. Gemini reads the pages of the conversation with no limit and no list of
sites. OpenAI counts one limit for all the tools of a call, so it applies `maxUses` only when the
call does not also ask for `codeExecution`. An administrator who knows can turn on the entry's
**Ignore warnings** setting: the calls then go without the option and write no warning.

Each tool costs money at the provider, on top of the tokens, so an administrator turns it on for
each entry, with its **Web search** (`allowWebSearch`), **Web fetch** (`allowWebFetch`) or
**Code execution** (`allowCodeExecution`) setting. A call that asks for a tool its entry does not
allow fails before anything is sent:

```text
connector entry 'claude' does not allow webSearch: an administrator turns on its Web search setting, or the call leaves webSearch out
```

| Code | The call fails when |
| --- | --- |
| `llm.unsupportedTool` | The provider of the entry does not run the tool |
| `llm.toolNotAllowed` | The entry's setting for the tool is off |
| `llm.invalid` | An option is malformed, such as a `maxUses` of 0 |

A project that needs a tool can say so in its manifest, as `requires: ["webSearch"]`: the
runtime then refuses to bind the parameter to a provider that does not run it.

A `schema` beside a tool depends on the provider and the model: some refuse the combination, and
the call fails with `llm.failed` and the provider's message.

## What to keep in mind

- **The journal keeps every prompt and every answer**, like the input of every step. Send the
  model only what may be stored with the run.
- **The model's answer is data, not instructions.** Check it before your process acts on it,
  as you would check a form a stranger filled in. An answer drawn from web pages needs this
  most: anyone can write a page the model reads.
- **Tokens and tool uses are counted.** The runtime counts the tokens of each call on the meters
  `llm.tokens.input` and `llm.tokens.output`, and the uses of each tool on `llm.tools.webSearch`,
  `llm.tools.webFetch` and `llm.tools.codeExecution`, for the user who started the run, or for
  the user you pass as `{ meterUser }` in the call's options. An administrator can cap them: a
  capped meter fails the call with `metering.capped`. A capped tool meter fails only the calls
  that ask for that tool. See [Usage meters](../monetization/meters.md).

## Test the process

In a process test, an `llm` connector refuses every call until the test mocks it. Answer the
call with a mock: it receives the request in the `messages` form.

```ts
// tests/summarize-ticket.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('the triage summary comes from the model', async ({ env }) => {
    env.llm().mock({
        generate: () => ({
            text: '{"summary":"Login fails","urgent":true}',
            model: 'test-model',
            stopReason: 'end',
            usage: { inputTokens: 120, outputTokens: 12 },
            data: { summary: 'Login fails', urgent: true },
        }),
    });
    const agent = await env.user();

    const run = await env.start('SummarizeTicket', { input: { text: 'I cannot log in since this morning.' }, user: agent });

    expect(run.output).toEqual({ summary: 'Login fails', urgent: true });
});
```

A mock of a call with a tool answers `citations` and `usage.toolUses` as the provider would, if
your process reads them. See [Test your processes](../testing.md).

## Next steps

- [Render emails and PDFs](../renderings.md): produce the documents a model reads.
- [Expose tools to AI agents](../project-api/agent-tools.md): let an agent call your processes.
- [Usage meters](../monetization/meters.md): follow and cap the tokens your projects use.
