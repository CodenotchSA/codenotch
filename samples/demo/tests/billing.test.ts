import { expect, test } from '@codenotch/sdk/testing';
import { ORDERS } from '../data/coffee-shop';

test.beforeEach(async ({ env }) => {
    await env.reset();
    await env.start('SeedCoffeeShop', { input: {} });
});

test('the welcome email has its subject, its page and its text', async ({ env }) => {
    const { output } = await env.start<{ subject: string; html: string; text: string }>('WriteWelcome', { input: { name: 'Ada <3' } });

    expect(output.subject).toBe('Welcome, Ada <3');
    expect(output.html).toContain('Welcome, Ada &lt;3');
    expect(output.text).toContain('Your first 2 coffees are on us.');
});

test('the invoice of an order is printed, kept, and answered', async ({ env }) => {
    const run = await env.start('PrintInvoice', { input: { id: ORDERS[0].Id } });

    const [printed] = await run.activityCalls('render.template');
    expect(printed).toMatchObject({ template: 'invoice-pdf', kind: 'pdf', user: 'Ada', tags: ['invoice'] });
    expect(printed.data).toMatchObject({
        customer: 'Ada',
        lines: expect.arrayContaining([{ product: 'Espresso beans', quantity: 2, amount: '29.00' }]),
        total: '61.00',
    });

    expect(run.response).toMatchObject({ status: 200, rendering: { filename: `invoice-${ORDERS[0].Id}.pdf` } });
});

test('an order nobody placed has no invoice', async ({ env }) => {
    const run = await env.start('PrintInvoice', { input: { id: '20000000-0000-4000-8000-00000000dead' } });
    expect(run.response?.status).toBe(404);
});

test('a card pays for the coffees it holds, and not for one more', async ({ env }) => {
    expect((await env.start('DrinkCoffee', { input: {} })).response?.status).toBe(402);

    expect((await env.start('BuyCoffees', { input: {} })).output).toEqual({ balance: 3 });
    for (const balance of [2, 1, 0]) expect((await env.start('DrinkCoffee', { input: {} })).output).toEqual({ balance });
    expect((await env.start('DrinkCoffee', { input: {} })).response?.status).toBe(402);

    const { output } = await env.start<{ balance: number; movements: unknown[] }>('ReadCoffeeCard', { input: {} });
    expect(output.balance).toBe(0);
    expect(output.movements).toHaveLength(4);
    expect(output.movements).toContainMatch({ kind: 'grant.purchased', amount: 3, balanceAfter: 3 });
});

test('each customer pays for their cups', async ({ env }) => {
    for (const [customer, cups] of [['Ada', 10], ['Grace', 5], ['Ada', 3]] as const)
        await expect(await env.start('CountCups', { input: { customer, cups } })).toSucceed();

    const { output } = await env.start<unknown[]>('ReadBills', { input: {} });
    expect(output).toHaveLength(2);
    expect(output).toContainMatch({ customer: 'Ada', cups: 13, toPay: '5.20' });
    expect(output).toContainMatch({ customer: 'Grace', cups: 5, toPay: '2.00' });
});

test('a subscription is joined, renewed and left, and each change is told', async ({ env }) => {
    const read = async () => (await env.start<{ state: string; paidUntil: string } | null>('ReadClub', { input: {} })).output;
    const told = async () => (await env.table('club_events').rows()).map(({ Type }) => Type).sort();
    expect(await read()).toBeNull();

    await env.start('JoinClub', { input: {} });
    const joined = await read();
    expect(joined?.state).toBe('active');

    // A minute more, after the one that is paid
    await env.start('JoinClub', { input: {} });
    expect(Date.parse((await read())!.paidUntil) - Date.parse(joined!.paidUntil)).toBe(60_000);

    // The clock of a test does not end a subscription: the test says that it has
    await env.subscriptionEvent.lapsed('coffee-club', { user: 'ada@example.com' });

    await env.start('LeaveClub', { input: {} });
    expect(await read()).toBeNull();
    await expect.poll(told).toEqual(['activated', 'expired', 'lapsed', 'renewed'].map(change => `subscription.${change}`));
});
