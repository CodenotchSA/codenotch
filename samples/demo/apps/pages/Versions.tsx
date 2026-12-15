import { useState } from 'react';
import { keepsItsCode, takesNewCode } from '../../processes/versions.process';
import { Button, Failure, Steps } from '../components/ui';
import { callApi, newId } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

// The page waits an hour for the two runs: time to change the code and deploy
const PATIENCE = { timeout: 60 * 60 * 1000 };

export function Versions() {
    const runs = useWork();
    const finish = useWork();
    const [id, setId] = useState<string>();
    const [answers, setAnswers] = useState<{ pinned: string; upgraded: string }>();

    const startBoth = () => runs.run(async () => {
        const input = { id: newId() };
        setId(input.id);
        setAnswers(undefined);
        const [pinned, upgraded] = await Promise.all([start(keepsItsCode, input, PATIENCE), start(takesNewCode, input, PATIENCE)]);
        setAnswers({ pinned: pinned.answer, upgraded: upgraded.answer });
    });

    const finishBoth = () => finish.run(async () => {
        const { status } = await callApi('POST', `/versions/${id}/finish`);
        if (status !== 200) throw new Error(`The host answered ${status}`);
    });

    return <>
        <div className="flex flex-wrap gap-2">
            <Button busy={runs.busy} onClick={startBoth}>Start two runs</Button>
            <Button quiet busy={!runs.busy || finish.busy} onClick={finishBoth}>Finish them</Button>
        </div>
        <Steps steps={[
            { label: 'Two runs wait', state: runs.busy || answers ? 'done' : 'todo', detail: 'KeepsItsCode and TakesNewCode' },
            { label: 'Change the code', state: answers ? 'done' : runs.busy ? 'doing' : 'todo', detail: 'ANSWER in versions.process.ts, then cn project start' },
            { label: 'Finish them', state: answers ? 'done' : 'todo', detail: 'each answers with its code' },
        ]} />
        {answers && <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {[['KeepsItsCode', answers.pinned], ['TakesNewCode', answers.upgraded]].map(([process, answer]) =>
                <div key={process} className="rounded-lg bg-sunk px-3 py-2">
                    <dt className="text-muted">{process}</dt>
                    <dd className="font-medium">{answer}</dd>
                </div>)}
        </dl>}
        <Failure>{runs.error ?? finish.error}</Failure>
    </>;
}
