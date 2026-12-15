import { useEffect, useState } from 'react';
import { Button, Failure } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

type Asked = { status: number; text: string };

export function RateLimit() {
    const { busy, error, run } = useWork();
    const [asked, setAsked] = useState<Asked[]>([]);
    const [secondsLeft, setSecondsLeft] = useState(0);

    useEffect(() => {
        if (secondsLeft === 0) return;
        const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
        return () => clearTimeout(timer);
    }, [secondsLeft]);

    const ask = () => run(async () => {
        const { status, headers, body } = await callApi<{ tip?: string; error?: string }>('GET', '/barista/tip');
        setAsked(previous => [{ status, text: body.tip ?? body.error ?? '' }, ...previous].slice(0, 6));
        if (status === 429) setSecondsLeft(Number(headers.get('Retry-After') ?? 0));
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={ask}>Ask for a tip</Button>
            <span role="status" className="text-sm text-muted">
                {secondsLeft > 0 ? `The barista answers again in ${secondsLeft} s.` : 'Ask four times in a row.'}
            </span>
        </div>
        <ul className="grid gap-2">
            {asked.map(({ status, text }, position) => <li key={asked.length - position} className="flex gap-4 rounded-lg bg-sunk px-3 py-2 text-sm">
                <span className={`font-mono ${status < 400 ? 'text-good' : 'text-bad'}`}>{status}</span>
                <span>{text}</span>
            </li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
