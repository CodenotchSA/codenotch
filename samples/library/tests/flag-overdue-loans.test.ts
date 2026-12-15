import { expect, test, type TestEnv } from '@codenotch/sdk/testing';
import { ADA, DDIA, GRACE, lend, MYTHICAL, openLoan, REFACTORING, stockShelf } from './fixtures';

const LATE = '10000000-0000-4000-8000-000000000001';
const DUE_TODAY = '10000000-0000-4000-8000-000000000002';
const RETURNED_LATE = '10000000-0000-4000-8000-000000000003';

/** The shelf with three loans, seeded after the test pinned its clock: a pinned clock comes first. */
const lendThree = async (env: TestEnv): Promise<void> => {
    await stockShelf(env);
    await lend(env,
        openLoan(LATE, DDIA, ADA, '2026-03-09'),
        openLoan(DUE_TODAY, REFACTORING, GRACE, '2026-03-10'),
        openLoan(RETURNED_LATE, MYTHICAL, GRACE, '2026-03-01', { ReturnedAt: '2026-03-05T10:00:00Z' }));
};

// 07:00 in Zurich is 06:00 UTC in winter
test('at 07:00 in Zurich, the loans still out after their due date are flagged', async ({ env }) => {
    env.pinClock('2026-03-10T05:30:00Z');
    await lendThree(env);

    await env.advance('PT20M');
    expect(await env.runs('FlagOverdueLoans')).toHaveLength(0);

    await env.advance('PT20M');
    const runs = await env.runs('FlagOverdueLoans');
    expect(runs).toHaveLength(1);
    expect(runs[0].output).toEqual({ today: '2026-03-10', flagged: 1 });

    expect(await env.table('Loans').get(LATE)).toMatchObject({ Overdue: true });
    // Due today: kept until tonight. Returned: nothing to flag
    expect(await env.table('Loans').get(DUE_TODAY)).toMatchObject({ Overdue: false });
    expect(await env.table('Loans').get(RETURNED_LATE)).toMatchObject({ Overdue: false });
});

// 07:00 in Zurich is 05:00 UTC in summer
test('the morning follows Zurich\'s clock in summer, and flags each loan once', async ({ env }) => {
    env.pinClock('2026-04-01T04:30:00Z');
    await lendThree(env);

    await env.advance('PT1H');
    const runs = await env.runs('FlagOverdueLoans');
    expect(runs).toHaveLength(1);
    expect(runs[0].output).toEqual({ today: '2026-04-01', flagged: 2 });

    // The next morning finds nothing new
    await env.advance('P1D');
    const next = await env.runs('FlagOverdueLoans');
    expect(next).toHaveLength(2);
    expect(next[1].output).toEqual({ today: '2026-04-02', flagged: 0 });
});

// The same morning as the first test: each test sees the occurrence its own clock crosses
test('a flagged borrower is refused the next loan', async ({ env }) => {
    env.pinClock('2026-03-10T05:30:00Z');
    await lendThree(env);

    await env.advance('PT1H');
    expect(await env.table('Loans').get(LATE)).toMatchObject({ Overdue: true });

    // The Mythical Man-Month is back on the shelf
    const refused = await env.start('BorrowBook', { input: { bookId: MYTHICAL }, user: ADA });
    await expect(refused).toFail('loan.overdue');
});
