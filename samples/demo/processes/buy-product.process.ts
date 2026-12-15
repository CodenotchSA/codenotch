import { api, process, ProcessError } from '@codenotch/process';
import { inc } from '@codenotch/orm';
import { Products } from '../tables/products';

export const buyProduct = process<{ id: string }, void>({
    id: 'BuyProduct',
    description: 'Takes one piece of a product from the stock.',
    auth: { scope: 'public' },
    trigger: api.post('/products/{id:guid}/buy'),
    run: async (ctx, { id }) => {
        // The condition is checked as the row is written: the last piece is never sold twice
        const { affected } = await ctx.data.query(Products)
            .filter(product => product.Id.Equal(id).and(product.Stock.GreaterThan(0)))
            .update({ Stock: inc(-1) }, { maxAffected: 1 })
            .run();

        if (affected === 0) throw new ProcessError('product.soldOut', { status: 409, message: 'Sold out.' });
    },
});
