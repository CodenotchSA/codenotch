import { api, process } from '@codenotch/process';

// Answers with a stream (Server-Sent Events) instead of a body: a page that lists the contacts
// reloads them when a signal comes, and never polls.
export const contactEvents = process<Record<string, never>, void>({
    id: 'ContactEvents',
    description: 'Streams every contact signal to the caller.',
    // Ephemeral: the run keeps no history, and is over as soon as the host holds the stream
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/contacts/events'),
    run: async ctx => {
        await ctx.streamSignals(['contact']);
    },
});
