import { expect, test } from '@codenotch/sdk/testing';

test('crash-recovery answers 202 and counts through its steps to done', async ({ env }) => {
    await env.table('progress').seed([]);

    const run = await env.start('CrashRecovery', {
        input: { steps: 3, intervalSeconds: 1 },
    });

    expect(run.response).toMatchObject({ status: 202 });

    // Two durable waits separate the three steps: crossing them is a clock move
    await env.advance({ seconds: 1 });
    await env.advance({ seconds: 1 });

    expect(await run.state()).toBe('SUCCESS');
    expect(run.output).toMatchObject({ steps: 3 });

    const rows = await env.table('progress').rows();
    expect(rows).toHaveLength(1);
    expect(rows).toContainMatch({ Step: 3, Total: 3, Status: 'done' });
});

test('mid-run the progress row shows how far the run got', async ({ env }) => {
    // Frozen: the run stays on each of its one-second waits until the test crosses it
    env.pinClock('2026-01-04T08:00:00Z', { freeze: true });
    await env.table('progress').seed([]);

    await env.start('CrashRecovery', { input: { steps: 3, intervalSeconds: 1 } });

    // Parked on the wait after step 1 — exactly the state a killed host relaunches into
    expect(await env.table('progress').rows()).toContainMatch({ Step: 1, Status: 'running' });

    await env.advance({ seconds: 1 });
    expect(await env.table('progress').rows()).toContainMatch({ Step: 2, Status: 'running' });
});
