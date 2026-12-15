import { expect, test } from '@codenotch/sdk/testing';

test('creating a contact answers 201, stores the row and broadcasts the signal', async ({ env }) => {
    await env.table('contacts').seed([]);

    const run = await env.start('CreateContact', {
        input: { firstname: 'Ada', lastname: 'Lovelace', email: 'ada@example.test' },
    });

    expect(run.response).toMatchObject({ status: 201 });

    const rows = await env.table('contacts').rows();
    expect(rows).toHaveLength(1);
    expect(rows).toContainMatch({ Firstname: 'Ada', Lastname: 'Lovelace', Email: 'ada@example.test' });

    expect(await run.sentSignals('contact.created.*')).toHaveLength(1);
});

test('a contact without a lastname is refused and nothing is stored', async ({ env }) => {
    await env.table('contacts').seed([]);

    const run = await env.start('CreateContact', { input: { firstname: 'Ada' } });

    expect(run.response).toMatchObject({ status: 400, body: { code: 'process.invalidInput' } });
    expect(await env.table('contacts').rows()).toHaveLength(0);
});

test('reading a seeded contact returns it', async ({ env }) => {
    await env.table('contacts').seed([
        { Id: 'f8b0a1e2-0c3d-4e5f-8a9b-0c1d2e3f4a5b', Firstname: 'Grace', Lastname: 'Hopper', Email: null },
    ]);

    const run = await env.start('GetContact', {
        input: { id: 'f8b0a1e2-0c3d-4e5f-8a9b-0c1d2e3f4a5b' },
    });

    expect(run.output).toMatchObject({ firstname: 'Grace', lastname: 'Hopper', welcomedAt: null });
});

test('reading a contact that does not exist fails the process', async ({ env }) => {
    await env.table('contacts').seed([]);

    const run = await env.start('GetContact', {
        input: { id: 'd0000000-0000-4000-8000-000000000000' },
    });

    expect(await run.state()).toBe('ERROR');
    expect(run.failure).toMatchObject({ name: 'NotFoundError' });
});

test('the write of a created contact is what the process sent, as the journal records it', async ({ env }) => {
    await env.table('contacts').seed([]);

    const run = await env.start('CreateContact', {
        input: { firstname: 'Ada', lastname: 'Lovelace' },
    });

    // The table is real, and the step the process took is journaled with its arguments
    expect(run.response).toMatchObject({ status: 201 });
    const writes = await run.activityCalls('table.write');
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ table: 'contacts', data: { Firstname: 'Ada', Lastname: 'Lovelace' } });
    expect(await env.table('contacts').rows()).toHaveLength(1);
});

test('the follow-up welcomes a contact when the created signal arrives', async ({ env }) => {
    const id = 'a1b2c3d4-e5f6-4708-9a0b-1c2d3e4f5a6b';
    await env.table('contacts').seed([
        { Id: id, Firstname: 'Ada', Lastname: 'Lovelace', Email: null, WelcomedAt: null },
    ]);

    // The follow-up subscribes to 'contact.created' and so receives the more specific ref
    await env.sendSignal('contact.created.' + id, { id: id, firstname: 'Ada' });

    // It parks on a one-second wait before stamping the row
    await env.advance({ seconds: 1 });

    expect(await env.table('contacts').rows()).toContainMatch({ Id: id, Firstname: 'Ada' });
    const welcomed = (await env.table('contacts').rows())[0].WelcomedAt;
    expect(welcomed).toBeDefined();
});

// The seeded rows the two search tests query
const searchable = [
    {
        Id: 'b1000000-0000-4000-8000-000000000001',
        Firstname: 'Ada', Lastname: 'Lovelace', Email: 'ada@example.test', WelcomedAt: null,
    },
    {
        Id: 'b1000000-0000-4000-8000-000000000002',
        Firstname: 'Grace', Lastname: 'Hopper', Email: null, WelcomedAt: '2026-01-01T00:00:00Z',
    },
];

test('searching contacts filters and projects on the declared columns', async ({ env }) => {
    await env.table('contacts').seed(searchable);

    const run = await env.start<{ count: number; contacts: { firstname: string; lastname: string; email: string | null }[] }>(
        'SearchContacts', { input: { name: 'Hopper' } });
    const output = run.output;

    expect(output).toMatchObject({ count: 1 });
    expect(output.contacts).toContainMatch({ firstname: 'Grace', lastname: 'Hopper', email: null });
});

test('the name and welcomed filters combine', async ({ env }) => {
    await env.table('contacts').seed(searchable);

    // Ada matches the name but was never welcomed, so both filters together find nobody
    const run = await env.start('SearchContacts', { input: { name: 'Ada', welcomed: true } });

    expect(run.output).toMatchObject({ count: 0 });
});
