import { api, process } from '@codenotch/process';
import { Contacts } from '../tables/contacts';

type Search = { name?: string; welcomed?: boolean };
type Hit = { id: string; firstname: string; lastname: string; email: string | null };

export const searchContacts = process<Search, { count: number; contacts: Hit[] }>({
    id: 'SearchContacts',
    description: 'Searches the contacts by name.',
    auth: { scope: 'public' },
    // The query string arrives in the input, each value as its type: /contacts?name=Ada&welcomed=true
    trigger: api.get('/contacts'),
    run: async (ctx, input) => {
        const name = input.name?.trim();
        const all = ctx.table(Contacts);

        // The columns and their filters are typed. Nothing runs before run()
        const named = name ? all.filter(c => c.Firstname.Like(name).or(c.Lastname.Like(name))) : all;
        const found = input.welcomed ? named.filter(c => c.WelcomedAt.IsNotNull()) : named;

        const contacts = await found
            .select(c => ({ id: c.Id, firstname: c.Firstname, lastname: c.Lastname, email: c.Email }))
            .run();

        return { count: contacts.length, contacts };
    },
});
