import { expect, test } from '@codenotch/sdk/testing';
import { forge, readPass } from '../apps/lib/pass';
import manifest from '../manifest.json';
import { CONNECTOR_PARAMETERS } from '../processes/missing-connectors.process';

// Every connector is bound to a fake of its kind: a provider of payments that takes no money, a
// repository, a bucket and a server of files kept in memory, messages that go nowhere. The HTTP API,
// the two models and the program of the host answer what the test says
test.beforeEach(async ({ env }) => {
    await env.reset();
    await env.start('SeedCoffeeShop', { input: {} });
});

test('a mug is paid for, then refunded', async ({ env }) => {
    const sale = await env.start<{ redirectUrl: string }>('SellMug', { input: {} });
    const [checkout] = await sale.activityCalls('payment.checkout');
    expect(checkout).toMatchObject({ amountMinor: 1800, successUrl: `${env.project.baseUrl}/features/#/payments` });

    const [pending] = await env.table('payments').rows();
    expect(pending).toMatchObject({ Status: 'pending' });
    expect(sale.output.redirectUrl).toContain(pending.PaymentRef);

    // What the provider answers once the buyer paid
    let status: 'paid' | 'refunded' = 'paid';
    env.payment().mock({
        get: () => ({ status, amountMinor: 1800, currency: 'chf', refundedMinor: 0 }),
        refund: () => {
            status = 'refunded';
            return { outcome: 'succeeded' };
        },
    });
    const paymentRef = String(pending.PaymentRef);
    await env.connectorEvent.payment.succeeded({ paymentRef, reference: String(pending.Id) });
    expect(await env.table('payments').rows()).toContainMatch({ Status: 'paid' });

    await expect(await env.start('RefundMug', { input: { id: pending.Id }, user: await env.user() })).toSucceed();
    expect(await env.table('payments').rows()).toContainMatch({ Status: 'refunded' });
});

test('the payment of another project is left alone', async ({ env }) => {
    await env.connectorEvent.payment.succeeded({ paymentRef: 'pay_elsewhere', reference: 'elsewhere' });

    const [run] = await env.runs('RecordPayment');
    await expect(run).toSucceed();
    expect(await env.table('payments').rows()).toEqual([]);
});

test('a recipe is committed under the name of who wrote it', async ({ env }) => {
    const ada = await env.user({ name: 'Ada Lovelace' });
    expect((await env.start('OpenRecipe', { input: {} })).output).toBeNull();

    await expect(await env.start('SaveRecipe', { input: { text: 'One espresso' }, user: ada })).toSucceed();

    expect((await env.start('OpenRecipe', { input: {} })).output).toMatchObject({
        text: 'One espresso',
        changes: [{ by: 'Ada Lovelace' }],
    });
});

test('a recipe changed since it was opened is not overwritten', async ({ env }) => {
    const [ada, grace] = [await env.user({ name: 'Ada Lovelace' }), await env.user({ name: 'Grace Hopper' })];
    const open = async () => (await env.start<{ text: string; version: string }>('OpenRecipe', { input: {} })).output;

    await env.start('SaveRecipe', { input: { text: 'One espresso' }, user: ada });
    const { version } = await open();
    await env.start('SaveRecipe', { input: { text: 'Two espressos', version }, user: grace });

    const refused = await env.start('SaveRecipe', { input: { text: 'Milk first', version }, user: ada });
    await expect(refused).toFail('recipe.changed');
    expect(refused.failure).toMatchObject({ message: 'Grace Hopper changed the recipe since you opened it.' });
    expect((await open()).text).toBe('Two espressos');
});

test('the prices of the day are shared, listed and downloaded', async ({ env }) => {
    await expect(await env.start('SharePrices', { input: {} })).toSucceed();

    const day = env.now().slice(0, 10);
    const { output } = await env.start<{ key: string }[]>('ListSharedPrices', { input: {} });
    expect(output).toHaveLength(1);
    expect(output[0].key).toBe(`prices/${day}.csv`);

    const { response } = await env.start('DownloadPrices', { input: { day } });
    expect(response).toMatchObject({ status: 200, object: { key: `prices/${day}.csv` } });
});

test('the prices are converted at the rate of the API, whose refusal is told', async ({ env }) => {
    env.http().mock({
        fetch: ({ path }) => path.endsWith('EUR')
            ? { body: { date: '2026-12-11', rates: { EUR: 1.0756 } } }
            : { status: 503 },
    });

    const { output } = await env.start<{ day: string; prices: unknown[] }>('ConvertPrices', { input: { currency: 'EUR' } });
    expect(output.day).toBe('2026-12-11');
    expect(output.prices).toContainMatch({ product: 'Moka pot', francs: '32.00', converted: '34.42' });

    await expect(await env.start('ConvertPrices', { input: { currency: 'USD' } })).toFail('rates.refused');
});

test('the model reads an order, among the products of the shop', async ({ env }) => {
    const user = await env.user();
    const answer = { model: 'test', usage: { inputTokens: 1, outputTokens: 1 } };
    env.llm().mock({
        generate: ({ messages, schema }) => {
            expect(messages).toMatchObject([{ role: 'user', content: 'Two moka pots' }]);
            expect(JSON.stringify(schema)).toContain('"enum":["Espresso beans"');
            const data = { lines: [{ product: 'Moka pot', quantity: 2 }] };
            return { ...answer, text: JSON.stringify(data), stopReason: 'end', data };
        },
    });
    const run = await env.start('TakeOrder', { input: { message: 'Two moka pots' }, user });
    expect(run.output).toEqual({ lines: [{ product: 'Moka pot', quantity: 2 }] });

    env.llm().mock({ generate: () => ({ ...answer, text: '', stopReason: 'refusal' }) });
    await expect(await env.start('TakeOrder', { input: { message: 'Two moka pots' }, user })).toFail('order.unread');
});

test('the model searches the web, and the answer names the pages it read', async ({ env }) => {
    const user = await env.user();
    const sources = [{ url: 'https://coffee.example/ethiopia', title: 'Coffee in Ethiopia' }];
    env.llm().mock({
        generate: ({ webSearch }) => {
            expect(webSearch).toEqual({ maxUses: 3 });
            return {
                text: 'From October to January.', model: 'test', stopReason: 'end', citations: sources,
                usage: { inputTokens: 1, outputTokens: 1, toolUses: { webSearch: 1, webFetch: 0, codeExecution: 0 } },
            };
        },
    });

    const run = await env.start('SearchTheWeb', { input: { question: 'When is the coffee harvest in Ethiopia?' }, user });
    expect(run.output).toEqual({ answer: 'From October to January.', sources });
});

test('the process decides on what the model answers about a review', async ({ env }) => {
    const user = await env.user();
    const sort = async (unhappy: number, confidence: number) => {
        env.decision().mock({
            ask: () => ({
                answers: {
                    unhappy: { type: 'noul', noul: unhappy },
                    about: { type: 'choice', choice: 'service', confidence, probabilities: { coffee: 0, service: 1, place: 0 } },
                    urgency: { type: 'score', score: 1.6, confidence: 0.8, legend: {}, probabilities: {} },
                },
                model: 'test',
                usage: { inputTokens: 1, outputTokens: 1 },
            }),
        });
        return (await env.start<{ next: string }>('SortReview', { input: { review: 'I waited' }, user })).output.next;
    };

    expect(await sort(0.9, 0.8)).toBe('The shop calls the customer');
    expect(await sort(0.1, 0.8)).toBe('The shop says thank you');
    expect(await sort(0.9, 0.2)).toBe('Someone of the shop reads it');
});

test('the order of the day is left on the server of the supplier', async ({ env }) => {
    const run = await env.start('OrderSupplies', { input: {}, user: await env.user() });

    const day = env.now().slice(0, 10);
    expect(run.output).toMatchObject([{ path: `orders/${day}.csv`, isDirectory: false }]);
    const [{ body }] = await run.activityCalls('fileTransfer.upload');
    expect(String(body).split('\n').sort())
        .toEqual(['Decaf beans,12', 'Earl Grey,15', 'Hand grinder,16', 'Moka pot,14', 'Product,Quantity']);
});

test('the messages leave for the people they are for', async ({ env }) => {
    const user = await env.user({ name: 'Ada Lovelace', email: 'ada@example.com' });

    const mail = await env.start('SendWelcome', { input: { name: 'Ada' }, user });
    expect(mail.output).toEqual({ to: 'ada@example.com' });
    expect(await mail.activityCalls('email.send')).toMatchObject([{ message: { to: ['ada@example.com'], subject: 'Welcome, Ada' } }]);

    const text = await env.start('CoffeeReady', { input: { phone: '+41791234567' }, user });
    expect(await text.activityCalls('sms.send')).toMatchObject([{ to: '+41791234567' }]);
});

test('the team is told about the stock, and asks for it in the chat', async ({ env }) => {
    const told = await env.start<{ text: string }>('TellTeam', { input: {}, user: await env.user() });
    expect(told.output.text).toContain('Earl Grey (5 left)');

    await env.connectorEvent.chat.message({ text: ' Stock ', channel: 'C1' });
    await env.connectorEvent.chat.message({ text: 'Good morning', channel: 'C1' });

    const answers = [];
    for (const run of await env.runs('AnswerTeam')) answers.push(...await run.activityCalls('chat.send'));
    expect(answers).toMatchObject([{ channel: 'C1', text: told.output.text }]);
});

test('a pass is signed by the key that is published', async ({ env }) => {
    const { output: { pass } } = await env.start<{ pass: string }>('IssuePass', { input: {}, user: await env.user({ name: 'Ada' }) });
    const { output: { keys: [key] } } = await env.start<{ keys: JsonWebKey[] }>('ReadPassKey', { input: {} });

    expect((await readPass(pass, key)).claims).toMatchObject({ name: 'Ada' });
    expect((await readPass(pass, key)).valid).toBe(true);
    expect((await readPass(forge(pass, { name: 'Grace' }), key)).valid).toBe(false);
});

test('a program of the host sorts the products, and its failure is told', async ({ env }) => {
    const user = await env.user();
    let fails = false;
    env.command().mock({
        run: (args, { stdin }) => {
            expect(args).toEqual([]);
            return fails
                ? { exitCode: 2, stderr: 'sort: write failed\n' }
                : { stdout: stdin!.split('\n').filter(Boolean).sort().join('\r\n') + '\r\n' };
        },
    });

    const { output } = await env.start<{ names: string[] }>('SortProducts', { input: {}, user });
    expect(output.names).toEqual(['Decaf beans', 'Earl Grey', 'Espresso beans', 'Green tea', 'Hand grinder', 'Moka pot']);

    fails = true;
    await expect(await env.start('SortProducts', { input: {}, user })).toFail('sorter.failed');
});

test('the connectors nobody bound are named, among all those of the manifest', async ({ env }) => {
    const declared = manifest.parameters.filter(({ type }) => type === 'connector').map(({ name }) => name);
    expect([...CONNECTOR_PARAMETERS].sort()).toEqual(declared.sort());

    const bound = await env.start<{ missing: string[] }>('MissingConnectors', { input: {} });
    expect(bound.output.missing).toEqual([]);

    await env.unbind('texts');
    await env.unbind('bucket');
    const unbound = await env.start<{ missing: string[] }>('MissingConnectors', { input: {} });
    expect(unbound.output.missing).toEqual(['bucket', 'texts']);
});

test('a connector nobody bound is named by the failure', async ({ env }) => {
    const user = await env.user({ email: 'ada@example.com' });
    const starts: [binding: string, process: string, input: object][] = [
        ['payments', 'SellMug', {}], ['recipes', 'OpenRecipe', {}], ['bucket', 'ListSharedPrices', {}],
        ['mail', 'SendWelcome', { name: 'Ada' }], ['rates', 'ConvertPrices', { currency: 'EUR' }],
        ['reader', 'TakeOrder', { message: 'A moka pot' }], ['reviews', 'SortReview', { review: 'Good' }],
        ['supplier', 'OrderSupplies', {}], ['texts', 'CoffeeReady', { phone: '+41791234567' }],
        ['team', 'TellTeam', {}], ['passKey', 'IssuePass', {}], ['sorter', 'SortProducts', {}],
    ];

    for (const [binding, process, input] of starts) {
        await env.unbind(binding);
        await expect(await env.start(process, { input, user })).toFail('connector.notBound');
    }
});
