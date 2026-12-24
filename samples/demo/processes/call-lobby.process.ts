import { defineRoom, messages, process, room } from '@codenotch/process';

// The video of a call goes from one browser to the other, never through the host. To connect,
// each browser first needs the description of the other: what it sends, and the addresses it can
// be reached at. That exchange is all the room carries, from one member to one other.
export type CallSignals = {
    // The description of the browser that calls
    offer: { sdp: string };
    // The description of the browser that answers
    answer: { sdp: string };
    // The call is declined, or over
    hangUp: {};
};

export const CallLobby = defineRoom({
    name: 'CallLobby',
    // Each member sees who the others are: whom there is to call
    presence: 'full',
    client: messages<CallSignals>(),
});

export const joinCallLobby = process({
    id: 'JoinCallLobby',
    description: 'Lets the people who are signed in see each other, and call.',
    kind: 'ephemeral',
    // Whoever is signed in. The host turns a visitor away with a 401 before anything runs
    auth: { scope: 'external' },
    trigger: room(CallLobby).join(),
    run: async (ctx, input) => {
        await ctx.room(CallLobby, input.room).accept();
    },
});
