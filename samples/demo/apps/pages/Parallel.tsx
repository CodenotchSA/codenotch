import { useState } from 'react';
import { prepareOrders } from '../../processes/prepare-orders.process';
import { seconds, Timeline, type Bar } from '../components/Timeline';
import { Button, Failure, Hint } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const ORDERS = ['Order 1', 'Order 2', 'Order 3', 'Order 4', 'Order 5', 'Order 6', 'Order 7', 'Order 8'];

export function Parallel() {
    const { busy, error, run } = useWork();
    const [bars, setBars] = useState<Bar[]>([]);

    const prepare = () => run(async () => {
        setBars([]);
        const prepared = await start(prepareOrders, { orders: ORDERS });
        setBars(prepared.map(({ order, late, startedAt, endedAt }) =>
            ({ label: order, began: startedAt, ended: endedAt, failed: late, note: late ? 'too long' : seconds(startedAt, endedAt) })));
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={prepare}>Prepare eight orders</Button>
            {busy && <Hint>Three at a time, four seconds at most for each.</Hint>}
        </div>
        <Timeline bars={bars} />
        <Failure>{error}</Failure>
    </>;
}
