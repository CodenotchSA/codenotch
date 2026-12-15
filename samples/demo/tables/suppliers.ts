import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** What the suppliers grant the shop: for its staff, not for its customers. */
export const Suppliers = defineEntity({
    name: 'suppliers',
    accessPolicy: {
        // Nobody signed in, then someone signed in from outside your organization
        public: { read: 'none', create: 'none', update: 'none', delete: 'none' },
        external: { read: 'none', create: 'none', update: 'none', delete: 'none' },
        // Your organization, by role
        internal: {
            admin: { read: 'all', create: 'all', update: 'all', delete: 'all' },
            _other: { read: 'all', create: 'none', update: 'none', delete: 'none' },
        },
        // The processes of the other projects
        system: {},
    },
    properties: {
        Id: p.uuid().primary(),
        Name: p.string(),
        /** In percent */
        Discount: p.int(),
    },
});

export type ISuppliers = InferEntity<typeof Suppliers>;
