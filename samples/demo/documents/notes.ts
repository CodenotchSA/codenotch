import { d, defineDocument, type InferDocument } from '@codenotch/orm';

/** Notes, each with a checklist when it needs one. Everyone reads them, only the processes write them. */
export const Notes = defineDocument({
    name: 'notes',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    // The shape every document fits. A write that breaks it is refused
    shape: {
        Title: d.string(),
        Content: d.string(),
        Checklist: d.array(d.object({ Text: d.string(), Done: d.boolean() })).nullable(),
    },
});

export type INote = InferDocument<typeof Notes>;
