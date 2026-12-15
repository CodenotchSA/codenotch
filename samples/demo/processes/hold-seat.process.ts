import { call, process } from '@codenotch/process';

export const holdSeat = process<{ seat: string }, { confirmedBy: string | null }>({
    id: 'HoldSeat',
    description: 'Holds a seat for ten seconds, unless it is confirmed before.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, input) => {
        // Both waits start now. The first to end decides, the other one is dropped
        const first = await ctx.race({
            confirmed: ctx.waitSignal<{ name: string }>(`seat.confirmed.${input.seat}`),
            expired: ctx.wait('PT10S'),
        });

        // The key names the winner, and gives its type to the value
        return { confirmedBy: first.key === 'confirmed' ? first.value.name : null };
    },
});
