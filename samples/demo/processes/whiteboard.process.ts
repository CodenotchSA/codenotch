import { call, defineRoom, messages, process, room } from '@codenotch/process';
import { Shapes, type IShapes } from '../tables/shapes';

/** A line or a text of the board: a row of the table, without its id. */
export type Shape = Omit<IShapes, 'Id'>;

// What the pages tell each other, many times a second: no process runs for it
export type PageMessages = {
    // Where the pointer of a member is, and the shape it is making. The shape is whole each time:
    // a page that missed a message, or has just come in, is right again at the next one
    pointer: { x: number; y: number; color: Shape['Color']; shape?: Shape };
};

// What the processes tell every page, once the table is written
export type ProcessMessages = {
    kept: Shape;
    cleared: {};
};

export const Whiteboard = defineRoom({
    name: 'Whiteboard',
    // Each member sees who the others are, by name for the ones who are signed in
    presence: 'full',
    client: messages<PageMessages>(),
    server: messages<ProcessMessages>(),
});

// The room the page joins: there is one board
const BOARD = 'main';

export const joinWhiteboard = process({
    id: 'JoinWhiteboard',
    description: 'Lets everyone at the whiteboard, signed in or not.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: room(Whiteboard).join(),
    run: async (ctx, input) => {
        await ctx.room(Whiteboard, input.room).accept();
    },
});

export const keepShape = process<Shape, void>({
    id: 'KeepShape',
    description: 'Keeps a finished shape, for those who come later.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, shape) => {
        // A room stores nothing: what must last goes to a table first, then to those who are there
        await ctx.table(Shapes).write(ctx.uuid(), shape);
        await ctx.room(Whiteboard, BOARD).send('kept', shape);
    },
});

export const clearWhiteboard = process<Record<string, never>, void>({
    id: 'ClearWhiteboard',
    description: 'Wipes the whiteboard, for everyone.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        await ctx.data.query(Shapes).delete({ maxAffected: '*' }).run();
        await ctx.room(Whiteboard, BOARD).send('cleared', {});
    },
});
