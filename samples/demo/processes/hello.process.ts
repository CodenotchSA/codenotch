import { api, call, type Instant, process } from '@codenotch/process';

type Greeting = { message: string; startedAt: Instant; answeredAt: Instant };

// A wait is durable: stop the host during these three seconds, and the run goes on once it is back.
export const hello = process<Record<string, never>, Greeting>({
    id: 'Hello',
    description: 'Waits three seconds, then answers.',
    auth: { scope: 'public' },
    // A route, and call() to be started by its id: from the portal, an app or another process
    trigger: [api.get('/hello'), call()],
    run: async ctx => {
        const startedAt = ctx.now();
        await ctx.wait('PT3S');
        return { message: ctx.params.welcomeMessage, startedAt, answeredAt: ctx.now() };
    },
});
