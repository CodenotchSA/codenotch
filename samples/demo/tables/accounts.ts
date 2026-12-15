import { defineEntity, p, type InferEntity } from '@codenotch/orm';

// Without an access policy, nobody but the processes of the project reads a table.

/** An account holds no balance: it is the sum of its entries. */
export const Accounts = defineEntity({
    name: 'accounts',
    properties: {
        Id: p.uuid().primary(),
        Owner: p.string(),
        Entries: () => p.hasMany(Entries, { belongsTo: 'Account', onDelete: 'cascade' }),
    },
});

/** Money that came in, or went out when the amount is negative. */
export const Entries = defineEntity({
    name: 'entries',
    properties: {
        Id: p.uuid().primary(),
        Amount: p.decimal(10, 2),
        Account: () => p.belongsTo(Accounts, { key: 'AccountId' }),
    },
});

export type IAccounts = InferEntity<typeof Accounts>;
export type IEntries = InferEntity<typeof Entries>;
