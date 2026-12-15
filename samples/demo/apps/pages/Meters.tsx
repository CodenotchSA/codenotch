import { useCallback, useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { Button, Failure, Hint, Table } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

type Bill = { customer: string | null; cups: number; toPay: string };

const MACHINES = [
    { customer: 'Ada', cups: 5 },
    { customer: 'Grace', cups: 12 },
    { customer: 'Alan', cups: 1 },
];

export function Meters() {
    const { clusterUrl = '' } = useCodenotch().env;
    const { busy, error, run } = useWork();
    const [bills, setBills] = useState<Bill[]>([]);

    const read = useCallback(async () => {
        setBills(bodyOf(await callApi<Bill[]>('GET', '/cups')));
    }, []);
    useEffect(() => { read().catch(() => undefined); }, [read]);

    const count = (customer: string, cups: number) => run(async () => {
        bodyOf(await callApi('POST', '/cups', { customer, cups }));
        await read();
    });

    return <>
        <div className="flex flex-wrap gap-3">
            {MACHINES.map(({ customer, cups }) => <Button key={customer} quiet busy={busy} onClick={() => count(customer, cups)}>
                {customer} makes {cups === 1 ? '1 cup' : `${cups} cups`}
            </Button>)}
        </div>
        <Failure>{error}</Failure>
        {bills.length > 0 && <Table
            columns={['Customer', 'Cups this month', 'To pay, in CHF']}
            rows={bills.map(({ customer, cups, toPay }) => [customer ?? 'Nobody', cups, toPay])} />}
        <Hint>
            <a href={`${clusterUrl}/portal/monetization?tab=metering`} target="_blank" rel="noreferrer"
                className="text-accent hover:text-accent-strong">Cap the month in the portal</a>, then go past it.
        </Hint>
    </>;
}
