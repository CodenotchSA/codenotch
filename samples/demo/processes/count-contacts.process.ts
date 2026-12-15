import { api, type Context, process } from '@codenotch/process';
import { Contacts } from '../tables/contacts';

type Count = { contacts: number };

const count = async (ctx: Context): Promise<Count> => {
    const [row] = await ctx.table(Contacts).select(c => ({ contacts: c.Count() })).run();
    return { contacts: row?.contacts ?? 0 };
};

// Runs once and writes no history: right for a read, which is simply asked again if the host stops
export const countContacts = process<Record<string, never>, Count>({
    id: 'CountContacts',
    description: 'Counts the contacts, without a history.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/contacts/count'),
    run: count,
});

// The same work with a history, to compare
export const countContactsDurable = process<Record<string, never>, Count>({
    id: 'CountContactsDurable',
    description: 'Counts the contacts, with a history.',
    auth: { scope: 'public' },
    trigger: api.get('/contacts/count/durable'),
    run: count,
});
