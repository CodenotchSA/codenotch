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

test('a product photo is uploaded, checked by its bytes, and shown', async ({ env }) => {
    const id = PRODUCTS[0].Id;
    const upload = (photo: File) => env.start('UploadProductPhoto', { input: { id, photo } });

    // A text file that calls itself a PNG is refused, and nothing is kept of it
    const fake = await upload(new File(['not a picture'], 'mug.png', { type: 'image/png' }));
    await expect(fake).toFail('photo.notAPicture');
    expect(fake.response).toMatchObject({ status: 415 });

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const real = await upload(new File([png], 'mug.png', { type: 'image/png' }));
    await expect(real).toSucceed();
    const kept = real.output as { fileId: string };
    expect(kept).toMatchObject({ filename: 'mug.png', contentType: 'image/png', sizeBytes: 8 });

    const shown = await env.start('ProductPhoto', { input: { id } });
    expect(shown.response).toMatchObject({ status: 200, file: { fileId: kept.fileId } });
});

test('a new photo replaces one that is gone already', async ({ env }) => {
    const [product] = await env.table('products').rows();
    await env.table('products').write(product.Id, { PhotoFileId: '30000000-0000-4000-8000-000000000001' });

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploaded = await env.start('UploadProductPhoto', { input: { id: product.Id, photo: new File([png], 'mug.png', { type: 'image/png' }) } });

    await expect(uploaded).toSucceed();
});

test('a product photo is shared with a link that lasts an hour', async ({ env }) => {
    const id = PRODUCTS[0].Id;
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploaded = await env.start('UploadProductPhoto', { input: { id, photo: new File([png], 'mug.png', { type: 'image/png' }) } });
    await expect(uploaded).toSucceed();

    const before = Date.parse(env.now());
    const { link } = (await env.start<{ link: string }>('ShareProductPhoto', { input: { id } })).output;
    const after = Date.parse(env.now());

    // The link names the file, when it expires (in seconds) and no user, and its signature proves them
    const { pathname, searchParams } = new URL(link);
    expect(pathname).toBe(`/file-links/${(uploaded.output as { fileId: string }).fileId}`);
    expect(searchParams.has('user')).toBe(false);
    expect(searchParams.get('sig')).toBeTruthy();
    const expires = Number(searchParams.get('exp')) * 1000;
    expect(expires).toBeGreaterThan(before + 3_600_000 - 1000);
    expect(expires).toBeLessThanOrEqual(after + 3_600_000);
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
