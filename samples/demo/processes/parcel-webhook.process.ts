import { api, hash, process, ProcessError } from '@codenotch/process';

export type ParcelEvent = { parcel: string; status: 'shipped' | 'delivered' };

export const parcelWebhook = process<ParcelEvent, { received: boolean }>({
    id: 'ParcelWebhook',
    description: 'Receives what the carrier tells about a parcel.',
    // Anyone can call the route: the signature says who does
    auth: { scope: 'public' },
    trigger: api.post('/hooks/parcels', { headers: ['X-Signature'], rawBody: true }),
    run: async (ctx, event) => {
        // The carrier signs the bytes it sends with a key that only the two of you know
        const { headers, rawBody } = ctx.request;
        const expected = hash.hmacSha256(ctx.params.carrierKey, rawBody!);

        // Takes as long wherever the two differ, so the time it takes helps nobody guess
        if (!hash.timingSafeEqual(expected, headers['x-signature'] ?? ''))
            throw new ProcessError('webhook.refused', { status: 401, message: 'Wrong signature.' });

        // Other processes take it from here, and the carrier has its answer at once
        await ctx.sendSignal(`parcel.${event.status}.${event.parcel}`, event);
        return { received: true };
    },
});
