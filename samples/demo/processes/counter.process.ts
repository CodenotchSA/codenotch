import { api, defineRoom, messages, process, room } from '@codenotch/process';

// A room is where the pages of the app and the processes exchange messages live. Its type says
// what goes through: the pages send `cheer` to each other, and no process runs for it; a process
// sends `served`. Nothing else gets in, and each payload is checked against its type.
export const Counter = defineRoom({
    name: 'Counter',
    // What the members learn of each other. 'connection': an id each, enough to list who is
    // there and to write to one of them. 'full' adds the name of a signed-in member
    presence: 'connection',
    client: messages<{ cheer: { emoji: string } }>(),
    server: messages<{ served: { drink: string } }>(),
});

const COUNTERS = ['bar', 'terrace'];

export const joinCounter = process({
    id: 'JoinCounter',
    description: 'Decides who joins a counter.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    // Runs each time a page joins a room of this type, and again when its connection comes back.
    // Its input is the id of the room the page asks for
    trigger: room(Counter).join(),
    run: async (ctx, input) => {
        // A run that ends without accepting lets nobody in. This one says why
        if (!COUNTERS.includes(input.room)) return ctx.respond(404, { error: `There is no counter '${input.room}'` });
        await ctx.room(Counter, input.room).accept();
    },
});

export const serveDrink = process<{ counter: string; drink: string }, void>({
    id: 'ServeDrink',
    description: 'Tells everyone at a counter that a drink is served.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.post('/counters/{counter}/drinks'),
    run: async (ctx, { counter, drink }) => {
        // Every page in the room receives it. Nothing is kept: a page that is away misses it
        await ctx.room(Counter, counter).send('served', { drink });
    },
});
