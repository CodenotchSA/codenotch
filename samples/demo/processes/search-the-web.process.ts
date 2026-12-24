import { call, process, ProcessError } from '@codenotch/process';

type Found = { answer: string; sources: { url: string; title?: string }[] };

export const searchTheWeb = process<{ question: string }, Found>({
    id: 'SearchTheWeb',
    description: 'Answers a question from what a model finds on the web, and names the pages.',
    // Each search costs something: it is not open to everyone
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { question }) => {
        const { text, citations, stopReason } = await ctx.llm().generate({
            system: 'You help the staff of a coffee shop. Answer in three sentences at most.',
            prompt: question,
            // The provider searches the web for the model, three times at most. The connector must
            // allow it: an administrator turns on its Web search setting, since each search is billed
            webSearch: { maxUses: 3 },
        });

        if (stopReason !== 'end')
            throw new ProcessError('answer.missing', { message: `The model gave no answer: ${stopReason}.` });
        // The pages the answer draws on, so that a person can check it
        return { answer: text, sources: citations ?? [] };
    },
});
