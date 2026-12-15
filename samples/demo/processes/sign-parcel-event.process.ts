import { call, hash, process } from '@codenotch/process';
import type { ParcelEvent } from './parcel-webhook.process';

// Plays the carrier, for the page to have something to send. A real one signs on its own side.
export const signParcelEvent = process<ParcelEvent, { body: string; signature: string }>({
    id: 'SignParcelEvent',
    description: 'Signs an event, as the carrier does before it sends it.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, event) => {
        const body = JSON.stringify(event);
        return { body, signature: hash.hmacSha256(ctx.params.carrierKey, body) };
    },
});
