import { api, call, process, ProcessError, type EmailTemplatePayload } from '@codenotch/process';
import welcomeEmail from '../templates/welcome-email';

export const writeWelcome = process<{ name: string }, EmailTemplatePayload>({
    id: 'WriteWelcome',
    description: 'Writes the email a new customer receives.',
    auth: { scope: 'public' },
    trigger: api.post('/emails/welcome'),
    // TypeScript checks the data against what the template asks for
    run: async (ctx, { name }) => ctx.render.email(welcomeEmail, { name, coffees: 2 }),
});

export const sendWelcome = process<{ name: string }, { to: string }>({
    id: 'SendWelcome',
    description: 'Sends this email to the person who asks.',
    // Open to everyone, it would send emails for anyone
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { name }) => {
        const { email: to } = ctx.user;
        if (!to) throw new ProcessError('welcome.noAddress', { message: 'You have no address.' });

        // It leaves through the email connector of the project
        const mail = await ctx.render.email(welcomeEmail, { name, coffees: 2 });
        await mail.send({ to });
        return { to };
    },
});
