import { api, call, type Context, process } from '@codenotch/process';

// Change this text and deploy, while a run of each process below is waiting
const ANSWER = 'the first version';

type Waiting = { id: string };
type Answered = { answer: string };

const waitThenAnswer = async (ctx: Context, input: Waiting): Promise<Answered> => {
    await ctx.waitSignal(`versions.finish.${input.id}`);
    return { answer: ANSWER };
};

// The default, 'pinned': a run ends on the code it started with
export const keepsItsCode = process<Waiting, Answered>({
    id: 'KeepsItsCode',
    description: 'Waits, then answers with the code it started with.',
    auth: { scope: 'public' },
    trigger: call(),
    run: waitThenAnswer,
});

// A run goes on with the new code, as long as that code asks for the steps the run has already done.
// When it does not, ctx.patched() lets both versions live in the same code
export const takesNewCode = process<Waiting, Answered>({
    id: 'TakesNewCode',
    description: 'Waits, then answers with the code deployed in the meantime.',
    versioning: 'try-upgrade',
    auth: { scope: 'public' },
    trigger: call(),
    run: waitThenAnswer,
});

export const finishRuns = process<Waiting, void>({
    id: 'FinishRuns',
    description: 'Wakes the two runs that wait.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.post('/versions/{id}/finish'),
    run: async (ctx, input) => {
        await ctx.sendSignal(`versions.finish.${input.id}`);
    },
});
