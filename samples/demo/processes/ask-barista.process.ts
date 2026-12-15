import { api, process } from '@codenotch/process';

const TIPS = [
    'Warm the cup before you pour.',
    'Grind the beans just before you brew.',
    'Let boiling water rest for thirty seconds.',
    'Clean the grinder once a week.',
];

export const askBarista = process<Record<string, never>, { tip: string }>({
    id: 'AskBarista',
    description: 'Gives a tip on coffee.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    // Three requests in any minute, for all the callers together. The next one answers 429, with
    // the seconds to wait in its Retry-After header, and starts no run
    trigger: api.get('/barista/tip', { rateLimit: { requests: 3, per: 'minute' } }),
    run: async ctx => ({ tip: TIPS[Math.floor(ctx.random() * TIPS.length)] }),
});
