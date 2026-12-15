import { call, type Instant, process, ProcessError } from '@codenotch/process';

const FILE = 'cappuccino.md';

type Change = { by: string; at: Instant; version: string };
type Recipe = { text: string; version: string; changes: Change[] };

export const openRecipe = process<Record<string, never>, Recipe | null>({
    id: 'OpenRecipe',
    description: 'Reads the recipe, its version and its last changes.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        const repository = ctx.git();
        try {
            // A version is the id of a commit
            const { body, commit: version } = await repository.read(FILE);
            const commits = await repository.log(FILE, { limit: 5 });
            return {
                text: body,
                version,
                changes: commits.map(({ author, date, commit }) => (
                    { by: author.name, at: date, version: commit }
                )),
            };
        }
        catch (error) {
            // Nobody has written the file yet
            if (error instanceof ProcessError && error.code === 'git.notFound') return null;
            throw error;
        }
    },
});

export const saveRecipe = process<{ text: string; version?: string }, void>({
    id: 'SaveRecipe',
    description: 'Commits the recipe, unless someone changed it in the meantime.',
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { text, version }) => {
        const repository = ctx.git();
        try {
            // The author of the commit is the person who started this run
            await repository.commit({
                message: 'Change the recipe',
                files: [{ path: FILE, body: text }],
                // The version the person had on their screen. Without it, the last one who saves wins
                base: version,
            });
        }
        catch (error) {
            if (!(error instanceof ProcessError) || error.code !== 'git.conflict' || !version) throw error;

            const [change] = await repository.changes({ since: version, paths: [FILE] });
            throw new ProcessError('recipe.changed', {
                message: `${change?.author.name ?? 'Someone'} changed the recipe since you opened it.`,
            });
        }
    },
});
