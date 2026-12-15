import { call, Decimal, process, ProcessError } from '@codenotch/process';
import { Products } from '../tables/products';

type Prices = { day: string; prices: { product: string; francs: string; converted: string }[] };

export const convertPrices = process<{ currency: 'EUR' | 'GBP' | 'USD' }, Prices>({
    id: 'ConvertPrices',
    description: 'Gives the prices of the shop in another currency, at the rate of the day.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { currency }) => {
        // A path and nothing else: the connector holds the address of the API, and its credential
        const answer = await ctx.http().fetch<{ date: string; rates: Record<string, number> }>(
            `/latest?base=CHF&symbols=${currency}`);

        // A refusal is an answer like any other: the process decides what it means
        if (!answer.ok)
            throw new ProcessError('rates.refused', { message: `The rates answered ${answer.status}.` });

        const { date, rates } = answer.json();
        const products = await ctx.table(Products).orderBy('Name', 'ASC').run();
        return {
            day: date,
            prices: products.map(({ Name, Price }) => ({
                product: Name,
                francs: Price,
                converted: Decimal.from(Price).times(rates[currency]).toFixed(2),
            })),
        };
    },
});
