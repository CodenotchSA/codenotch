import { expect, test } from '@codenotch/sdk/testing';

test.beforeEach(({ env }) => env.reset());

test('each route lets in the people it names', async ({ env }) => {
    const admin = await env.user({ name: 'Ada Lovelace', email: 'ada@example.com', roles: ['Admin'] });
    const colleague = await env.user({ name: 'Grace Hopper' });
    const customer = await env.user({ name: 'Alan Turing', group: 'external' });

    const ask = async (process: string, user: typeof admin | 'anonymous') =>
        (await env.start(process, { input: {}, user })).response?.status;

    for (const user of ['anonymous' as const, customer, colleague, admin]) expect(await ask('ReadHours', user)).toBe(200);

    expect(await ask('ReadCard', 'anonymous')).toBe(401);
    for (const user of [customer, colleague, admin]) expect(await ask('ReadCard', user)).toBe(200);

    expect(await ask('ReadTill', 'anonymous')).toBe(401);
    for (const user of [customer, colleague]) expect(await ask('ReadTill', user)).toBe(403);
    expect((await env.start('ReadTill', { input: {}, user: admin })).output).toEqual({ answer: 'The till, opened by ada@example.com' });
});

test('a discount waits for the person who decides', async ({ env }) => {
    const run = await env.start('AskDiscount', { input: { customer: 'Ada', percent: 20, decider: 'link' } });
    expect(run.response).toMatchObject({ status: 202, body: { taskUrl: expect.stringContaining('/task-links/') } });

    // Nobody has answered: a day later, the run still waits
    await env.advance('P1D');
    expect(await env.table('discounts').rows()).toMatchObject([{ Customer: 'Ada', Percent: 20, Status: 'asked' }]);

    const [task] = await run.activityCalls('userTask.create');
    await env.userTask(task.id as string).complete({ decision: 'granted', comment: 'A regular' });

    expect(await run.state()).toBe('SUCCESS');
    expect(await env.table('discounts').rows()).toMatchObject([{ Status: 'granted', Comment: 'A regular' }]);
});

test('a discount asked to the administrators goes to their role', async ({ env }) => {
    const run = await env.start('AskDiscount', { input: { customer: 'Grace', percent: 10, decider: 'admin' } });

    const [task] = await run.activityCalls('userTask.create');
    expect(task).toMatchObject({ title: '10 % off for Grace?', assign: { role: 'Admin' } });

    // A comment is not required
    const admin = await env.user({ roles: ['Admin'] });
    await env.userTask(task.id as string).complete({ decision: 'refused' }, admin);
    expect(await env.table('discounts').rows()).toMatchObject([{ Status: 'refused', Comment: null }]);
});

test('the team is listed with the roles of each', async ({ env }) => {
    const admin = await env.user({ name: 'Ada Lovelace', email: 'ada@example.com', roles: ['Admin'] });
    await env.user({ name: 'Alan Turing', email: 'alan@example.com', group: 'external' });

    const { output } = await env.start('ListTeam', { input: {}, user: admin });
    expect(output).toMatchObject({
        granted: true,
        members: expect.arrayContaining([
            { name: 'Ada Lovelace', email: 'ada@example.com', internal: true, roles: ['Admin'] },
            { name: 'Alan Turing', email: 'alan@example.com', internal: false, roles: [] },
        ]),
    });
});

test('whoever asks is told that their coffee is ready', async ({ env }) => {
    const customer = await env.user({ name: 'Alan Turing', group: 'external' });
    const run = await env.start('AnnounceOrder', { input: {}, user: customer });
    await env.advance({ seconds: 5 });

    const [push] = await run.activityCalls('webPush.send');
    expect(push).toMatchObject({ user: customer.id, app: 'features', title: 'Your coffee is ready', url: '#/notifications' });
    // No browser receives a notification in a test
    expect(run.output).toEqual({ sent: 0 });
});
