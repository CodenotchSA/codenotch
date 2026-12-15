import { useState } from 'react';
import { AnswerView, Button, Failure, Input } from '../components/ui';
import { callHost, projectUrl, type Answer } from '../lib/api';
import { useWork } from '../lib/useWork';

const QUERIES = [
    { label: 'The three dearest', query: '$select=Name,Price&$orderby=Price desc&$top=3' },
    { label: 'Tea under 8', query: "$filter=Category eq 'Tea' and Price lt 8" },
    { label: 'Names with "beans"', query: "$filter=contains(Name,'beans')&$select=Name,Stock" },
];

export function OData() {
    const { busy, error, run } = useWork();
    const [query, setQuery] = useState(QUERIES[0].query);
    const [answer, setAnswer] = useState<Answer>();

    const read = (wanted: string) => run(async () => {
        setQuery(wanted);
        setAnswer(await callHost('GET', `/odata/products?${wanted}`));
    });

    return <>
        <div className="flex flex-wrap gap-2">
            {QUERIES.map(({ label, query: wanted }) => <Button key={label} quiet busy={busy} onClick={() => read(wanted)}>{label}</Button>)}
        </div>
        <form className="flex flex-wrap items-center gap-3" onSubmit={event => { event.preventDefault(); read(query); }}>
            <Input aria-label="OData query" value={query} onChange={event => setQuery(event.target.value)} className="flex-1 basis-72 font-mono text-xs" />
            <Button type="submit" busy={busy}>Read</Button>
        </form>
        <p className="font-mono text-xs break-all text-muted">GET {projectUrl(`/odata/products?${query}`)}</p>
        <AnswerView answer={answer} />
        <Failure>{error}</Failure>
    </>;
}
