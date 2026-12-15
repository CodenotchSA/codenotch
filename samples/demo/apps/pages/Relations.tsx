import { useCallback, useEffect, useState } from 'react';
import { addOrder } from '../../processes/add-order.process';
import { Button, Failure } from '../components/ui';
import { callApi } from '../lib/api';
import { start } from '../lib/start';
import { useProducts } from '../lib/useProducts';
import { useWork } from '../lib/useWork';

type Order = { id: string; customer: string; Lines: { quantity: number; price: string; Product: { name: string } }[] };

const CUSTOMERS = ['Margaret', 'Edsger', 'Barbara', 'Ken', 'Radia'];

export function Relations() {
    const { products } = useProducts();
    const { busy, error, run } = useWork();
    const [orders, setOrders] = useState<Order[]>([]);

    const read = useCallback(async () => {
        const { status, body } = await callApi<Order[]>('GET', '/orders');
        if (status === 200) setOrders(body);
    }, []);
    useEffect(() => { read().catch(() => undefined); }, [read]);

    const add = () => run(async () => {
        const basket = [...products].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
        const customer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
        await start(addOrder, { customer, productIds: basket.map(({ Id }) => Id) });
        await read();
    });

    return <>
        <div><Button busy={busy || products.length === 0} onClick={add}>Add an order</Button></div>
        <ul className="grid max-h-96 gap-3 overflow-y-auto sm:grid-cols-2">
            {orders.map(({ id, customer, Lines }) => <li key={id} className="rounded-lg bg-sunk p-3 text-sm">
                <p className="font-medium">{customer}</p>
                <ul className="mt-1 text-muted">
                    {Lines.map(({ quantity, price, Product }, line) => <li key={line} className="flex justify-between gap-3">
                        <span>{quantity} × {Product.name}</span>
                        <span className="tabular-nums">{price}</span>
                    </li>)}
                </ul>
            </li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
