import { api, process, ProcessError, type CreditMovement } from '@codenotch/process';

type NoInput = Record<string, never>;

// The customer of this example. With a sign-in, it is { user: ctx.user.id }
const ADA = { user: 'ada@example.com' };

export const buyCoffees = process<NoInput, { balance: number }>({
    id: 'BuyCoffees',
    description: 'Puts three coffees on the card of the customer.',
    auth: { scope: 'public' },
    trigger: api.post('/coffee-card'),
    run: async ctx => {
        // A shop does this once the money has arrived. The name 'coffees' is declared nowhere
        const { balance } = await ctx.credits('coffees').grant(ADA, 3, {
            kind: 'purchased',
            // The same reference never counts twice, whatever is tried again
            reference: ctx.instanceId,
        });
        return { balance };
    },
});

export const drinkCoffee = process<NoInput, { balance: number }>({
    id: 'DrinkCoffee',
    description: 'Takes one coffee from the card of the customer.',
    auth: { scope: 'public' },
    trigger: api.post('/coffee-card/drink'),
    run: async ctx => {
        const { applied, balance } = await ctx.credits('coffees').spend(ADA, 1, {
            reference: ctx.instanceId,
        });

        // A balance never goes below zero: the spend is refused, and nothing has moved
        if (!applied) throw new ProcessError('card.empty', { status: 402, message: 'The card is empty.' });
        return { balance };
    },
});

export const readCoffeeCard = process<NoInput, { balance: number; movements: CreditMovement[] }>({
    id: 'ReadCoffeeCard',
    description: 'Reads the card of the customer, with its last movements.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/coffee-card'),
    run: async ctx => {
        const card = ctx.credits('coffees');
        const { items } = await card.history(ADA, { limit: 6 });
        return { balance: await card.get(ADA), movements: items };
    },
});
