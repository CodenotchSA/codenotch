import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** Demo contacts table. */
export const Contacts = defineEntity({
    name: 'contacts',
    accessPolicy: {
        internal: {
            admin: { read: 'all', update: 'all', delete: 'all', create: 'all' },
            dev: { read: 'all', update: 'all', delete: 'all', create: 'all' },
            _other: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        },
        public: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        external: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        system: {},
    },
    properties: {
        Id: p.uuid().primary(),
        Firstname: p.string(),
        Lastname: p.string(),
        Email: p.string().nullable(),
        /** Stamped by the ContactFollowUp process when the welcome ran */
        WelcomedAt: p.string().nullable(),
    },
});

export type IContacts = InferEntity<typeof Contacts>;
