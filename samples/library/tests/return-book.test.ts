import { expect, test, type TestEnv } from '@codenotch/sdk/testing';
import { ADA, DDIA, GRACE, lend, LIBRARIAN, openLoan, REFACTORING, stockShelf } from './fixtures';

type Returned = { loanId: string; bookId: string; returnedAt: string; late: boolean };

const ADA_LOAN = '10000000-0000-4000-8000-000000000001';

/** The shelf with Ada's loan out, seeded after the test pinned its clock when it pins one: a pinned clock comes first. */
const lendToAda = async (env: TestEnv): Promise<void> => {
    await stockShelf(env);
    await lend(env, openLoan(ADA_LOAN, DDIA, ADA, '2026-03-22'));
};

test('the borrower returns the book: the loan closes and the book is back on the shelf', async ({ env }) => {
    // Frozen: the instant of the return is compared exactly
    env.pinClock('2026-03-20T16:00:00Z', { freeze: true });
    await lendToAda(env);

    const run = await env.start<Returned>('ReturnBook', { input: { loanId: ADA_LOAN }, user: ADA });

    expect(run.output).toEqual({ loanId: ADA_LOAN, bookId: DDIA, returnedAt: '2026-03-20T16:00:00.000Z', late: false });
    expect(await env.table('Loans').get(ADA_LOAN)).not.toMatchObject({ ReturnedAt: null });
    expect(await env.table('Books').get(DDIA)).toMatchObject({ Available: true });
});

test('a book back after its due date is late', async ({ env }) => {
    env.pinClock('2026-03-23T08:00:00Z');
    await lendToAda(env);

    const run = await env.start<Returned>('ReturnBook', { input: { loanId: ADA_LOAN }, user: ADA });

    expect(run.output).toMatchObject({ late: true });
});

test('someone else\'s book is returned by a librarian only', async ({ env }) => {
    await lendToAda(env);

    const refused = await env.start('ReturnBook', { input: { loanId: ADA_LOAN }, user: GRACE });
    expect(refused.failure).toMatchObject({ code: 'loan.notYours', status: 403 });
    expect(await env.table('Books').get(DDIA)).toMatchObject({ Available: false });

    const librarian = await env.start('ReturnBook', { input: { loanId: ADA_LOAN }, user: LIBRARIAN });
    await expect(librarian).toSucceed();
    expect(await env.table('Books').get(DDIA)).toMatchObject({ Available: true });
});

test('a loan is returned once, and an unknown loan is a 404', async ({ env }) => {
    await lendToAda(env);
    await env.start('ReturnBook', { input: { loanId: ADA_LOAN }, user: ADA });

    const twice = await env.start('ReturnBook', { input: { loanId: ADA_LOAN }, user: ADA });
    expect(twice.failure).toMatchObject({ code: 'loan.returned', status: 409 });

    const unknown = await env.start('ReturnBook', { input: { loanId: '10000000-0000-4000-8000-0000000009ff' }, user: ADA });
    expect(unknown.failure).toMatchObject({ code: 'loan.unknown', status: 404 });
    expect(await env.table('Books').get(REFACTORING)).toMatchObject({ Available: true });
});
