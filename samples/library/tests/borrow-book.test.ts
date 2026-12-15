import { expect, test } from '@codenotch/sdk/testing';
import { ADA, DDIA, GRACE, lend, MYTHICAL, openLoan, REFACTORING, stockShelf } from './fixtures';

type Borrowed = { loanId: string; bookId: string; title: string; dueOn: string };

// Each test stocks the shelf itself: a pinned clock is the first call of a test, before any seed

test('a member borrows a book: off the shelf, due back three weeks later', async ({ env }) => {
    env.pinClock('2026-03-02T09:30:00Z');
    await stockShelf(env);

    const run = await env.start<Borrowed>('BorrowBook', { input: { bookId: REFACTORING }, user: ADA });

    await expect(run).toSucceed();
    const borrowed = run.output;
    expect(borrowed).toMatchObject({ bookId: REFACTORING, title: 'Refactoring', dueOn: '2026-03-23' });
    expect(await env.table('Books').get(REFACTORING)).toMatchObject({ Available: false });
    expect(await env.table('Loans').get(borrowed.loanId)).toMatchObject({
        BookId: REFACTORING, BorrowerId: ADA.id, BorrowerName: 'Ada Lovelace', ReturnedAt: null, Overdue: false,
    });
});

test('the loan lasts the loanDays of the deployment', async ({ env }) => {
    env.pinClock('2026-03-02T09:30:00Z');
    await stockShelf(env);

    const run = await env.start<Borrowed>('BorrowBook', { input: { bookId: DDIA }, user: ADA, params: { loanDays: 7 } });

    expect(run.output.dueOn).toBe('2026-03-09');
});

test('a book on loan cannot be borrowed again', async ({ env }) => {
    await stockShelf(env);
    await env.start('BorrowBook', { input: { bookId: REFACTORING }, user: GRACE });

    const run = await env.start('BorrowBook', { input: { bookId: REFACTORING }, user: ADA });

    expect(run.failure).toMatchObject({ code: 'book.onLoan', status: 409 });
    expect(await env.table('Loans').rows()).toHaveLength(1);
});

test('an unknown book is a 404', async ({ env }) => {
    await stockShelf(env);

    const unknown = await env.start('BorrowBook', { input: { bookId: '0b000000-0000-4000-8000-0000000009ff' }, user: ADA });
    expect(unknown.failure).toMatchObject({ code: 'book.unknown', status: 404 });

    const malformed = await env.start('BorrowBook', { input: { bookId: 'not-an-id' }, user: ADA });
    expect(malformed.failure).toMatchObject({ code: 'book.unknown', status: 404 });
});

test('a member with an overdue book borrows nothing more until it is back', async ({ env }) => {
    await stockShelf(env);
    await lend(env, openLoan('10000000-0000-4000-8000-000000000001', DDIA, ADA, '2026-02-01', { Overdue: true }));

    const refused = await env.start('BorrowBook', { input: { bookId: MYTHICAL }, user: ADA });
    expect(refused.failure).toMatchObject({ code: 'loan.overdue', status: 409 });
    expect(await env.table('Books').get(MYTHICAL)).toMatchObject({ Available: true });

    // Somebody else still borrows it
    const other = await env.start('BorrowBook', { input: { bookId: MYTHICAL }, user: GRACE });
    await expect(other).toSucceed();
});
