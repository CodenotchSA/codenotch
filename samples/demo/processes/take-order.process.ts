import { call, process, ProcessError } from '@codenotch/process';
import { Products } from '../tables/products';

type Order = { lines: { product: string; quantity: number }[] };

export const takeOrder = process<{ message: string }, Order>({
    id: 'TakeOrder',
    description: 'Reads the order a customer wrote in their own words.',
    // Each call costs something: it is not open to everyone
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { message }) => {
        const products = await ctx.table(Products).run();

        const { data, stopReason } = await ctx.llm().generate<Order>({
            system: 'A customer of a coffee shop writes to you. List what they order, and nothing else.',
            prompt: message,
            // The answer fits this schema, or the call fails: it names no product the shop does not sell
            schema: {
                type: 'object',
                required: ['lines'],
                properties: {
                    lines: {
                        type: 'array',
                        items: {
                            type: 'object',
                            required: ['product', 'quantity'],
                            properties: {
                                product: { type: 'string', enum: products.map(({ Name }) => Name) },
                                quantity: { type: 'integer' },
                            },
                        },
                    },
                },
            },
        });

        // A model may decline, or run out of room: there is no data then
        if (data === undefined)
            throw new ProcessError('order.unread', { message: `The model gave no order: ${stopReason}.` });
        return data;
    },
});
