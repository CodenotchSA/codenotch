// The timer trigger under the test clock: env.pinClock pins the calendar, frozen so that the
// minute a digest ran at is known, the triggers re-arm from it, and each advanced hour fires
// the hourly digest exactly once. The runs it starts have no handle of their own — env.runs is
// how they are reached.
import { expect, test } from '@codenotch/sdk/testing';

test('the hourly digest fires once per advanced hour', async ({ env }) => {
    env.pinClock('2026-01-04T08:59:00Z', { freeze: true });
    await env.advance('PT1H');

    let digests = await env.runs('HourlyDigest');
    expect(digests).toHaveLength(1);
    expect(await digests[0].state()).toBe('SUCCESS');
    const digest = digests[0].output as { ranAt: string };
    expect(digest.ranAt).toContain('2026-01-04T09:59:00');

    await env.advance('PT1H');
    digests = await env.runs('HourlyDigest');
    expect(digests).toHaveLength(2);
});

test('env.user creates a real user in the throwaway environment', async ({ env }) => {
    await env.table('contacts').seed([]);
    const someone = await env.user({ roles: ['Admin'], name: 'Test Someone' });

    const run = await env.start('CreateContact', {
        input: { firstname: 'Ada', lastname: 'Lovelace' },
        user: someone,
    });

    expect(run.response).toMatchObject({ status: 201 });
});
