import { call, process } from '@codenotch/process';

export const coffeeReady = process<{ phone: string }, void>({
    id: 'CoffeeReady',
    description: 'Tells a customer that their coffee is ready.',
    // Each message costs something: it is not open to everyone
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { phone }) => {
        // The number starts with its country: +41791234567.
        // A message that fails is not sent again by itself: the customer could receive it twice
        await ctx.sms().send({ to: phone, text: 'Your coffee is ready. See you at the counter!' });
    },
});
