import type { Chapter } from '../catalog';

const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** 'waitSignal' is found by 'waitsignal' and by 'signal'. */
const partsOf = (word: string) => [word, ...word.split(/(?<=[a-z])(?=[A-Z])/)];

/**
 * The chapters, with only the features that hold every word of the query, or a word that starts
 * with it. All of them without a query.
 */
export function search(chapters: Chapter[], query: string): Chapter[] {
    const wanted = wordsOf(query.toLowerCase());

    return chapters
        .map(chapter => ({
            ...chapter,
            features: chapter.features.filter(({ title, text, process, tags }) => {
                const words = wordsOf([chapter.title, title, text, process ?? '', ...tags].join(' '))
                    .flatMap(partsOf)
                    .map(word => word.toLowerCase());
                return wanted.every(start => words.some(word => word.startsWith(start)));
            }),
        }))
        .filter(chapter => chapter.features.length > 0);
}
