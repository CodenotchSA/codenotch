import { defineEntity, p, type InferEntity } from '@codenotch/orm';

/** The help pages of the shop. */
export const Articles = defineEntity({
    name: 'articles',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        Title: p.string(),
        // Searched by words, as a search box does. The language is the one of the texts
        Body: p.text().searchable({ language: 'en' }),
    },
});

export type IArticles = InferEntity<typeof Articles>;
