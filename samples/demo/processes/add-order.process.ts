import { call, mcp, process } from '@codenotch/process';
import { refTempId } from '@codenotch/orm';
import { OrderLines, Orders } from '../tables/orders';
import { Products } from '../tables/products';

interface NewOrder {
    /** The name of the customer */
    customer: string;
    /** The ids of the products, one piece of each */
    productIds: string[];
}

export const addOrder = process<NewOrder, { ordered: string[] }>({
    id: 'AddOrder',
    description: 'Writes an order with one line per product.',
    auth: { scope: 'public' },
    // Two ways in, one process: the app calls it, and so does an agent
    trigger: [call(), mcp.tool('place_order', {
        description: 'Places an order at the coffee shop, and returns the names of what was ordered. '
            + 'Ask for the name of the customer when you do not know it.',
    })],
    run: async (ctx, { customer, productIds }) => {
        const products = await ctx.table(Products).filter(product => product.Id.In(productIds)).run();

        // One transaction. The order has no id yet: its lines name it by a temporary one
        await ctx.data.exec([
            ctx.data.write(Orders).insert({ Customer: customer }, { tempId: 'order' }),
            ...products.map(({ Id, Price }) => ctx.data.write(OrderLines)
                .insert({ OrderId: refTempId('order'), ProductId: Id, Quantity: 1, Price })),
        ]).run();

        return { ordered: products.map(({ Name }) => Name) };
    },
});
