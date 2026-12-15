import { api, Decimal, process, ProcessError } from '@codenotch/process';

const PRICE_OF_A_CUP = '0.40';

export const countCups = process<{ customer: string; cups: number }, void>({
    id: 'CountCups',
    description: 'Counts the cups made by the coffee machine of a customer.',
    auth: { scope: 'public' },
    trigger: api.post('/cups'),
    run: async (ctx, { customer, cups }) => {
        // The name 'cups' is declared nowhere. Each month starts from zero
        const { applied } = await ctx.meter('cups').add({ user: customer }, cups);

        // An administrator may have capped the month in the portal: past the cap, nothing is counted
        if (!applied) throw new ProcessError('cups.capped', { status: 429, message: 'The month is capped.' });
    },
});

type Bill = { customer: string | null; cups: number; toPay: string };

export const readBills = process<Record<string, never>, Bill[]>({
    id: 'ReadBills',
    description: 'Reads what each customer has to pay for the month under way.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/cups'),
    run: async ctx => {
        // A finished month never changes: a process that starts on the 1st reads { period: '2026-11' },
        // and sends the bills
        const { items } = await ctx.meter('cups').breakdown();
        return items.map(({ user, total }) => ({
            customer: user,
            cups: total,
            toPay: Decimal.from(PRICE_OF_A_CUP).times(total).toFixed(2),
        }));
    },
});
