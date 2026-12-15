import { api, process } from '@codenotch/process';
import { OrderLines } from '../tables/orders';

type Sales = { category: string; units: number; revenue: number };

export const salesByCategory = process<{ minUnits?: number }, Sales[]>({
    id: 'SalesByCategory',
    description: 'Adds up the orders, per category of product.',
    auth: { scope: 'public' },
    // /sales?minUnits=3 arrives as the number its type declares, and minUnits=few answers 400
    trigger: api.get('/sales'),
    run: async (ctx, { minUnits = 0 }) => {
        const sales = await ctx.table(OrderLines)
            // The database adds up: beside a total, a plain value makes the groups
            .select(line => ({
                category: line.Product.Category,
                units: line.Quantity.Sum(),
                revenue: line.Price.Multiply(line.Quantity).Sum(),
            }))
            // A condition on a total keeps groups, where one on a column keeps rows
            .filter(line => line.Quantity.Sum().GreaterOrEqual(minUnits))
            .orderBy('revenue', 'DESC')
            .run();

        return sales as Sales[];
    },
});
