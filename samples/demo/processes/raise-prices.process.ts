import { call, process } from '@codenotch/process';
import { inc } from '@codenotch/orm';
import { Products, type IProducts } from '../tables/products';

type Raised = { transactionId: string | null; products: number | null };

export const raisePrices = process<{ category: IProducts['Category'] }, Raised>({
    id: 'RaisePrices',
    description: 'Adds 1.00 to the prices of a category.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { category }) => {
        // The query says which rows, inc() adds to what each one holds.
        // More than maxAffected rows: the write is refused, and nothing changes
        const { transactionId, affected } = await ctx.data.query(Products)
            .filter(product => product.Category.Equal(category))
            .update({ Price: inc('1.00') }, { maxAffected: 100 })
            .run();

        return { transactionId, products: affected };
    },
});

export const undoPrices = process<{ transactionId: string }, void>({
    id: 'UndoPrices',
    description: 'Puts back the prices a raise changed.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { transactionId }) => {
        // Every write is kept with what was there before. It is refused when a row changed since
        await ctx.data.rollback(transactionId).run();
    },
});
