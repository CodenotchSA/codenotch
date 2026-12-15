import { call, process } from '@codenotch/process';
import { askSupplier, type Offer } from './ask-supplier.process';

const SUPPLIERS = ['Northwind', 'Contoso', 'Fabrikam'];

export const bestPrice = process<Record<string, never>, { offers: Offer[] }>({
    id: 'BestPrice',
    description: 'Asks every supplier at once, and ranks their prices.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        // One run per supplier, each with its own history. An error of one would be thrown here
        const offers = await Promise.all(SUPPLIERS.map(supplier => ctx.call(askSupplier, { supplier })));
        return { offers: offers.sort((a, b) => a.price - b.price) };
    },
});
