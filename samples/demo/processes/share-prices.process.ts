import { api, call, process, type ObjectStorageItem } from '@codenotch/process';
import { Products } from '../tables/products';

type NoInput = Record<string, never>;

export const sharePrices = process<NoInput, void>({
    id: 'SharePrices',
    description: 'Puts the prices of the day in the bucket, where other systems read them.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        const products = await ctx.table(Products).orderBy('Name', 'ASC').run();
        const lines = products.map(({ Name, Price }) => `${Name},${Price}`);

        // The key of an object reads like a path. Writing to the same key replaces the object
        const day = ctx.now().toISOString().slice(0, 10);
        await ctx.objectStorage().put(`prices/${day}.csv`, ['Name,Price', ...lines].join('\n'), {
            contentType: 'text/csv',
        });
    },
});

export const listSharedPrices = process<NoInput, ObjectStorageItem[]>({
    id: 'ListSharedPrices',
    description: 'Lists the price lists of the bucket.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => ctx.objectStorage().list('prices/'),
});

export const downloadPrices = process<{ day: string }, void>({
    id: 'DownloadPrices',
    description: 'Answers with one price list of the bucket.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/prices/{day}'),
    run: async (ctx, { day }) => {
        // The host streams the object to the browser: the process never holds it, whatever its size
        await ctx.respond(200, {
            object: `prices/${day}.csv`,
            filename: `prices-${day}.csv`,
            download: true,
        });
    },
});
