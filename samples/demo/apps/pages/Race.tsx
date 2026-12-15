import { useState } from 'react';
import { holdSeat } from '../../processes/hold-seat.process';
import { Button, Failure } from '../components/ui';
import { callApi, newId } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function Race() {
    const hold = useWork();
    const confirm = useWork();
    const [seat, setSeat] = useState<string>();
    const [confirmedBy, setConfirmedBy] = useState<string | null>();

    const holdIt = () => hold.run(async () => {
        const id = newId();
        setSeat(id);
        setConfirmedBy(undefined);
        // Answers when the run ends: on the confirmation, or after ten seconds
        setConfirmedBy((await start(holdSeat, { seat: id })).confirmedBy);
    });

    const confirmIt = () => confirm.run(async () => {
        const { status } = await callApi('POST', `/seats/${seat}/confirm`, { name: 'Ada' });
        if (status !== 200) throw new Error(`The host answered ${status}`);
    });

    return <>
        <div className="flex flex-wrap gap-2">
            <Button busy={hold.busy} onClick={holdIt}>Hold a seat</Button>
            <Button quiet busy={!hold.busy || confirm.busy} onClick={confirmIt}>Confirm it as Ada</Button>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-sunk">
            {hold.busy && <div key={seat} className="h-full animate-[drain_10s_linear_forwards] rounded-full bg-accent" />}
        </div>
        <p role="status" className="min-h-5 text-sm">
            {hold.busy ? <span className="text-muted">On hold for ten seconds.</span>
                : confirmedBy ? <span className="font-medium text-good">Confirmed by {confirmedBy}.</span>
                : confirmedBy === null ? <span className="font-medium text-bad">Nobody confirmed: the seat is free again.</span>
                : <span className="text-muted">Confirm it, or let the time run out.</span>}
        </p>
        <Failure>{hold.error ?? confirm.error}</Failure>
    </>;
}
