import { api, process } from '@codenotch/process';
import { Entries } from '../tables/accounts';

export const transfer = process<{ from: string; to: string }, void>({
    id: 'Transfer',
    description: 'Moves 50 from an account to another.',
    auth: { scope: 'public' },
    trigger: api.post('/transfers'),
    run: async (ctx, { from, to }) => {
        const entry = ctx.data.write(Entries);

        // One transaction: both entries are written, or none. When the second account does not
        // exist, the money has not left the first
        await ctx.data.exec([
            entry.insert({ AccountId: from, Amount: '-50.00' }),
            entry.insert({ AccountId: to, Amount: '50.00' }),
        ]).run();
    },
});

type Balance = { id: string; owner: string; balance: string };

export const readBalances = process<Record<string, never>, Balance[]>({
    id: 'ReadBalances',
    description: 'Reads the balance of every account.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/balances'),
    run: async ctx => {
        const balances = await ctx.table(Entries)
            .select(({ AccountId, Account, Amount }) => ({
                id: AccountId,
                owner: Account.Owner,
                balance: Amount.Sum(),
            }))
            .orderBy('owner', 'ASC')
            .run();
        return balances as Balance[];
    },
});
