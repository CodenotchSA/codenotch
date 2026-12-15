import { call, process, type Json } from '@codenotch/process';
import { Notes, type INote } from '../documents/notes';

export const saveNote = process<{ id: string; note: Json }, void>({
    id: 'SaveNote',
    description: 'Writes a note.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { id, note }) => {
        // Anything is let in here, to see the store refuse what does not fit its shape
        await ctx.doc(Notes).write(id, note as INote);
    },
});

export const checkItem = process<{ id: string; item: number; done: boolean }, void>({
    id: 'CheckItem',
    description: 'Checks an item of the checklist of a note.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { id, item, done }) => {
        // write() replaces what is at the top of a document, patch() reaches inside
        await ctx.doc(Notes).patch(id, [{ op: 'replace', path: `/Checklist/${item}/Done`, value: done }]);
    },
});
