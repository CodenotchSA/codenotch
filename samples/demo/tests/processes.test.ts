import { expect, test, type TestEnv } from '@codenotch/sdk/testing';

// Frozen: nothing moves until a test advances the clock
const NOON = '2026-01-04T12:00:00Z';

test('a seat confirmed in time is taken', async ({ env }) => {
    env.pinClock(NOON, { freeze: true });
    const run = await env.start('HoldSeat', { input: { seat: 'a1' } });

    const confirm = await env.start('ConfirmSeat', { input: { seat: 'a1', name: 'Ada' } });
    expect(confirm.response).toMatchObject({ status: 200 });

    expect(run.output).toEqual({ confirmedBy: 'Ada' });
});

test('a seat nobody confirms is free again after ten seconds', async ({ env }) => {
    env.pinClock(NOON, { freeze: true });
    const run = await env.start('HoldSeat', { input: { seat: 'a2' } });

    // Another seat is not this one
    await env.start('ConfirmSeat', { input: { seat: 'a3', name: 'Ada' } });
    expect(await run.state()).toBe('WAITING');

    await env.advance('PT10S');
    expect(run.output).toEqual({ confirmedBy: null });
});

test('orders are prepared three at a time, and none takes more than four seconds', async ({ env }) => {
    const orders = ['1', '2', '3', '4', '5', '6'];
    const run = await env.start('PrepareOrders', { input: { orders } });
    for (let step = 0; step < 20 && await run.state() === 'WAITING'; step++) await env.advance('PT0.5S');

    const prepared = run.output as { order: string; late: boolean; startedAt: string; endedAt: string }[];
    expect(prepared.map(({ order }) => order)).toEqual(orders);

    const spans = prepared.map(({ late, startedAt, endedAt }) => ({ late, from: Date.parse(startedAt), to: Date.parse(endedAt) }));
    for (const { late, from, to } of spans) {
        if (late) expect(to - from).toBeGreaterThanOrEqual(4000);
        expect(spans.filter(other => other.from < to && other.to > from && other.from <= from).length).toBeLessThanOrEqual(3);
    }
});

test('every supplier is asked by a run of its own, and the lowest price comes first', async ({ env }) => {
    const run = await env.start('BestPrice', { input: {} });
    await env.advance('PT3S');

    const { offers } = run.output as { offers: { supplier: string; price: number }[] };
    expect(offers).toHaveLength(3);
    expect(offers[0].price).toBeLessThanOrEqual(offers[2].price);
    expect(await env.runs('AskSupplier')).toHaveLength(3);
});

const billOf = async (env: TestEnv, trip: string) =>
    (await env.table('trip_lines').rows()).filter(line => line.Trip === trip).map(line => line.Label as string).sort();

test('a full hotel undoes the flight and refunds the payment', async ({ env }) => {
    env.pinClock(NOON, { freeze: true });
    const run = await env.start('BookTrip', { input: { trip: 'lisbon', hotelIsFull: true } });
    expect(await billOf(env, 'lisbon')).toEqual(['Flight', 'Payment']);

    await env.advance('PT3S');
    await expect(run).toFail('trip.hotelFull');
    expect(await billOf(env, 'lisbon')).toEqual(['Payment', 'Refund']);
});

test('a trip that goes well undoes nothing', async ({ env }) => {
    const run = await env.start('BookTrip', { input: { trip: 'porto', hotelIsFull: false } });
    await env.advance('PT3S');

    await expect(run).toSucceed();
    expect(await billOf(env, 'porto')).toEqual(['Flight', 'Hotel', 'Payment']);
});

test('labels asked together are printed one after the other', async ({ env }) => {
    // On a clock that runs: the second start answers once the first label is printed
    const first = await env.start('PrintLabel', { input: { label: 'A' } });
    const second = await env.start('PrintLabel', { input: { label: 'B' } });
    await expect(second).toSucceed();

    const printedAt = (output: unknown) => Date.parse((output as { printedAt: string }).printedAt);
    expect(printedAt(second.output) - printedAt(first.output)).toBeGreaterThanOrEqual(2000);
    // Asked before the queue, not after it
    expect(Date.parse((second.output as { askedAt: string }).askedAt)).toBeLessThan(printedAt(first.output));
});

test('the activity draws the QR code with its npm package', async ({ env }) => {
    const run = await env.start('DrawQrCode', { input: { text: 'https://codenotch.com' } });

    expect((run.output as { svg: string }).svg).toContain('<svg');
});

test('the contacts are counted the same with and without a history', async ({ env }) => {
    await env.table('contacts').seed([
        { Id: 'c1000000-0000-4000-8000-000000000001', Firstname: 'Ada', Lastname: 'Lovelace' },
        { Id: 'c1000000-0000-4000-8000-000000000002', Firstname: 'Grace', Lastname: 'Hopper' },
    ]);

    const ephemeral = await env.start('CountContacts', { input: {} });
    const durable = await env.start('CountContactsDurable', { input: {} });

    expect(ephemeral.output).toEqual({ contacts: 2 });
    expect(durable.output).toEqual({ contacts: 2 });
});

test('one signal ends the two runs that wait for a new version', async ({ env }) => {
    const pinned = await env.start('KeepsItsCode', { input: { id: 'v1' } });
    const upgraded = await env.start('TakesNewCode', { input: { id: 'v1' } });

    await env.start('FinishRuns', { input: { id: 'v1' } });

    expect(pinned.output).toEqual({ answer: 'the first version' });
    expect(upgraded.output).toEqual({ answer: 'the first version' });
});
