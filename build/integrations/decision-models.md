# Ask a decision model

A decision model answers typed questions about a piece of content: is this a refund request,
which team handles this ticket, how urgent is it. It writes no text: each answer is a value with
its probabilities, which your process compares and branches on. A process asks it through a
`decision` connector, so the administrator of each runtime chooses the model and holds the API
key. This page shows how to declare the connector, ask questions, act on the answers, and test
the process.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- An account with TypeSafe, the provider of the Jev decision models, and its API key.

## Step 1: Declare the connector

In `manifest.json`, add a `decision` connector parameter:

```json
    "parameters": [
        { "name": "triage", "type": "connector", "kind": "decision", "description": "Sorts the support tickets." }
    ],
```

## Step 2: Register a model

An administrator registers the provider on the portal's **Connectors** page, with the provider
**TypeSafe (Jev)** (`typesafe`), and binds the project's parameter to it. The entry takes these
settings:

| Setting | What it says |
| --- | --- |
| **Default model** (`defaultModel`) | The model a call uses when it names none: a version, such as `jev-1.14.0`. Required |
| **Allowed models** (`allowedModels`) | A comma-separated list of the models a call may name. Empty: any model |
| **Base URL** (`baseUrl`) | A gateway or a proxy that serves the same API. Empty: TypeSafe's API |
| **API key** (`apiKey`) | The key of the TypeSafe account, a credential |

On your machine, you can register and bind from the terminal:

```bash
cn runtime params set typesafe --type connector --connector '{"kind":"decision","provider":"typesafe","settings":{"defaultModel":"<model>"}}' --secrets '{"apiKey":"<api-key>"}'
cn project params set triage --ref typesafe
cn runtime params test typesafe
```

Replace `<model>` with a model version and `<api-key>` with your key. The test lists the
provider's models: it proves the address and the key, and asks no question.

## Step 3: Ask the questions

```ts
// processes/triage-ticket.process.ts
import { process, signal } from '@codenotch/process';

export const triageTicket = process({
    id: 'TriageTicket',
    trigger: signal('tickets.created'),
    run: async (ctx, input: { ticketId: string; subject: string; text: string }): Promise<{ team: string | null }> => {
        const { answers } = await ctx.decision().ask({
            state: { subject: input.subject, text: input.text },
            questions: {
                refund: { type: 'noul', instructions: 'Does the customer ask for a refund?' },
                team: {
                    type: 'choice',
                    instructions: 'Which team handles this ticket?',
                    criteria: { billing: 'Charges, invoices, refunds', technical: 'Bugs and outages', other: 'Anything else' },
                },
                urgency: {
                    type: 'score',
                    instructions: 'How urgent is this ticket?',
                    criteria: ['Can wait', 'This week', 'Today'],
                },
            },
        });
        if (answers.team.confidence < 0.5) {
            return { team: null };
        }
        await ctx.sendSignal(`tickets.${input.ticketId}.triaged`, {
            team: answers.team.choice,
            refund: answers.refund.noul > 0.7,
            urgent: answers.urgency.score >= 1.5,
        });
        return { team: answers.team.choice };
    },
});
```

`ctx.decision()` without a name uses the project's only `decision` connector.

- **The state is what the questions are about**: a text, an object or an array. Every question
  reads the same state and is answered on its own, so twenty questions are one call.
- **Each answer comes back under the name of its question**, typed from it:
  `answers.team.choice` is `'billing' | 'technical' | 'other'`.
- **The model writes nothing.** It does not explain an answer and does not refuse one: a doubt
  shows as a `noul` near 0.5 or a low `confidence`.
- **The answers are recorded in the run's journal.** A replay gets them back and does not ask
  again, so a branch taken on a probability is the same when the run replays.
- `model` names another model than the entry's default. It must be one of the entry's allowed
  models, or the call fails with `decision.modelNotAllowed`.

## The question types

| Type | The question gives | The answer holds |
| --- | --- | --- |
| `noul` | `instructions`, and optionally what yes and no mean: `criteria: { true, false }` | `noul`: the probability of yes, from 0 to 1 |
| `choice` | `instructions`, and `criteria`: 1 to 255 options, each a name and its description | `choice`: the likeliest option; `probabilities`: one per option; `confidence` |
| `score` | `instructions`, and `criteria`: 1 to 10 levels, from the lowest to the highest | `score`: a position on the scale, 0 being the first level, between two levels when the model hesitates; `probabilities` and `legend`: one entry per level, by position; `confidence` |
| `box` | `instructions`: what to locate in an image of the request | `box`: `top`, `bottom`, `left` and `right`, as fractions of the image from its top left corner; `confidence`, or `null` |

The instructions, an option's description and a level are each a text, an object or an array.

## Act on an answer

- **A `noul` is a probability, not a yes or a no.** Compare it with a threshold of your own.
  TypeSafe gives 0.7 for a yes and 0.3 for a no as starting points: tune them on your own data,
  higher where a wrong answer costs more.
- **`confidence` says how clear an answer is**, from 0 to 1. For a choice, it is 0 when every
  option is as likely as the others and 1 when one option is certain. For a score, it also
  counts how far apart the likely levels are. A `noul` has none.
- **A doubtful answer is yours to handle**: ask a person with a [user
  task](../user-tasks.md), or ask a [language model](llm.md), which reasons where a decision
  model does not.
- **Tune your thresholds on one version of the model.** The result's `model` names the version
  that answered. Name a version, such as `jev-1.14.0`, rather than an alias that moves to the
  next release, whose answers may move with it.

## Ask about an image

A question can be about an image. Give each image a reference in `assets`, and write the
reference where the image goes: as a value of the state, where every question reads it, or in
the instructions or the criteria of one question.

```ts
// processes/check-damage-photo.process.ts
import { process } from '@codenotch/process';

export const checkDamagePhoto = process({
    id: 'CheckDamagePhoto',
    auth: { scope: 'internal' },
    run: async (ctx, input: { description: string; photoKey: string }) => {
        const photo = await ctx.objectStorage().get(input.photoKey, { binary: true });
        const { answers } = await ctx.decision().ask({
            state: { claim: input.description, photo: 'asset-photo' },
            assets: { 'asset-photo': { mediaType: 'image/jpeg', bytes: photo } },
            questions: {
                damaged: { type: 'noul', instructions: 'Does `photo` show the damage the claim describes?' },
                plate: { type: 'box', instructions: 'Locate the licence plate.' },
            },
        });
        return { damaged: answers.damaged.noul, plate: answers.plate.box };
    },
});
```

- **An image is a PNG or a JPEG**, given as `{ mediaType, bytes }` with `image/png` or
  `image/jpeg`.
- **A reference is matched as text.** The image takes the place of its reference in every text
  of the request that contains it, so choose a reference that nothing else in the request
  contains. The names of an object's properties are not searched. An image that no text refers
  to is refused.
- **A `box` question needs an image**, and answers where something is in it.
- **TypeSafe does not call images and `box` questions ready for production**: their limits and
  their answers can change from one release to the next. An image TypeSafe refuses fails the
  call with `decision.failed` and its reason.
- **An image counts as input tokens**, and its bytes are recorded in the run's journal.

## What to keep in mind

- **The journal keeps every state, question, image and answer**, like the input of every step,
  and the provider receives them. Send only what may be stored with the run.
- **Tokens are counted.** The input tokens of each call count on the meter
  `decision.tokens.input`, for the user who started the run, or for the user you pass as
  `{ meterUser }` in the call's options. An administrator can cap it: a capped meter fails the
  call with `metering.capped`. See [Usage meters](../monetization/meters.md).

## When a call fails

| Code | Means |
| --- | --- |
| `decision.invalid` | No state, no question, a question of an unknown type, a `choice` without 1 to 255 options, a `score` without 1 to 10 levels, an image that is not a PNG or a JPEG |
| `decision.modelNotAllowed` | A `model` that is not one of the entry's allowed models |
| `decision.unsupportedContent` | An image, with a provider that reads none |
| `decision.failed` | The provider refused the request, with its reason |
| `metering.capped` | The meter `decision.tokens.input` reached its cap |

A call the provider cannot take for a moment, such as too many requests or no answer in time,
is tried again under its retry policy.

## Test the process

In a process test, a `decision` connector refuses every call until the test mocks it. The
mock's `ask` receives the request as the process wrote it and returns the whole result:

```ts
// tests/triage-ticket.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('a refund request goes to billing', async ({ env }) => {
    env.decision('triage').mock({
        ask: () => ({
            answers: {
                refund: { type: 'noul', noul: 0.9 },
                team: {
                    type: 'choice', choice: 'billing', confidence: 0.85,
                    probabilities: { billing: 0.9, technical: 0.1, other: 0 },
                },
                urgency: {
                    type: 'score', score: 1.8, confidence: 0.7,
                    legend: { 0: 'Can wait', 1: 'This week', 2: 'Today' },
                    probabilities: { 0: 0, 1: 0.2, 2: 0.8 },
                },
            },
            model: 'jev-1.14.0',
            usage: { inputTokens: 120, outputTokens: 12 },
        }),
    });

    await env.sendSignal('tickets.created', { ticketId: 't-1', subject: 'Charged twice', text: 'Please refund me.' });

    const [run] = await env.runs('TriageTicket');
    expect(run.output).toEqual({ team: 'billing' });
});
```

See [Test your processes](../testing.md).

## Next steps

- [Use an LLM](llm.md): ask a language model when an answer needs reasoning or text.
- [Ask a person: user tasks](../user-tasks.md): hand a doubtful case to a colleague.
- [Usage meters](../monetization/meters.md): follow and cap the tokens your projects use.
