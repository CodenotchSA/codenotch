import { expect, test } from '@codenotch/sdk/testing';
import { ORDERS, PRODUCTS } from '../data/coffee-shop';

type Product = { id: string; name: string; price: string; stock: number };

test.beforeEach(async ({ env }) => {
    await env.reset();
    await expect(await env.start('SeedCoffeeShop', { input: {} })).toSucceed();
});

test('a download answers with JSON, a file, a picture or a redirect', async ({ env }) => {
    const download = async (name: string) => (await env.start('Downloads', { input: { name } })).response;

    const json = await download('prices.json');
    expect(json).toMatchObject({ status: 200, body: expect.arrayContaining([{ name: 'Green tea', price: '7.80' }]) });

    const csv = await download('prices.csv');
    expect(csv?.headers?.['Content-Type']).toContain('text/csv');
    expect(csv).toMatchObject({ status: 200, text: expect.stringMatching(/^Name,Price\nDecaf beans,15\.20\n/) });

    const logo = await download('logo.png');
    expect(Array.from((logo as { bytes: Uint8Array }).bytes.slice(1, 4))).toEqual([...'PNG'].map(letter => letter.charCodeAt(0)));

    expect(await download('latest')).toMatchObject({ status: 302, headers: { Location: 'prices.json' } });
    expect(await download('secrets.txt')).toMatchObject({ status: 404 });
});

test('a webhook is accepted with the signature of its body, and no other', async ({ env }) => {
    const { body, signature } = (await env.start<{ body: string; signature: string }>(
        'SignParcelEvent', { input: { parcel: 'P-1', status: 'shipped' } })).output;

    const send = async (rawBody: string, headers: Record<string, string>) =>
        (await env.start('ParcelWebhook', { input: JSON.parse(rawBody), request: { headers, rawBody } })).response;

    expect(await send(body, { 'X-Signature': signature })).toMatchObject({ status: 200, body: { received: true } });
    expect(await send(body.replace('shipped', 'delivered'), { 'X-Signature': signature })).toMatchObject({ status: 401 });
    expect(await send(body, {})).toMatchObject({ status: 401, body: { code: 'webhook.refused' } });
});

test('an agent finds the products under a price, and orders them', async ({ env }) => {
    const tea = (await env.start<Product[]>('FindProducts', { input: { category: 'Tea', maxPrice: 8 } })).output;
    expect(tea).toEqual([{ id: PRODUCTS[2].Id, name: 'Green tea', price: '7.80', stock: 20 }]);

    const order = await env.start('AddOrder', { input: { customer: 'Ada', productIds: tea.map(({ id }) => id) } });
    expect(order.output).toEqual({ ordered: ['Green tea'] });
    expect(await env.table('orders').rows()).toHaveLength(ORDERS.length + 1);

    // Without arguments, every product
    expect((await env.start<Product[]>('FindProducts', { input: {} })).output).toHaveLength(PRODUCTS.length);
});

test('the barista answers with a tip', async ({ env }) => {
    expect((await env.start('AskBarista', { input: {} })).response)
        .toMatchObject({ status: 200, body: { tip: expect.any(String) } });
});
