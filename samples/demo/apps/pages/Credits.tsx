import { useCallback, useEffect, useState } from 'react';
import { Button, Failure, Table } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

type Card = {
    balance: number;
    movements: { id: string; amount: number; balanceAfter: number; createdAt: string }[];
};

export function Credits() {
    const { busy, error, run } = useWork();
    const [card, setCard] = useState<Card>();

    const read = useCallback(async () => {
        setCard(bodyOf(await callApi<Card>('GET', '/coffee-card')));
    }, []);
    useEffect(() => { read().catch(() => undefined); }, [read]);

    const move = (route: string) => run(async () => {
        bodyOf(await callApi('POST', route, {}));
        await read();
    });

    const balance = card?.balance ?? 0;
    return <>
        <div className="rounded-lg bg-sunk p-4">
            <p className="text-sm text-muted">The coffee card of Ada</p>
            <p className="text-2xl font-semibold tabular-nums">{balance === 1 ? '1 coffee' : `${balance} coffees`}</p>
        </div>
        <div className="flex flex-wrap gap-3">
            <Button busy={busy} onClick={() => move('/coffee-card/drink')}>Drink a coffee</Button>
            <Button quiet busy={busy} onClick={() => move('/coffee-card')}>Buy three coffees</Button>
        </div>
        <Failure>{error}</Failure>
        {card !== undefined && card.movements.length > 0 && <Table
            columns={['When', 'What', 'Coffees', 'Left']}
            rows={card.movements.map(({ amount, balanceAfter, createdAt }) => [
                new Date(createdAt).toLocaleTimeString(),
                amount > 0 ? 'Bought' : 'Drunk',
                amount > 0 ? `+${amount}` : amount,
                balanceAfter,
            ])} />}
    </>;
}
