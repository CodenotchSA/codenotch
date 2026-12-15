import { api, process } from '@codenotch/process';
import { Contacts } from '../tables/contacts';

type Contact = {
    id: string;
    firstname: string;
    lastname: string;
    email: string | null;
    welcomedAt: string | null;
};

export const getContact = process<{ id: string }, Contact>({
    id: 'GetContact',
    description: 'Reads one contact by its id.',
    auth: { scope: 'public' },
    // {id} arrives in the input. With :guid, any other text answers 404 and starts no run
    trigger: api.get('/contacts/{id:guid}'),
    run: async (ctx, input) => {
        // require() throws when there is no such row, which answers 404 by itself
        const contact = await ctx.table(Contacts).require(input.id);
        return {
            id: input.id,
            firstname: contact.Firstname,
            lastname: contact.Lastname,
            email: contact.Email,
            welcomedAt: contact.WelcomedAt,
        };
    },
});
