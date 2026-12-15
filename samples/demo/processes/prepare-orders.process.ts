import { call, type Instant, process, TimeoutError } from '@codenotch/process';

type Prepared = { order: string; late: boolean; startedAt: Instant; endedAt: Instant };

export const prepareOrders = process<{ orders: string[] }, Prepared[]>({
    id: 'PrepareOrders',
    description: 'Prepares a list of orders, three at a time.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, input) => {
        // A place that frees takes the next order. The results come in the order of the list
        return ctx.map(input.orders, { concurrency: 3 }, async order => {
            const startedAt = ctx.now();
            let late = false;
            try {
                // This wait stands for the real work. It lasts one to five seconds, and is given four
                await ctx.withTimeout('PT4S', ctx.wait(1000 + Math.floor(ctx.random() * 4000)));
            }
            catch (error) {
                if (!(error instanceof TimeoutError)) throw error;
                late = true;
            }
            return { order, late, startedAt, endedAt: ctx.now() };
        });
    },
});
