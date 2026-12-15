import {
    api, process, subscriptionEvent, type SubscriptionEvent, type SubscriptionSnapshot,
} from '@codenotch/process';
import { ClubEvents } from '../tables/club-events';

type NoInput = Record<string, never>;

// The customer of this example. With a sign-in, it is { user: ctx.user.id }
const ADA = { user: 'ada@example.com' };

export const joinClub = process<NoInput, SubscriptionSnapshot>({
    id: 'JoinClub',
    description: 'Opens the coffee club to the customer for a minute, or for a minute more.',
    auth: { scope: 'public' },
    trigger: api.post('/club'),
    run: async ctx => {
        const club = ctx.subscription('coffee-club');

        // A shop takes the payment first, and counts in months
        const term = { period: { minutes: 1 } };
        return await club.isActive(ADA) ? club.extend(ADA, term) : club.activate(ADA, term);
    },
});

export const leaveClub = process<NoInput, void>({
    id: 'LeaveClub',
    description: 'Ends the subscription of the customer now.',
    auth: { scope: 'public' },
    trigger: api.post('/club/leave'),
    run: async ctx => {
        // With { atPeriodEnd: true }, it would run until the end of what is paid
        await ctx.subscription('coffee-club').cancel(ADA);
    },
});

export const readClub = process<NoInput, SubscriptionSnapshot | null>({
    id: 'ReadClub',
    description: 'Reads the subscription of the customer.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/club'),
    run: async ctx => ctx.subscription('coffee-club').get(ADA),
});

// The host keeps the time, and starts this process each time a subscription changes
export const recordClubEvent = process<SubscriptionEvent, void>({
    id: 'RecordClubEvent',
    description: 'Writes down what happens to the subscriptions of the club.',
    trigger: [
        subscriptionEvent.activated('coffee-club'),
        subscriptionEvent.renewed('coffee-club'),
        // The end of what is paid. A shop charges the next month here, then calls extend()
        subscriptionEvent.lapsed('coffee-club'),
        subscriptionEvent.expired('coffee-club'),
    ],
    run: async (ctx, { type }) => {
        await ctx.table(ClubEvents).write(ctx.uuid(), { Type: type });
    },
});
