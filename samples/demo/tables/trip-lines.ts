import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** The bill of a trip. Anyone reads it, only the BookTrip process writes it. */
export const TripLines = defineEntity({
    name: 'trip_lines',
    accessPolicy: {
        internal: {
            _other: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        },
        public: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        external: { read: 'all', update: 'none', delete: 'none', create: 'none' },
        system: {},
    },
    properties: {
        Id: p.uuid().primary(),
        /** The trip the line belongs to, as the caller named it */
        Trip: p.string(),
        Label: p.string(),
        Amount: p.int(),
    },
});

export type ITripLines = InferEntity<typeof TripLines>;
