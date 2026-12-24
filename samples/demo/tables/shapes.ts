import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** What is drawn on the whiteboard: a row for each line and each text. */
export const Shapes = defineEntity({
    name: 'shapes',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        // The name the page gives the shape when it starts it, before there is a row
        Key: p.string(),
        Color: p.enum(['red', 'orange', 'green', 'blue', 'violet']),
        // Where the pointer went, as SVG writes it: '120,80 121,84 125,90'
        Points: p.text(),
        // What is written at the first point. A line has none
        Text: p.string().nullable(),
    },
});

export type IShapes = InferEntity<typeof Shapes>;
