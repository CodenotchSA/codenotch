import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** What a coffee shop sells. Everyone reads it, only the processes write it. */
export const Products = defineEntity({
    name: 'products',
    // Every change of a row is told to who listens: the Restock process starts from it
    signals: true,
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        Name: p.string(),
        Category: p.enum(['Coffee', 'Tea', 'Equipment']),
        // An exact amount: a decimal is read and written as text, '4.50'
        Price: p.decimal(8, 2),
        Stock: p.int(),
        // Its photo, a file the host keeps: UploadProductPhoto sets it
        PhotoFileId: p.string().nullable(),
    },
});

export type IProducts = InferEntity<typeof Products>;
