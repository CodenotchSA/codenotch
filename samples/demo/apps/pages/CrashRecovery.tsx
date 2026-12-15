import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { Button, Failure, Hint } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

const RUN = { steps: 20, intervalSeconds: 3 };

export function CrashRecovery() {
    const cn = useCodenotch(clientDbContext);
    const { busy, error, run } = useWork();
    const [id, setId] = useState<string>();
    const [step, setStep] = useState(0);
    const [unreachable, setUnreachable] = useState(false);

    const start = () => run(async () => {
        const { status, body } = await callApi<{ progressId: string }>('POST', '/crash-recovery', RUN);
        if (status !== 202) throw new Error(`The host answered ${status}`);
        setStep(0);
        setId(body.progressId);
    });

    // Follows the row the process writes. While the host is down the read fails, and is tried again
    useEffect(() => {
        if (id === undefined) return;
        const timer = setInterval(async () => {
            try {
                const [row] = await cn.tables.progress.filter((progress, $) => progress.Id === $.id, { id }).run();
                setUnreachable(false);
                if (row) setStep(row.Step);
                if (row?.Status === 'done') clearInterval(timer);
            }
            catch {
                setUnreachable(true);
            }
        }, 1000);
        return () => clearInterval(timer);
    }, [cn, id]);

    const running = id !== undefined && step < RUN.steps;
    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button busy={busy || running} onClick={start}>Start a one-minute run</Button>
            {running && !unreachable && <Hint>Now stop the host, and start it again.</Hint>}
            {unreachable && <p role="status" className="text-sm font-medium text-bad">The host is stopped. Start it again.</p>}
        </div>
        <div role="progressbar" aria-label="Steps" aria-valuemin={0} aria-valuemax={RUN.steps} aria-valuenow={step} className="flex gap-1">
            {Array.from({ length: RUN.steps }, (_, index) => <span key={index}
                className={`h-8 flex-1 rounded transition-colors duration-500 ${index < step ? unreachable ? 'bg-muted' : 'bg-accent' : 'bg-sunk'}`} />)}
        </div>
        <Hint>{step} of {RUN.steps} steps{id !== undefined && !running && ', done'}</Hint>
        <Failure>{error}</Failure>
    </>;
}
