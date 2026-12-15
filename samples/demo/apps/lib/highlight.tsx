import type { ReactNode } from 'react';

// Enough TypeScript to make an example pleasant to read, and nothing to download
const TOKENS = new RegExp([
    /(?<comment>\/\/.*|\/\*[\s\S]*?\*\/)/,
    /(?<string>'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)/,
    /\b(?<keyword>import|export|from|type|interface|const|let|return|if|else|for|of|in|while|new|throw|try|catch|finally|async|await|void|true|false|null|undefined)\b/,
    /\b(?<number>\d[\d_.]*)\b/,
].map(token => token.source).join('|'), 'g');

const COLORS: Record<string, string> = {
    comment: 'text-code-comment italic',
    string: 'text-code-string',
    keyword: 'text-code-keyword font-medium',
    number: 'text-code-number',
};

export function highlight(code: string): ReactNode[] {
    const parts: ReactNode[] = [];
    let end = 0;
    for (const match of code.matchAll(TOKENS)) {
        const kind = Object.keys(COLORS).find(name => match.groups?.[name] !== undefined)!;
        parts.push(code.slice(end, match.index), <span key={match.index} className={COLORS[kind]}>{match[0]}</span>);
        end = match.index + match[0].length;
    }
    parts.push(code.slice(end));
    return parts;
}
