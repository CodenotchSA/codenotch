import { api, process } from '@codenotch/process';

type NoInput = Record<string, never>;

// Who may start a process is part of its declaration, and the host checks it before anything runs:
// it answers 401 to a visitor who is not signed in, and 403 to someone without the right.

export const readHours = process<NoInput, { answer: string }>({
    id: 'ReadHours',
    description: 'Tells when the shop is open.',
    kind: 'ephemeral',
    // Anyone, signed in or not
    auth: { scope: 'public' },
    trigger: api.get('/shop/hours'),
    run: async () => ({ answer: 'Open from 7 to 18' }),
});

export const readCard = process<NoInput, { answer: string }>({
    id: 'ReadCard',
    description: 'Shows the loyalty card of whoever asks.',
    kind: 'ephemeral',
    // Whoever is signed in, a customer as well as a colleague
    auth: { scope: 'external' },
    trigger: api.get('/shop/card'),
    run: async ctx => ({ answer: `The card of ${ctx.user.name}` }),
});

export const readTill = process<NoInput, { answer: string }>({
    id: 'ReadTill',
    description: 'Opens the till, for an administrator of the shop.',
    kind: 'ephemeral',
    // The people of your organization who hold one of these roles on the project
    auth: { scope: 'internal', roles: ['Admin'] },
    trigger: api.get('/shop/till'),
    run: async ctx => ({ answer: `The till, opened by ${ctx.user.email}` }),
});
