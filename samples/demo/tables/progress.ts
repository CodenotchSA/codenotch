import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** Progress rows written by the CrashRecovery process - one row per run. */
export const Progress = defineEntity({
    name: 'progress',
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
        /** The last step the run completed */
        Step: p.int(),
        /** How many steps the run will take */
        Total: p.int(),
        /** running | done */
        Status: p.string(),
    },
});

export type IProgress = InferEntity<typeof Progress>;
