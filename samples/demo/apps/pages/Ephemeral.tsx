import { useState } from 'react';
import { Button, Failure, Hint } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

const ROUTES = [
    { label: 'Without a history', route: '/contacts/count' },
    { label: 'With a history', route: '/contacts/count/durable' },
];
const CALLS = 10;

export function Ephemeral() {
    const { busy, error, run } = useWork();
    const [results, setResults] = useState<{ label: string; milliseconds: number }[]>([]);

    const count = () => run(async () => {
        setResults([]);
        for (const { label, route } of ROUTES) {
            // The first call is not measured: the host loads the process
            let began = 0;
            for (let call = 0; call <= CALLS; call++) {
                if (call === 1) began = performance.now();
                const { status } = await callApi('GET', route);
                if (status !== 200) throw new Error(`The host answered ${status}`);
            }
            const milliseconds = (performance.now() - began) / CALLS;
            setResults(previous => [...previous, { label, milliseconds }]);
        }
    });

    const longest = Math.max(...results.map(({ milliseconds }) => milliseconds));
    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={count}>Count the contacts ten times each way</Button>
        </div>
        <ul className="grid gap-3">
            {results.map(({ label, milliseconds }) => <li key={label} className="grid gap-1 text-sm">
                <span className="flex justify-between"><span className="font-medium">{label}</span><span className="tabular-nums text-muted">{milliseconds.toFixed(1)} ms</span></span>
                <span className="h-2 rounded-full bg-sunk"><span className="block h-full rounded-full bg-accent" style={{ width: `${milliseconds / longest * 100}%` }} /></span>
            </li>)}
        </ul>
        {results.length === ROUTES.length && <Hint>The average time of an answer, seen from this page.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
