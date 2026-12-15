import { expect, test } from '@codenotch/sdk/testing';

test('the contact events endpoint answers with a stream of the contact.* signals', async ({ env }) => {
    const run = await env.start('ContactEvents', { input: {} });

    // The run is over at once; the host keeps the caller's response open on these refs
    expect(await run.state()).toBe('SUCCESS');
    expect(run.response).toMatchObject({ status: 200, signals: ['contact'] });
});
