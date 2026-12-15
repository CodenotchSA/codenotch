import { api, process } from '@codenotch/process';

// Reaches the run that holds the seat: it waits for this signal.
export const confirmSeat = process<{ seat: string; name: string }, void>({
    id: 'ConfirmSeat',
    description: 'Confirms a seat that is on hold.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.post('/seats/{seat}/confirm'),
    run: async (ctx, input) => {
        await ctx.sendSignal(`seat.confirmed.${input.seat}`, { name: input.name });
    },
});
