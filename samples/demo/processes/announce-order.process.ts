import { call, process } from '@codenotch/process';

export const announceOrder = process<Record<string, never>, { sent: number }>({
    id: 'AnnounceOrder',
    description: 'Tells whoever starts it that their coffee is ready.',
    // Whoever is signed in: a notification goes to a person
    auth: { scope: 'external' },
    trigger: call(),
    run: async ctx => {
        // The time to look elsewhere, or to close the page
        await ctx.wait({ seconds: 5 });

        // Reaches every browser in which this person turned the notifications on
        const { sent } = await ctx.webPush.send({
            user: ctx.user.id,
            app: 'features',
            title: 'Your coffee is ready',
            body: 'It is waiting for you at the counter.',
            // Where a click takes the app
            url: '#/notifications',
        });
        return { sent };
    },
});
