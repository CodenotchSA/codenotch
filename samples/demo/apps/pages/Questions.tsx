import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IDiscounts } from '../../tables/discounts';
import { Button, Failure, Hint, Select } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

type Asked = { id: string; taskUrl: string };

export function Questions() {
    const cn = useCodenotch(clientDbContext);
    const { busy, error, run } = useWork();
    const [decider, setDecider] = useState('link');
    const [asked, setAsked] = useState<Asked>();
    const [discount, setDiscount] = useState<IDiscounts>();

    const ask = () => run(async () => {
        const { status, body } = await callApi<Asked>('POST', '/discounts', { customer: 'Ada', percent: 20, decider });
        if (status !== 202) throw new Error(`The host answered ${status}`);
        setDiscount(undefined);
        setAsked(body);
    });

    // Follows the row the process writes, until someone has decided
    useEffect(() => {
        if (asked === undefined) return;
        const timer = setInterval(async () => {
            const [row] = await cn.tables.discounts.filter((found, $) => found.Id === $.id, { id: asked.id }).run().catch(() => []);
            setDiscount(row);
            if (row && row.Status !== 'asked') clearInterval(timer);
        }, 1000);
        return () => clearInterval(timer);
    }, [cn, asked]);

    const decided = discount && discount.Status !== 'asked' ? discount : undefined;
    return <>
        <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Who decides" value={decider} onChange={event => setDecider(event.target.value)}>
                <option value="link">Whoever has the link</option>
                <option value="admin">An administrator, in the portal</option>
            </Select>
            <Button busy={busy} onClick={ask}>Ask for 20 % off</Button>
        </div>
        {asked && <div role="status" className="rounded-lg bg-sunk p-4 text-sm">
            <p className="font-medium">20 % off for Ada?</p>
            {decided
                ? <p className={decided.Status === 'granted' ? 'text-good' : 'text-bad'}>
                    {decided.Status === 'granted' ? 'Granted' : 'Refused'}{decided.Comment && `: ${decided.Comment}`}
                </p>
                : <p className="text-muted">
                    The process waits for the answer. <a href={new URL(asked.taskUrl, cn.env.clusterUrl).href} target="_blank" rel="noreferrer"
                        className="text-accent hover:text-accent-strong">Answer it</a>
                </p>}
        </div>}
        {!asked && <Hint>The person gets a form, on a page of the portal.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
