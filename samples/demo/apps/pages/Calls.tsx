import { useState } from 'react';
import type { Offer } from '../../processes/ask-supplier.process';
import { bestPrice } from '../../processes/best-price.process';
import { Button, Failure, Hint } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function Calls() {
    const { busy, error, run } = useWork();
    const [offers, setOffers] = useState<Offer[]>([]);

    const ask = () => run(async () => {
        setOffers([]);
        setOffers((await start(bestPrice, {})).offers);
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={ask}>Ask three suppliers</Button>
            {busy && <Hint>Three runs of AskSupplier are under way.</Hint>}
        </div>
        {offers.length > 0 && <ol className="grid gap-3 sm:grid-cols-3">
            {offers.map(({ supplier, price }, rank) => <li key={supplier} className={`rounded-lg border p-4 ${rank === 0 ? 'border-accent bg-accent-soft' : 'border-line'}`}>
                <p className="text-sm text-muted">{supplier}</p>
                <p className={`text-2xl font-semibold ${rank === 0 ? 'text-accent' : ''}`}>{price}</p>
            </li>)}
        </ol>}
        <Failure>{error}</Failure>
    </>;
}
