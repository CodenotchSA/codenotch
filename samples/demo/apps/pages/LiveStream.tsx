import { useEffect, useState } from 'react';
import { useCodenotch, type IStreamSignal } from '@codenotch/react';
import { Button, Failure, Hint } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

const NAMES = [['Ada', 'Lovelace'], ['Grace', 'Hopper'], ['Alan', 'Turing'], ['Margaret', 'Hamilton'], ['Edsger', 'Dijkstra']];

export function LiveStream() {
    const cn = useCodenotch();
    const { busy, error, run } = useWork();
    const [open, setOpen] = useState(false);
    const [signals, setSignals] = useState<IStreamSignal<{ firstname: string }>[]>([]);

    // The browser opens the stream again by itself when it drops. Leaving the page closes it
    useEffect(() => {
        const stream = cn.follow<{ firstname: string }>('/contacts/events', {
            onReady: () => setOpen(true),
            onSignal: signal => setSignals(previous => [signal, ...previous].slice(0, 6)),
            onError: () => setOpen(false),
        });
        return () => stream.dispose();
    }, [cn]);

    const create = () => run(async () => {
        const [firstname, lastname] = NAMES[Math.floor(Math.random() * NAMES.length)];
        const { status } = await callApi('POST', '/contacts', { firstname, lastname });
        if (status !== 201) throw new Error(`The host answered ${status}`);
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={create}>Create a contact</Button>
            <span role="status" className="flex items-center gap-2 text-sm text-muted">
                <span className={`size-2 rounded-full ${open ? 'bg-good' : 'bg-line'}`} />{open ? 'Listening' : 'Connecting'}
            </span>
        </div>
        {signals.length === 0 && <Hint>The signals appear here, whoever creates the contact: this page, another tab, the API.</Hint>}
        <ul className="grid gap-2">
            {signals.map(({ ref, at, payload }) => <li key={ref + at} className="flex flex-wrap gap-x-4 rounded-lg bg-sunk px-3 py-2 text-sm">
                <span className="text-muted">{new Date(at).toLocaleTimeString()}</span>
                <span className="font-medium">{payload.firstname}</span>
                <span className="min-w-0 truncate font-mono text-xs leading-5 text-muted">{ref}</span>
            </li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
