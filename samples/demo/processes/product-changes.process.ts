import { api, process } from '@codenotch/process';
import { Products } from '../tables/products';

export const productChanges = process<Record<string, never>, void>({
    id: 'ProductChanges',
    description: 'Streams every change of the products to the caller.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/products/changes'),
    run: async ctx => {
        // A page reads the products again at each change, and never polls
        await ctx.table(Products).streamChanges();
    },
});
