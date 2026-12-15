import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** Public notice board: anyone may read it, only the project's processes and its admins write it. */
export const Announcements = defineEntity({
    name: 'announcements',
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
        Title: p.string(),
        Body: p.string(),
        /** ISO-8601 instant the notice was published at */
        PublishedAt: p.string(),
    },
});

export type IAnnouncements = InferEntity<typeof Announcements>;
