import { api, process } from '@codenotch/process';
import { Discounts } from '../tables/discounts';

interface DiscountRequest {
    customer: string;
    percent: number;
    /** Who decides: whoever has the link, or an administrator of the project */
    decider: 'link' | 'admin';
}

export const askDiscount = process<DiscountRequest, void>({
    id: 'AskDiscount',
    description: 'Asks a person whether a customer gets a discount, and waits for the answer.',
    auth: { scope: 'public' },
    trigger: api.post('/discounts'),
    run: async (ctx, { customer, percent, decider }) => {
        const task = await ctx.userTask({
            title: `${percent} % off for ${customer}?`,
            // To one person, it is { user: id }
            assign: decider === 'link' ? { public: true } : { role: 'Admin' },
            dueIn: { days: 2 },
            // Shown beside the form
            context: { customer, percent },
            form: {
                fields: [
                    {
                        key: 'decision',
                        type: 'select',
                        label: 'Decision',
                        required: true,
                        options: [
                            { value: 'granted', label: 'Grant it' },
                            { value: 'refused', label: 'Refuse it' },
                        ],
                    },
                    { key: 'comment', type: 'textarea', label: 'Comment', maxLength: 200 },
                ],
            },
        });

        const id = ctx.uuid();
        await ctx.table(Discounts).write(id, { Customer: customer, Percent: percent, Status: 'asked' });
        await ctx.respond(202, { id, taskUrl: task.sharePath ?? task.portalUrl });

        // The run waits here for the person, for minutes or for days. The form has checked the answer
        const { output } = await task.outcome;
        const { decision, comment } = output as { decision: 'granted' | 'refused'; comment?: string };
        await ctx.table(Discounts).write(id, { Status: decision, Comment: comment });
    },
});
