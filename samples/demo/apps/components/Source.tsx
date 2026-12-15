import { useState } from 'react';
import { EXCERPTS } from '../lib/excerpts';
import { highlight } from '../lib/highlight';

// The files themselves, read when the app is built: what a page shows is the code that runs
const FILES = import.meta.glob<string>([
    './processes/*.ts', './activities/*.ts', './tables/*.ts', './documents/*.ts', './external/*.xml',
    './templates/*.tsx', './apps/i18n/*.csv', './apps/pages/*.tsx',
], { base: '../../', query: '?raw', import: 'default', eager: true });

/** The code behind a feature, one tab per file. */
export function Source({ files }: { files: string[] }) {
    const [file, setFile] = useState(files[0]);
    const [copied, setCopied] = useState(false);
    const code = (FILES[`./${file}`] ?? EXCERPTS[file] ?? '').replaceAll('\r\n', '\n').trim();

    const copy = async () => {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    return <section aria-label="Code" className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-2">
            {files.map(name => <button key={name} type="button" onClick={() => setFile(name)} aria-pressed={name === file}
                className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 px-3 py-2.5 font-mono text-xs transition ${name === file ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
                {name}
            </button>)}
            <button type="button" onClick={copy} className="ml-auto cursor-pointer px-3 py-2 text-xs font-medium text-accent hover:text-accent-strong">
                {copied ? 'Copied' : 'Copy'}
            </button>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed"><code>{file.endsWith('.csv') ? code : highlight(code)}</code></pre>
    </section>;
}
