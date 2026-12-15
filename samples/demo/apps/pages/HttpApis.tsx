import { useState } from 'react';
import { convertPrices } from '../../processes/convert-prices.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { Button, Hint, Select, Table } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const CURRENCIES = ['EUR', 'GBP', 'USD'] as const;
type Converted = { currency: string; day: string; prices: { product: string; francs: string; converted: string }[] };

export function HttpApis() {
    const { busy, error, code, run } = useWork();
    const [currency, setCurrency] = useState<typeof CURRENCIES[number]>('EUR');
    const [converted, setConverted] = useState<Converted>();

    const convert = () => run(async () => setConverted({ currency, ...await start(convertPrices, { currency }) }));

    return <>
        <div className="flex flex-wrap gap-2">
            <Select aria-label="Currency" value={currency} onChange={event => setCurrency(event.target.value as typeof currency)}>
                {CURRENCIES.map(name => <option key={name}>{name}</option>)}
            </Select>
            <Button busy={busy} onClick={convert}>Convert the prices</Button>
        </div>
        <ConnectorFailure error={error} code={code} parameter="rates" />
        {converted && <>
            <Table columns={['Product', 'CHF', converted.currency]}
                rows={converted.prices.map(({ product, francs, converted }) => [product, francs, converted])} />
            <Hint>At the rate of {converted.day}.</Hint>
        </>}
    </>;
}
