import { expect, test } from '@codenotch/sdk/testing';
import { ACCOUNTS, ORDER_LINES, ORDERS, PRODUCTS, REGULARS } from '../data/coffee-shop';
import { Notes } from '../documents/notes';

const [ESPRESSO, DECAF] = PRODUCTS;
const [ADA, GRACE] = ACCOUNTS;
const NOBODY = 'd0000000-0000-4000-8000-000000000000';

test.beforeEach(async ({ env }) => {
    await env.reset();
    await expect(await env.start('SeedCoffeeShop', { input: {} })).toSucceed();
});

test('an install puts the rows of the shop back', async ({ env }) => {
    await env.table('products').write(ESPRESSO.Id, { Price: '99.00', Stock: 0 });
    await env.start('AddOrder', { input: { customer: 'Margaret', productIds: [DECAF.Id] } });

    await expect(await env.start('SeedCoffeeShop', { input: {} })).toSucceed();

    expect(await env.table('products').rows()).toHaveLength(PRODUCTS.length);
    expect(await env.table('products').get(ESPRESSO.Id)).toMatchObject({ Price: 14.5, Stock: 12 });
    // What was added since stays
    expect(await env.table('orders').rows()).toHaveLength(ORDERS.length + 1);
});

test('an order is written with its lines, and read with their products', async ({ env }) => {
    await expect(await env.start('AddOrder', { input: { customer: 'Margaret', productIds: [ESPRESSO.Id, DECAF.Id] } })).toSucceed();

    const orders = (await env.start<{ customer: string; Lines: { price: string; Product: { name: string } }[] }[]>(
        'ReadOrders', { input: {} })).output;

    // Each order once, with all its lines
    expect(orders).toHaveLength(ORDERS.length + 1);
    expect(orders.flatMap(({ Lines }) => Lines)).toHaveLength(ORDER_LINES.length + 2);
    expect(orders.find(({ customer }) => customer === 'Margaret')?.Lines).toContainMatch({ quantity: 1, price: '14.50', Product: { name: 'Espresso beans' } });
});

test('the sales add up per category, and a condition on a total keeps groups', async ({ env }) => {
    const all = await env.start('SalesByCategory', { input: {} });
    expect(all.output).toEqual([
        { category: 'Equipment', units: 2, revenue: 81.9 },
        { category: 'Coffee', units: 3, revenue: 44.2 },
        { category: 'Tea', units: 3, revenue: 23.4 },
    ]);

    const most = await env.start('SalesByCategory', { input: { minUnits: 3 } });
    expect(most.output).toHaveLength(2);
});

test('a transfer moves the money, or nothing when an account does not exist', async ({ env }) => {
    const balances = async () => (await env.start<{ balance: string }[]>('ReadBalances', { input: {} })).output.map(({ balance }) => balance);

    await expect(await env.start('Transfer', { input: { from: ADA.Id, to: GRACE.Id } })).toSucceed();
    expect(await balances()).toEqual(['450.00', '250.00']);

    const refused = await env.start('Transfer', { input: { from: ADA.Id, to: NOBODY } });
    expect(refused.response).toMatchObject({ status: 404 });
    expect(await balances()).toEqual(['450.00', '250.00']);
});

test('a raise changes the prices of a category, and its undo puts them back', async ({ env }) => {
    const raise = await env.start<{ transactionId: string; products: number }>('RaisePrices', { input: { category: 'Coffee' } });
    expect(raise.output.products).toBe(2);
    expect(await env.table('products').rows()).toContainMatch({ Name: 'Espresso beans', Price: 15.5 });
    expect(await env.table('products').rows()).toContainMatch({ Name: 'Green tea', Price: 7.8 });

    await expect(await env.start('UndoPrices', { input: { transactionId: raise.output.transactionId } })).toSucceed();
    expect(await env.table('products').rows()).toContainMatch({ Name: 'Espresso beans', Price: 14.5 });
});

test('a field is added to the regulars while the app runs, and its values are written, read and sorted by', async ({ env }) => {
    const [ada, grace] = REGULARS;
    type Read = { fields: { name: string; type: string }[]; regulars: { name: string; custom: Record<string, unknown> }[] };

    await expect(await env.start('AddField', { input: { name: 'Visits', type: 'number' } })).toSucceed();
    await expect(await env.start('SetField', { input: { id: ada.Id, name: 'Visits', value: '3' } })).toSucceed();
    await expect(await env.start('SetField', { input: { id: grace.Id, name: 'Visits', value: '12' } })).toSucceed();

    const { fields, regulars } = (await env.start<Read>('ReadRegulars', { input: { sortBy: 'Visits' } })).output;
    expect(fields).toEqual([{ name: 'Visits', type: 'number', label: null }]);
    // The most visits first, as numbers; a regular without a value has none in custom
    expect(regulars.filter(({ custom }) => 'Visits' in custom)).toEqual([
        { id: grace.Id, name: 'Grace', custom: { Visits: 12 } },
        { id: ada.Id, name: 'Ada', custom: { Visits: 3 } },
    ]);
    expect(regulars).toContainMatch({ name: 'Alan', custom: {} });

    // A value the type of the field does not read is refused, and nothing is written
    await expect(await env.start('SetField', { input: { id: ada.Id, name: 'Visits', value: 'often' } })).toFail('datastore.writeRejected');
});

test('a field is removed with its values, and put back with them', async ({ env }) => {
    const [ada] = REGULARS;
    type Read = { fields: { name: string }[]; regulars: { name: string; custom: Record<string, unknown> }[] };

    await expect(await env.start('AddField', { input: { name: 'Favourite', type: 'text' } })).toSucceed();
    await expect(await env.start('SetField', { input: { id: ada.Id, name: 'Favourite', value: 'Espresso' } })).toSucceed();

    const removed = await env.start<{ transactionId: string }>('RemoveField', { input: { name: 'Favourite' } });
    const without = (await env.start<Read>('ReadRegulars', { input: {} })).output;
    expect(without.fields).toEqual([]);
    expect(without.regulars).toContainMatch({ name: 'Ada', custom: {} });

    await expect(await env.start('RestoreField', { input: { transactionId: removed.output.transactionId } })).toSucceed();
    const back = (await env.start<Read>('ReadRegulars', { input: {} })).output;
    expect(back.fields).toEqual([{ name: 'Favourite', type: 'text', label: null }]);
    expect(back.regulars).toContainMatch({ name: 'Ada', custom: { Favourite: 'Espresso' } });
});

test('an item is checked inside the note, and a note that breaks the shape is refused', async ({ env }) => {
    await expect(await env.start('CheckItem', { input: { id: 'opening', item: 1, done: true } })).toSucceed();
    expect((await env.doc(Notes).get('opening'))?.Checklist?.map(({ Done }) => Done)).toEqual([true, true, false]);

    const refused = await env.start('SaveNote', { input: { id: 'opening', note: { Checklist: [{ Text: 'Open the door', Done: 'yes' }] } } });
    await expect(refused).toFail('datastore.writeRejected');
    expect((await env.doc(Notes).get('opening'))?.Checklist).toHaveLength(3);
});

test('a product with little left is restocked by the change itself', async ({ env }) => {
    // On a clock that runs: the changes of one product wait for each other
    await env.table('products').write(ESPRESSO.Id, { Stock: 4 });

    const bought = await env.start('BuyProduct', { input: { id: ESPRESSO.Id } });
    expect(bought.response).toMatchObject({ status: 200 });
    await env.advance('PT3S');

    await expect.poll(async () => (await env.table('products').get(ESPRESSO.Id))?.Stock, { timeout: 20_000 }).toBe(12);
});

test('the last piece is sold once', async ({ env }) => {
    await env.table('products').write(DECAF.Id, { Stock: 0 });

    const refused = await env.start('BuyProduct', { input: { id: DECAF.Id } });
    expect(refused.response).toMatchObject({ status: 409 });

    // The delivery it caused, over before the next test writes the product
    await env.advance('PT3S');
});

test('the help pages are found by their words, and the passage marks them', async ({ env }) => {
    const search = async (q: string) => (await env.start<{ title: string; passage: string }[]>('SearchArticles', { input: { q } })).output;

    const [hit, ...others] = await search('moka soap');
    expect(others).toHaveLength(0);
    expect(hit.title).toBe('Cleaning a moka pot');
    expect(hit.passage).toContain('<mark>soap</mark>');

    expect(await search('water -soap')).toHaveLength(1);
    expect(await search('')).toHaveLength(0);
});
