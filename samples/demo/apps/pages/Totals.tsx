import { useEffect, useState } from 'react';
import { Failure, Hint, Select, Table } from '../components/ui';
import { callApi } from '../lib/api';

type Sales = { category: string; units: number; revenue: number };

export function Totals() {
    const [minUnits, setMinUnits] = useState('0');
    const [sales, setSales] = useState<Sales[]>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        // A slower answer to an earlier choice never replaces a later one
        let current = true;
        callApi<Sales[]>('GET', `/sales?minUnits=${minUnits}`).then(({ status, body }) => {
            if (!current) return;
            setError(status === 200 ? undefined : `The host answered ${status}`);
            if (status === 200) setSales(body);
        }, failure => current && setError(String(failure)));
        return () => { current = false; };
    }, [minUnits]);

    return <>
        <label className="flex items-center gap-3 text-sm">
            Categories that sold at least
            <Select value={minUnits} onChange={event => setMinUnits(event.target.value)}>
                {['0', '3', '5', '10'].map(units => <option key={units} value={units}>{units} units</option>)}
            </Select>
        </label>
        {sales && sales.length > 0 && <Table columns={['Category', 'Units', 'Revenue']}
            rows={sales.map(({ category, units, revenue }) => [category, units, revenue.toFixed(2)])} />}
        {sales?.length === 0 && <Hint>No category sold that many.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
