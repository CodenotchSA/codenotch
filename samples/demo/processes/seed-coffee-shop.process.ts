import { install, process } from '@codenotch/process';
import * as shop from '../data/coffee-shop';
import { Notes } from '../documents/notes';
import { Accounts, Entries } from '../tables/accounts';
import { Articles } from '../tables/articles';
import { OrderLines, Orders } from '../tables/orders';
import { Products } from '../tables/products';
import { Regulars } from '../tables/regulars';
import { Suppliers } from '../tables/suppliers';

export const seedCoffeeShop = process<Record<string, never>, void>({
    id: 'SeedCoffeeShop',
    description: 'Puts the rows of the data examples back at every install.',
    trigger: install(),
    run: async ctx => {
        const { data } = ctx;

        // One transaction. upsert() creates a row, or updates the one that has its id
        await data.exec([
            ...shop.PRODUCTS.map(({ Id, ...product }) => data.write(Products).upsert(Id, product)),
            ...shop.SUPPLIERS.map(({ Id, ...supplier }) => data.write(Suppliers).upsert(Id, supplier)),
            ...shop.ARTICLES.map(({ Id, ...article }) => data.write(Articles).upsert(Id, article)),
            ...shop.ORDERS.map(({ Id, ...order }) => data.write(Orders).upsert(Id, order)),
            ...shop.ACCOUNTS.map(({ Id, ...account }) => data.write(Accounts).upsert(Id, account)),
            ...shop.REGULARS.map(({ Id, ...regular }) => data.write(Regulars).upsert(Id, regular)),
        ]).run();

        // Then the rows that point to them. write() creates or updates one row, in a write of its own
        for (const { Id, ...line } of shop.ORDER_LINES) await ctx.table(OrderLines).write(Id, line);
        for (const { Id, ...entry } of shop.ENTRIES) await ctx.table(Entries).write(Id, entry);

        await ctx.doc(Notes).write('opening', shop.OPENING_NOTE);
    },
});
