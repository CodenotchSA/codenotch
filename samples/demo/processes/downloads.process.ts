import { api, base64, NotFoundError, process } from '@codenotch/process';
import { LOGO } from '../data/logo';
import { Products } from '../tables/products';

export const downloads = process<{ name: string }, void>({
    id: 'Downloads',
    description: 'Answers with one of the files of the shop.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/downloads/{name}'),
    run: async (ctx, { name }) => {
        const readPrices = () => ctx.table(Products)
            .select(({ Name, Price }) => ({ name: Name, price: Price }))
            .orderBy('name', 'ASC')
            // A row always comes with its Id, unless one says no
            .includeIds(false)
            .run();

        switch (name) {
            // A value is answered as JSON
            case 'prices.json':
                return ctx.respond(200, await readPrices());

            // A text says what it is. With `download`, the browser saves it instead of showing it
            case 'prices.csv': {
                const lines = (await readPrices()).map(({ name, price }) => `${name},${price}`);
                return ctx.respond(200, {
                    text: ['Name,Price', ...lines].join('\n'),
                    contentType: 'text/csv',
                    filename: 'prices.csv',
                    download: true,
                });
            }

            // Bytes, such as a picture. Headers go with any answer
            case 'logo.png':
                return ctx.respond(200, { bytes: base64.decode(LOGO), contentType: 'image/png' },
                    { 'Cache-Control': 'public, max-age=3600' });

            // No body: the browser goes to the address of the header
            case 'latest':
                return ctx.respond(302, undefined, { Location: 'prices.json' });

            default:
                throw new NotFoundError(`The shop has no file '${name}'.`);
        }
    },
});
