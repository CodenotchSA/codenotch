import { api, call, type Json, process } from '@codenotch/process';

type NoInput = Record<string, never>;

export const issuePass = process<NoInput, { pass: string }>({
    id: 'IssuePass',
    description: 'Signs a pass for the person who asks, good for an hour.',
    auth: { scope: 'external' },
    trigger: call(),
    run: async ctx => {
        // The private key stays in the connector: the process sends what to sign, and gets a JWT back
        const pass = await ctx.signingKey().signJws({
            header: { typ: 'JWT' },
            payload: {
                sub: ctx.user.id,
                name: ctx.user.name,
                exp: Math.floor(ctx.now().plus({ hours: 1 }).epochMillis() / 1000),
            },
        });
        return { pass };
    },
});

// With the public key anyone can check a pass, and nobody can make one
export const readPassKey = process<NoInput, { keys: Record<string, Json>[] }>({
    id: 'ReadPassKey',
    description: 'Gives the public key of the passes, in the form the libraries expect.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/pass/keys'),
    run: async ctx => ({ keys: [(await ctx.signingKey().publicKey()).jwk] }),
});
