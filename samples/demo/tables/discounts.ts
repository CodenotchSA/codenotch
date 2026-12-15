import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** The discounts asked for, and what was decided. */
export const Discounts = defineEntity({
    name: 'discounts',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        Customer: p.string(),
        Percent: p.int(),
        /** asked | granted | refused */
        Status: p.string(),
        Comment: p.string().nullable(),
    },
});

export type IDiscounts = InferEntity<typeof Discounts>;
