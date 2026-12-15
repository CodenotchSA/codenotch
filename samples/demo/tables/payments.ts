import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** The mugs sold, and where the payment of each stands. */
export const Payments = defineEntity({
    name: 'payments',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        CreatedAt: p.createdAt(),
        /** The name the provider gives to the payment */
        PaymentRef: p.string(),
        /** pending | paid | canceled | refunded */
        Status: p.string(),
    },
});

export type IPayments = InferEntity<typeof Payments>;
