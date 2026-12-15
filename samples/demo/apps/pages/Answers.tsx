import { useState } from 'react';
import { Button, Failure } from '../components/ui';
import { layOut, projectUrl } from '../lib/api';
import { useWork } from '../lib/useWork';

const DOWNLOADS = [
    { label: 'JSON', name: 'prices.json' },
    { label: 'A file', name: 'prices.csv' },
    { label: 'A picture', name: 'logo.png' },
    { label: 'A redirect', name: 'latest' },
    { label: 'An unknown name', name: 'secrets.txt' },
];

type Received = { name: string; status: number; facts: [string, string | null][]; picture: boolean; text: string };

export function Answers() {
    const { busy, error, run } = useWork();
    const [received, setReceived] = useState<Received>();
    const address = (name: string) => projectUrl(`/api/downloads/${name}`);

    const ask = (name: string) => run(async () => {
        const response = await fetch(address(name));
        const type = response.headers.get('Content-Type');
        const picture = type?.startsWith('image/') ?? false;
        setReceived({
            name,
            status: response.status,
            facts: [
                ['Redirected to', response.redirected ? new URL(response.url).pathname : null],
                ['Content-Type', type],
                ['Content-Disposition', response.headers.get('Content-Disposition')],
                ['Cache-Control', response.headers.get('Cache-Control')],
            ],
            picture,
            text: picture ? '' : layOut(await response.text()),
        });
    });

    return <>
        <div className="flex flex-wrap gap-2">
            {DOWNLOADS.map(({ label, name }, position) => <Button key={name} quiet={position > 0} busy={busy} onClick={() => ask(name)}>{label}</Button>)}
        </div>
        {received && <div className="overflow-hidden rounded-lg border border-line text-sm">
            <div className="border-b border-line px-3 py-2">
                <p className="font-mono">
                    <span className={received.status < 400 ? 'text-good' : 'text-bad'}>{received.status}</span> GET /downloads/{received.name}
                </p>
                <dl className="mt-1 font-mono text-xs leading-relaxed text-muted">
                    {received.facts.map(([fact, value]) => value && <div key={fact} className="break-words"><dt className="inline">{fact}: </dt><dd className="inline">{value}</dd></div>)}
                </dl>
            </div>
            {received.picture
                ? <div className="bg-sunk p-3"><img src={address(received.name)} alt="The logo of the shop" className="size-16 rounded-lg" /></div>
                : <pre className="max-h-64 overflow-auto bg-sunk p-3 font-mono text-xs leading-relaxed">{received.text}</pre>}
        </div>}
        {received?.name === 'prices.csv' && <p className="text-sm"><a href={address('prices.csv')} className="text-accent hover:text-accent-strong">Save the file</a></p>}
        <Failure>{error}</Failure>
    </>;
}
