import { call, type ChatMessageEvent, connectorEvent, type Context, process } from '@codenotch/process';
import { Products } from '../tables/products';

async function readStock(ctx: Pick<Context, 'table'>) {
    const products = await ctx.table(Products).filter(product => product.Stock.LessThan(10)).run();
    return `Time to order: ${products.map(({ Name, Stock }) => `${Name} (${Stock} left)`).join(', ')}`;
}

export const tellTeam = process<Record<string, never>, { text: string }>({
    id: 'TellTeam',
    description: 'Tells the team which products are running out.',
    auth: { scope: 'internal' },
    trigger: call(),
    run: async ctx => {
        // The connector knows the channel of the team
        const text = await readStock(ctx);
        await ctx.chat().send(text);
        return { text };
    },
});

// A message of the chat starts this process. What the process writes itself does not start it again
export const answerTeam = process<ChatMessageEvent, void>({
    id: 'AnswerTeam',
    description: 'Answers someone of the team who writes "stock" in the chat.',
    trigger: connectorEvent.chat.message(),
    run: async (ctx, { payload: { text, channel } }) => {
        if (text.trim().toLowerCase() !== 'stock') return;

        // In the channel where the question came from
        await ctx.chat().send({ text: await readStock(ctx), channel });
    },
});
