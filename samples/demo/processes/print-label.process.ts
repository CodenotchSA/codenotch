import { call, type Instant, process } from '@codenotch/process';

type Printed = { label: string; askedAt: Instant; printedAt: Instant };

export const printLabel = process<{ label: string }, Printed>({
    id: 'PrintLabel',
    description: 'Prints one label at a time, whoever asks.',
    auth: { scope: 'public' },
    trigger: call(),
    // The runs with the same key take turns. 'ignore' would refuse a second one, 'replace' would
    // stop the first, and limit: 2 would let two print at once
    concurrency: { key: () => 'printer', onConflict: 'queue' },
    run: async (ctx, input) => {
        // ctx.now() moves when a step ends: here it is still the time the label was asked for
        const askedAt = ctx.now();
        await ctx.wait('PT2S');
        return { label: input.label, askedAt, printedAt: ctx.now() };
    },
});
