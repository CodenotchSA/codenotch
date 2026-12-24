import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { Button, Failure } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { useProducts } from '../lib/useProducts';
import { useWork } from '../lib/useWork';

export function Changes() {
    const cn = useCodenotch(clientDbContext);
    const { products, reload } = useProducts();
    const { busy, error, run } = useWork();
    const [open, setOpen] = useState(false);

    // Whoever changes a product, this page or another, the products are read again.
    // No process is in between: the table lets everyone read it, so everyone may follow it
    useEffect(() => {
        const readAgain = () => { reload().catch(() => undefined); };
        const live = cn.subscribe([cn.tables.products]);
        live.on('ready', () => { setOpen(true); readAgain(); });
        live.on('change', readAgain);
        live.on('refused', () => setOpen(false));
        return () => live.leave();
    }, [cn, reload]);

    const buy = (id: string) => run(async () => {
        bodyOf(await callApi('POST', `/products/${id}/buy`));
    });

    return <>
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
            <span className={`size-2 rounded-full ${open ? 'bg-good' : 'bg-line'}`} />
            {open ? 'Buy until three are left: a process orders more.' : 'Connecting'}
        </p>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map(({ Id, Name, Stock }) => {
                // An app receives every number as text
                const left = Number(Stock);
                return <li key={Id} className="flex items-center justify-between gap-3 rounded-lg bg-sunk p-3 text-sm">
                    <span>
                        <span className="block font-medium">{Name}</span>
                        <span className={left > 3 ? 'text-muted' : 'animate-pulse text-accent'}>{left > 3 ? `${left} left` : `${left} left, more on the way`}</span>
                    </span>
                    <Button quiet busy={busy} aria-label={`Buy ${Name}`} onClick={() => buy(Id)}>Buy</Button>
                </li>;
            })}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
