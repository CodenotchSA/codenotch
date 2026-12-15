import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** What happened to the subscriptions of the coffee club. */
export const ClubEvents = defineEntity({
    name: 'club_events',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        CreatedAt: p.createdAt(),
        /** 'subscription.activated', '.renewed', '.lapsed' or '.expired' */
        Type: p.string(),
    },
});

export type IClubEvents = InferEntity<typeof ClubEvents>;
