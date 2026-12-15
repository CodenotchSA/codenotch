import { expect, test } from '@codenotch/sdk/testing';
import { Notes } from '../documents/notes';

test('hello answers with the project parameter after its durable wait', async ({ env }) => {
    const run = await env.start('Hello', { input: {} });

    // The process is parked on a three-second wait: reaching it is a clock move, not a pause
    await env.advance({ seconds: 3 });

    expect(await run.state()).toBe('SUCCESS');
    expect(run.output).toMatchObject({ message: 'Hello from Codenotch' });
});

test('a parameter override changes the greeting', async ({ env }) => {
    const run = await env.start('Hello', {
        input: {},
        params: { welcomeMessage: 'Bonjour' },
    });

    await env.advance({ seconds: 3 });

    expect(run.output).toMatchObject({ message: 'Bonjour' });
});

test('documents are seeded and read back like table rows', async ({ env }) => {
    await env.doc(Notes).seed([
        { Id: 'note-1', Title: 'First', Content: 'hello' },
        { Id: 'note-2', Title: 'Second', Content: 'world' },
    ]);

    expect(await env.doc(Notes).rows()).toHaveLength(2);
    expect(await env.doc(Notes).get('note-1')).toMatchObject({ Title: 'First', Content: 'hello' });
});

test('seeding a store replaces what was there', async ({ env }) => {
    await env.doc(Notes).seed([{ Id: 'note-3', Title: 'Only', Content: 'one' }]);

    const notes = await env.doc(Notes).rows();
    expect(notes).toHaveLength(1);
    expect(notes).toContainMatch({ Id: 'note-3' });
});
