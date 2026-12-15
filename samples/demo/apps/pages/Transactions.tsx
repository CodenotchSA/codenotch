import { useCallback, useEffect, useState } from 'react';
import { AnswerView, Button, Failure } from '../components/ui';
import { callApi, type Answer } from '../lib/api';
import { useWork } from '../lib/useWork';

type Balance = { id: string; owner: string; balance: string };

const CLOSED_ACCOUNT = 'd0000000-0000-4000-8000-000000000000';

export function Transactions() {
    const { busy, error, run } = useWork();
    const [balances, setBalances] = useState<Balance[]>([]);
    const [refusal, setRefusal] = useState<Answer>();

    const read = useCallback(async () => {
        const { status, body } = await callApi<Balance[]>('GET', '/balances');
        if (status === 200) setBalances(body);
    }, []);
    useEffect(() => { read().catch(() => undefined); }, [read]);

    const send = (from: string, to: string) => run(async () => {
        const answer = await callApi('POST', '/transfers', { from, to });
        setRefusal(answer.status < 400 ? undefined : answer);
        await read();
    });

    const [ada, grace] = balances;
    const waits = busy || grace === undefined;

    return <>
        <dl className="grid gap-3 sm:grid-cols-2">
            {balances.map(({ id, owner, balance }) => <div key={id} className="rounded-lg bg-sunk p-4">
                <dt className="text-sm text-muted">{owner}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{balance}</dd>
            </div>)}
        </dl>
        <div className="flex flex-wrap gap-3">
            <Button busy={waits} onClick={() => send(ada.id, grace.id)}>Ada sends 50 to Grace</Button>
            <Button quiet busy={waits} onClick={() => send(grace.id, ada.id)}>Grace sends 50 to Ada</Button>
            <Button quiet busy={waits} onClick={() => send(ada.id, CLOSED_ACCOUNT)}>Ada sends 50 to a closed account</Button>
        </div>
        <AnswerView answer={refusal} />
        <Failure>{error}</Failure>
    </>;
}
