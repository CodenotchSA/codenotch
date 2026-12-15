import { useState } from 'react';
import { printLabel } from '../../processes/print-label.process';
import { Timeline, type Bar } from '../components/Timeline';
import { Button, Failure, Hint } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const LABELS = ['Label A', 'Label B', 'Label C', 'Label D'];

export function Concurrency() {
    const { busy, error, run } = useWork();
    const [bars, setBars] = useState<Bar[]>([]);

    const print = () => run(async () => {
        setBars([]);
        // Four runs asked for at once, shown as each one ends
        await Promise.all(LABELS.map(async label => {
            const { askedAt, printedAt } = await start(printLabel, { label });
            const began = new Date(Date.parse(printedAt) - 2000).toISOString();
            setBars(previous => [...previous, { label, asked: askedAt, began, ended: printedAt, note: 'printed' }]);
        }));
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy} onClick={print}>Print four labels at once</Button>
            {busy && <Hint>{bars.length} of {LABELS.length} printed</Hint>}
        </div>
        <Timeline bars={bars} />
        <Failure>{error}</Failure>
    </>;
}
