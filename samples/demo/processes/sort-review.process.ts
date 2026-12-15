import { call, process } from '@codenotch/process';

type Sorted = { unhappy: number; about: string; sure: number; urgency: number; next: string };

export const sortReview = process<{ review: string }, Sorted>({
    id: 'SortReview',
    description: 'Decides what to do about the review of a customer.',
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { review }) => {
        // One call for all the questions. The model writes no text: an answer is a value, and how sure it is
        const { answers: { unhappy, about, urgency } } = await ctx.decision().ask({
            state: { review },
            questions: {
                unhappy: { type: 'noul', instructions: 'Is the customer unhappy?' },
                about: {
                    type: 'choice',
                    instructions: 'What is the review about?',
                    criteria: {
                        coffee: 'The drinks',
                        service: 'The staff and the wait',
                        place: 'The room and the music',
                    },
                },
                urgency: {
                    type: 'score',
                    instructions: 'How soon must the shop answer?',
                    criteria: ['No need to', 'This week', 'Today'],
                },
            },
        });

        // The model gives numbers, and the process decides: these limits are yours to set
        const next = about.confidence < 0.5 ? 'Someone of the shop reads it'
            : unhappy.noul > 0.7 ? 'The shop calls the customer'
            : 'The shop says thank you';

        return {
            unhappy: unhappy.noul,
            about: about.choice,
            sure: about.confidence,
            urgency: urgency.score,
            next,
        };
    },
});
