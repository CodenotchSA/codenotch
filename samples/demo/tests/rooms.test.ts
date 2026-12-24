import { expect, test } from '@codenotch/sdk/testing';

test('a counter that exists lets its caller in, and any other refuses with a reason', async ({ env }) => {
    const joined = await env.start('JoinCounter', { input: { room: 'bar' }, user: 'anonymous' });
    expect(joined.response).toMatchObject({ status: 200, room: { type: 'Counter', id: 'bar' } });

    const refused = await env.start('JoinCounter', { input: { room: 'cellar' }, user: 'anonymous' });
    expect(refused.response).toMatchObject({ status: 404, body: { error: "There is no counter 'cellar'" } });
});

test('the lounge and the call lobby let in whoever is signed in, and no visitor', async ({ env }) => {
    const customer = await env.user({ name: 'Alan Turing', group: 'external' });
    const colleague = await env.user({ name: 'Grace Hopper' });

    for (const [process, type] of [['JoinLounge', 'Lounge'], ['JoinCallLobby', 'CallLobby']]) {
        for (const user of [customer, colleague]) {
            const joined = await env.start(process, { input: { room: 'main' }, user });
            expect(joined.response).toMatchObject({ status: 200, room: { type, id: 'main' } });
        }
        // The host refuses the start itself: no run exists
        const refused = await env.start(process, { input: { room: 'main' }, user: 'anonymous' });
        expect(refused.failure).toMatchObject({ code: 'process.startRefused', status: 401 });
    }
});

test('a served drink is told to everyone at the counter', async ({ env }) => {
    const run = await env.start('ServeDrink', { input: { counter: 'bar', drink: 'A cortado' } });

    await expect(run).toSucceed();
    expect(await run.sentRoomMessages('Counter')).toEqual([
        { type: 'Counter', room: 'bar', kind: 'served', payload: { drink: 'A cortado' } },
    ]);
});

test('a shape is kept for those who come later, until the board is cleared', async ({ env }) => {
    const shape = { Key: 'first', Color: 'blue', Points: '10,10 40,25', Text: null };

    const kept = await env.start('KeepShape', { input: shape, user: 'anonymous' });
    await expect(kept).toSucceed();
    expect(await env.table('shapes').rows()).toMatchObject([shape]);
    // The pages that are there hear of it at once
    expect(await kept.sentRoomMessages('Whiteboard')).toMatchObject([{ room: 'main', kind: 'kept', payload: shape }]);

    const cleared = await env.start('ClearWhiteboard', { input: {}, user: 'anonymous' });
    await expect(cleared).toSucceed();
    expect(await env.table('shapes').rows()).toEqual([]);
    expect(await cleared.sentRoomMessages('Whiteboard')).toMatchObject([{ room: 'main', kind: 'cleared' }]);
});
