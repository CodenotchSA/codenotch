import { api, process } from '@codenotch/process';

type Member = { name: string; email: string | null; internal: boolean; roles: string[] };

export const listTeam = process<Record<string, never>, { granted: boolean; members: Member[] }>({
    id: 'ListTeam',
    description: 'Lists the users of the organization, with their roles on this project.',
    kind: 'ephemeral',
    // The permission is the project's, whoever asks: the process says who may see the list
    auth: { scope: 'internal', roles: ['Admin'] },
    trigger: api.get('/team'),
    run: async ctx => {
        // Optional in the manifest: the project works without it, so the process asks first
        if (!await ctx.permissions.has('users.read')) return { granted: false, members: [] };

        const { items } = await ctx.users.search({ limit: 20 });
        const members = await Promise.all(items.map(async ({ id, firstname, lastname, email, internal }) => ({
            name: `${firstname ?? ''} ${lastname ?? ''}`.trim(),
            email,
            internal,
            // The roles of your own project need no permission
            roles: await ctx.users.getRoles(id),
        })));
        return { granted: true, members };
    },
});
