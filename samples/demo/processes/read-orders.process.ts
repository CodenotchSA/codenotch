import { api, process } from '@codenotch/process';
import { OrderLines, Orders } from '../tables/orders';
import { Products } from '../tables/products';

type Line = { quantity: number; price: string; Product: { name: string } };
type Order = { id: string; customer: string; Lines: readonly Line[] };

export const readOrders = process<Record<string, never>, Order[]>({
    id: 'ReadOrders',
    description: 'Reads the orders, the last one first, with their lines and products.',
    auth: { scope: 'public' },
    trigger: api.get('/orders'),
    run: async ctx => ctx.table(Orders)
        // A relation is read by calling it: one query reads the three tables
        .select(order => ({
            id: order.Id,
            customer: order.Customer,
            Lines: order.Lines(OrderLines, lines => lines.select(line => ({
                quantity: line.Quantity,
                price: line.Price,
                Product: line.Product(Products, product => product.select(({ Name }) => ({ name: Name }))),
            }))),
        }))
        .orderBy('CreatedAt', 'DESC')
        .run(),
});
