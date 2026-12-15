import { call, process } from '@codenotch/process';

export type Offer = { supplier: string; price: number };

export const askSupplier = process<{ supplier: string }, Offer>({
    id: 'AskSupplier',
    description: 'Asks one supplier for its price.',
    // Without auth, only the processes of the project start it.
    // call({ exported: true }) would open it to the other projects of the tenant
    trigger: call(),
    run: async (ctx, input) => {
        // This wait stands for the time the supplier takes to answer
        await ctx.wait(1000 + Math.floor(ctx.random() * 2000));
        return { supplier: input.supplier, price: 80 + Math.floor(ctx.random() * 40) };
    },
});
