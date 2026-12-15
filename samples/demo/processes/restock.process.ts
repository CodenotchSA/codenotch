import { process, table, type RecordChange } from '@codenotch/process';
import { Products, type IProducts } from '../tables/products';

export const restock = process<RecordChange<IProducts>, void>({
    id: 'Restock',
    description: 'Orders a product again when there is little left.',
    // Started by each change of the table, whoever made it: the product declares `signals: true`
    trigger: table(Products),
    // One delivery at a time for a product: the next change is looked at once it is there
    concurrency: { key: change => change.recordId, onConflict: 'queue' },
    run: async (ctx, change) => {
        // The change says which fields, never their values
        if (change.op === 'deleted' || !change.fields.includes('Stock')) return;

        const product = await ctx.table(Products).require(change.recordId);
        // Its own write below starts it again, and that run ends here
        if (product.Stock > 3) return;

        await ctx.wait('PT3S');
        await ctx.table(Products).write(change.recordId, { Stock: 12 });
    },
});
