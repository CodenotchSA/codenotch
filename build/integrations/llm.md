# Use an LLM

A process can ask a large language model to summarise a text, classify a request, extract data
from a document or draft an answer. It calls the model through an `llm` connector, so the
administrator of each runtime chooses the provider and the model, and holds the API key. This
page shows how to declare the connector, ask a model for a structured answer, give it files to
read, and test the process.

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
| OpenAI-compatible: Ollama, vLLM, LM Studio and other servers | `openaiCompatible` | Best effort: the runtime asks for JSON and checks the answer | If the model can | No |

Every provider takes these settings:

| Setting | What it says |
| --- | --- |
| **Default model** (`defaultModel`) | The model a call uses when it names none. Required |
| **Allowed models** (`allowedModels`) | A comma-separated list of the models a call may name. Empty: any model |
| **Max output tokens** (`maxOutputTokens`) | The most tokens one call may ask for, and the limit of a call that names none. A call that asks for more fails. Empty: 16000 for a call that names none |
| **Base URL** (`baseUrl`) | A gateway, a proxy or a local server. Empty: the provider's API. Required for an OpenAI-compatible server |
| **API key** (`apiKey`) | The provider's key, a credential. A local server may need none |

An OpenAI entry calls OpenAI's Responses API: a gateway entered as its base URL must serve
`/responses`. Register a server that speaks only the chat completions API as an
OpenAI-compatible server.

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

### The answer

| Field | What it holds |
| --- | --- |
| `text` | The model's answer; with a schema, the JSON text |
| `data` | With a schema, the answer as an object |
| `model` | The model that answered |
| `stopReason` | `end`, `maxTokens` when the answer was cut, or `refusal` when the provider declined to answer |
| `usage` | `inputTokens` and `outputTokens` |

A refusal or a cut answer is a result, not an error: it has no `data`. Check `stopReason`
before you use `data`. A model that reasons before it answers spends `maxTokens` on its
reasoning first: a limit set too low ends the call with `stopReason: 'maxTokens'` and little or
no text.

## Give the model a file to read

Pass PDFs and images in `files`. A PDF your process rendered goes by reference: the runtime
gives the stored file to the model, and the bytes never pass through your process.

```ts
// processes/check-invoice.process.ts
import { process } from '@codenotch/process';

export const checkInvoice = process({
    id: 'CheckInvoice',
    auth: { scope: 'internal' },
    run: async (ctx, input: { renderingId: string }): Promise<{ consistent: boolean }> => {
        const answer = await ctx.llm().generate<{ consistent: boolean }>({
            prompt: 'Do the line totals and the VAT of this invoice add up?',
            files: [{ renderingId: input.renderingId }],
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

A file is `{ renderingId }`, such as the result of `ctx.render.pdf` (see [Render emails and
PDFs](../renderings.md)), or `{ mediaType, bytes, fileName? }` with the bytes in a `Uint8Array`.
Bytes are recorded in the run's journal: keep them small. The runtime accepts images and PDFs
of up to 20 MB each (`llm.tooLarge` above), and only the kinds the provider reads
(`llm.unsupportedContent` otherwise). In a `messages` conversation, place files in a user
message's `content`, as `{ type: 'file', renderingId }` parts beside `{ type: 'text', text }`
parts.

## What to keep in mind

- **The journal keeps every prompt and every answer**, like the input of every step. Send the
  model only what may be stored with the run.
- **The model's answer is data, not instructions.** Check it before your process acts on it,
  as you would check a form a stranger filled in.
- **Tokens are counted.** The runtime counts the tokens of each call on the meters
  `llm.tokens.input` and `llm.tokens.output`, for the user who started the run, or for the user
  you pass as `{ meterUser }` in the call's options. An administrator can cap them: a capped
  meter fails the call with `metering.capped`. See [Usage meters](../monetization/meters.md).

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

See [Test your processes](../testing.md).

## Next steps

- [Render emails and PDFs](../renderings.md): produce the documents a model reads.
- [Expose tools to AI agents](../project-api/agent-tools.md): let an agent call your processes.
- [Usage meters](../monetization/meters.md): follow and cap the tokens your projects use.
