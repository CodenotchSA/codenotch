import { api, process } from '@codenotch/process';
import { Contacts } from '../tables/contacts';

// The input is checked against its type: a body without a lastname answers 400 and starts no run.
export const createContact = process<{ firstname: string; lastname: string; email?: string }, void>({
    id: 'CreateContact',
    description: 'Creates a contact, then tells whoever listens.',
    auth: { scope: 'public' },
    trigger: api.post('/contacts'),
    run: async (ctx, input) => {
        // ctx.uuid() gives the same id when the run is replayed, crypto.randomUUID() would not
        const id = ctx.uuid();
        await ctx.table(Contacts).write(id, {
            Firstname: input.firstname,
            Lastname: input.lastname,
            Email: input.email || null,
        });

        // Reaches every process and webhook that listens to 'contact.created', or to 'contact'
        await ctx.sendSignal(`contact.created.${id}`, { id, firstname: input.firstname });

        await ctx.respond(201, { id });
    },
});
