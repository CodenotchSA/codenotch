import { defineRoom, messages, process, room } from '@codenotch/process';

// What the pages write to each other in the lounge. No process runs for a message: the host
// checks it against these types and passes it on.
export type LoungeMessages = {
    // To everyone in the room
    say: { text: string };
    // To one member, which the page names when it sends
    whisper: { text: string };
};

export const Lounge = defineRoom({
    name: 'Lounge',
    // Each member sees who the others are: the name of the user they are signed in as
    presence: 'full',
    client: messages<LoungeMessages>(),
});

export const joinLounge = process({
    id: 'JoinLounge',
    description: 'Lets the people who are signed in into the lounge.',
    kind: 'ephemeral',
    // Whoever is signed in, a customer as well as a colleague. The host turns a visitor away
    // with a 401 before anything runs
    auth: { scope: 'external' },
    trigger: room(Lounge).join(),
    run: async (ctx, input) => {
        await ctx.room(Lounge, input.room).accept();
    },
});
