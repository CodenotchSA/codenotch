import { process, signal } from '@codenotch/process';
import { Contacts } from '../tables/contacts';

// Nothing calls this process: the signal of CreateContact starts it, and its data is the input.
export const contactFollowUp = process<{ id: string; firstname: string }, { welcomed: string }>({
    id: 'ContactFollowUp',
    description: 'Welcomes a new contact, started by its signal.',
    // retry: a start that fails is tried again
    trigger: signal('contact.created', { retry: { attempts: 5, interval: 'PT10S' } }),
    run: async (ctx, input) => {
        await ctx.wait('PT1S');

        // A write changes the columns it names and leaves the others as they are
        await ctx.table(Contacts).write(input.id, { WelcomedAt: ctx.now().toISOString() });

        ctx.log.info('contact welcomed', { id: input.id, firstname: input.firstname });
        return { welcomed: input.id };
    },
});
