import { mcp, process } from '@codenotch/process';
import { Products } from '../tables/products';

// An agent reads these comments: they describe the arguments of the tool
interface Wanted {
    /** The kind of product. All of them when absent */
    category?: 'Coffee' | 'Tea' | 'Equipment';
    /** The highest price, in francs */
    maxPrice?: number;
}

type Product = { id: string; name: string; price: string; stock: number };

export const findProducts = process<Wanted, Product[]>({
    id: 'FindProducts',
    description: 'Finds the products of the shop.',
    kind: 'ephemeral',
    // Who may start the process sees the tool, and nobody else
    auth: { scope: 'public' },
    trigger: mcp.tool('find_products', {
        description: 'Finds the products of the coffee shop, with their price and the pieces left. '
            + 'Use it before place_order, which takes the ids it returns.',
        // It changes nothing, so an agent may call it without asking
        effect: 'read',
    }),
    run: async (ctx, { category, maxPrice }) => {
        const all = ctx.table(Products);
        const some = category ? all.filter(product => product.Category.Equal(category)) : all;
        const found = maxPrice ? some.filter(product => product.Price.LessOrEqual(maxPrice)) : some;

        return found
            .select(({ Id, Name, Price, Stock }) => ({ id: Id, name: Name, price: Price, stock: Stock }))
            .orderBy('name', 'ASC')
            .run();
    },
});
