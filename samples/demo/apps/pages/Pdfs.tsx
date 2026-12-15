import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { Button, Failure, Hint, Select } from '../components/ui';
import { callApi, projectUrl } from '../lib/api';
import { useWork } from '../lib/useWork';

type Order = { id: string; customer: string; Lines: unknown[] };

export function Pdfs() {
    const { clusterUrl = '' } = useCodenotch().env;
    const { busy, error, run } = useWork();
    const [orders, setOrders] = useState<Order[]>([]);
    const [id, setId] = useState<string>();
    const [pdf, setPdf] = useState<string>();
    const chosen = id ?? orders[0]?.id;

    useEffect(() => {
        callApi<Order[]>('GET', '/orders').then(({ status, body }) => { if (status === 200) setOrders(body); }, () => undefined);
    }, []);

    // The address of a blob holds it in memory until it is given back
    useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf); }, [pdf]);

    const print = () => run(async () => {
        const response = await fetch(projectUrl(`/api/orders/${chosen}/invoice`), { method: 'POST' });
        if (!response.ok) throw new Error((await response.json()).error);
        setPdf(URL.createObjectURL(await response.blob()));
    });

    const link = { target: '_blank', rel: 'noreferrer', className: 'text-accent hover:text-accent-strong' };
    return <>
        <div className="flex flex-wrap gap-2">
            <Select aria-label="Order" value={chosen} onChange={event => setId(event.target.value)}>
                {orders.map(order => <option key={order.id} value={order.id}>
                    {order.customer}, {order.Lines.length === 1 ? '1 product' : `${order.Lines.length} products`}
                </option>)}
            </Select>
            <Button busy={busy || chosen === undefined} onClick={print}>Print the invoice</Button>
        </div>
        {pdf && <>
            <iframe title="The invoice" src={`${pdf}#navpanes=0`} className="h-[32rem] w-full rounded-lg border border-line" />
            <p className="flex flex-wrap gap-4 text-sm">
                <a href={pdf} {...link}>Open it in a tab</a>
                <a href={`${clusterUrl}/portal/renderings`} {...link}>Find it in the portal</a>
            </p>
        </>}
        {!pdf && <Hint>The host prints with Edge or Chrome, or with a print service in production.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
