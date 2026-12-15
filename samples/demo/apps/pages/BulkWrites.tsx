import { useState } from 'react';
import { raisePrices, undoPrices } from '../../processes/raise-prices.process';
import type { IProducts } from '../../tables/products';
import { Button, Failure, Select, Table } from '../components/ui';
import { start } from '../lib/start';
import { useProducts } from '../lib/useProducts';
import { useWork } from '../lib/useWork';

const CATEGORIES: IProducts['Category'][] = ['Coffee', 'Tea', 'Equipment'];

export function BulkWrites() {
    const { products, reload } = useProducts();
    const { busy, error, run } = useWork();
    const [category, setCategory] = useState(CATEGORIES[0]);
    // The writes of this page, the last one at the end: they are undone in the other order
    const [written, setWritten] = useState<string[]>([]);

    const raise = () => run(async () => {
        const { transactionId } = await start(raisePrices, { category });
        if (transactionId) setWritten(previous => [...previous, transactionId]);
        await reload();
    });

    const undo = () => run(async () => {
        await start(undoPrices, { transactionId: written[written.length - 1] });
        setWritten(previous => previous.slice(0, -1));
        await reload();
    });

    return <>
        <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Category" value={category} onChange={event => setCategory(event.target.value as IProducts['Category'])}>
                {CATEGORIES.map(name => <option key={name}>{name}</option>)}
            </Select>
            <Button busy={busy} onClick={raise}>Add 1.00 to each price</Button>
            <Button quiet busy={busy || written.length === 0} onClick={undo}>Undo</Button>
        </div>
        <Table columns={['Product', 'Category', 'Price']} rows={products.map(({ Name, Category, Price }) => [Name, Category, Price])} />
        <Failure>{error}</Failure>
    </>;
}
