import { api, process } from '@codenotch/process';
import { Articles } from '../tables/articles';

type Hit = { id: string; title: string; passage: string | null };

export const searchArticles = process<{ q?: string }, Hit[]>({
    id: 'SearchArticles',
    description: 'Searches the help pages by words.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/articles'),
    run: async (ctx, { q = '' }) => {
        const hits = await ctx.table(Articles)
            // Every word of the search. "a phrase", -without and one or another are understood too
            .filter(article => article.Body.Matches(q))
            .select(article => ({
                id: article.Id,
                title: article.Title,
                // Escaped for HTML, with the words found between <mark> and </mark>
                passage: article.Body.Highlight(q),
                rank: article.Body.Rank(q),
            }))
            .orderBy('rank', 'DESC')
            .limit(10)
            .run();

        return hits.map(({ id, title, passage }) => ({ id, title, passage }));
    },
});
