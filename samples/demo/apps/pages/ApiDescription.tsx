import { useEffect, useState } from 'react';
import { Failure, Select } from '../components/ui';
import { callHost, projectUrl } from '../lib/api';

type Operation = { operationId: string; summary?: string };
type Description = { paths: Record<string, Record<string, Operation>> };

export function ApiDescription() {
    const [operations, setOperations] = useState<{ name: string; operation: Operation }[]>([]);
    const [chosen, setChosen] = useState('POST /contacts');
    const [error, setError] = useState<string>();

    useEffect(() => {
        callHost<Description>('GET', '/openapi').then(({ status, body }) => {
            if (status !== 200) return setError(`The host answered ${status}`);
            setOperations(Object.entries(body.paths).flatMap(([path, methods]) =>
                Object.entries(methods).map(([method, operation]) => ({ name: `${method.toUpperCase()} ${path}`, operation }))));
        }, failure => setError(String(failure)));
    }, []);

    const operation = operations.find(({ name }) => name === chosen)?.operation;

    return <>
        <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Route" value={chosen} onChange={event => setChosen(event.target.value)} className="min-w-0 max-w-full font-mono">
                {operations.map(({ name }) => <option key={name}>{name}</option>)}
            </Select>
            <a href={projectUrl('/openapi')} target="_blank" rel="noreferrer" className="text-sm text-accent hover:text-accent-strong">Open the whole description</a>
        </div>
        {operation && <>
            <p className="text-sm">{operation.summary}</p>
            <pre aria-label="Its description" className="max-h-96 overflow-auto rounded-lg bg-sunk p-3 font-mono text-xs leading-relaxed">{JSON.stringify(operation, null, 2)}</pre>
        </>}
        <Failure>{error}</Failure>
    </>;
}
