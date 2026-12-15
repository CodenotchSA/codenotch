import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { bookTrip } from '../../processes/book-trip.process';
import { Button, Failure } from '../components/ui';
import { newId } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Line = { Id: string; Label: string; Amount: number };

const ORDER = ['Flight', 'Payment', 'Hotel', 'Refund'];

export function Undo() {
    const cn = useCodenotch(clientDbContext);
    const { busy, error, run } = useWork();
    const [hotelIsFull, setHotelIsFull] = useState(true);
    const [trip, setTrip] = useState<string>();
    const [lines, setLines] = useState<Line[]>([]);

    const book = () => run(async () => {
        const id = newId();
        setLines([]);
        setTrip(id);
        await start(bookTrip, { trip: id, hotelIsFull });
    });

    // Reads the lines while the run lasts, and once more when it is over
    useEffect(() => {
        if (trip === undefined) return;
        const read = async () => {
            const rows = await cn.tables.trip_lines.filter((line, $) => line.Trip === $.trip, { trip }).run();
            setLines(rows.sort((a, b) => ORDER.indexOf(a.Label) - ORDER.indexOf(b.Label)));
        };
        // A read that fails is tried again by the next one
        const readAgain = () => { read().catch(() => undefined); };
        readAgain();
        if (!busy) return;
        const timer = setInterval(readAgain, 500);
        return () => clearInterval(timer);
    }, [cn, trip, busy]);

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={book}>Book a trip</Button>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={hotelIsFull} disabled={busy} onChange={event => setHotelIsFull(event.target.checked)} className="size-4 accent-accent" />
                The hotel is full
            </label>
        </div>
        <ul aria-live="polite" className="grid min-h-28 content-start gap-2">
            {lines.map(({ Id, Label, Amount }) => <li key={Id} className="flex justify-between rounded-lg bg-sunk px-3 py-2 text-sm">
                <span className="font-medium">{Label}</span>
                <span className="tabular-nums text-muted">{Amount > 0 ? `+${Amount}` : Amount}</span>
            </li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
