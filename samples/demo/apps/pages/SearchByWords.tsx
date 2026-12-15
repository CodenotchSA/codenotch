import { useEffect, useState } from 'react';
import { Failure, Hint, Input } from '../components/ui';
import { callApi } from '../lib/api';

type Hit = { id: string; title: string; passage: string };

const SEARCHES = ['coffee', 'water -soap', '"warm water"', 'parcel or seal'];

export function SearchByWords() {
    const [search, setSearch] = useState('coffee');
    const [hits, setHits] = useState<Hit[]>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        // A slower answer to an earlier search never replaces a later one
        let current = true;
        callApi<Hit[]>('GET', `/articles?${new URLSearchParams({ q: search })}`).then(({ status, body }) => {
            if (!current) return;
            setError(status === 200 ? undefined : `The host answered ${status}`);
            if (status === 200) setHits(body);
        }, failure => current && setError(String(failure)));
        return () => { current = false; };
    }, [search]);

    return <>
        <div className="flex flex-wrap items-center gap-2">
            <Input type="search" aria-label="Search the help pages" placeholder="Search" value={search} onChange={event => setSearch(event.target.value)} className="w-64" />
            {SEARCHES.map(words => <button key={words} type="button" onClick={() => setSearch(words)}
                className="cursor-pointer rounded-full bg-sunk px-3 py-1 font-mono text-xs transition hover:text-accent">{words}</button>)}
        </div>
        <ul className="grid gap-4">
            {hits?.map(({ id, title, passage }) => <li key={id} className="text-sm">
                <p className="font-medium">{title}</p>
                {/* The host escaped the text: its only tags are the <mark> around the words found */}
                <p className="mt-1 text-muted [&_mark]:rounded [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:text-accent" dangerouslySetInnerHTML={{ __html: passage }} />
            </li>)}
        </ul>
        {hits?.length === 0 && <Hint>{search.trim() ? 'No help page holds these words.' : 'Type a word.'}</Hint>}
        <Failure>{error}</Failure>
    </>;
}
