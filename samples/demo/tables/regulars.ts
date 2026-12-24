import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** The regulars of the coffee shop. What the shop notes about them is decided while the app runs. */
export const Regulars = defineEntity({
    name: 'regulars',
    // The processes add columns to the table, without a deployment
    extensible: true,
    properties: {
        Id: p.uuid().primary(),
        Name: p.string(),
        UpdatedAt: p.updatedAt(),
    },
});

export type IRegulars = InferEntity<typeof Regulars>;
