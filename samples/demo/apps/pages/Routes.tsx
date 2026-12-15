import { useState } from 'react';
import { AnswerView, Button, Failure, Hint } from '../components/ui';
import { callApi, type Answer } from '../lib/api';
import { useWork } from '../lib/useWork';

export function Routes() {
    const { busy, error, run } = useWork();
    const [called, setCalled] = useState<{ route: string; note: string; answer: Answer }>();

    const call = (method: 'GET' | 'POST', route: string, note: string, body?: unknown) => run(async () => {
        setCalled({ route: `${method} ${route}`, note, answer: await callApi(method, route, body) });
    });

    // A contact of its own, so that the first button works on an empty table
    const callExisting = () => run(async () => {
        const { body } = await callApi<{ id: string }>('POST', '/contacts', { firstname: 'Grace', lastname: 'Hopper', email: 'grace@example.com' });
        await call('GET', `/contacts/${body.id}`, 'The process read the contact and returned it.');
    });

    return <>
        <div className="flex flex-wrap gap-2">
            <Button busy={busy} onClick={callExisting}>A contact</Button>
            <Button quiet busy={busy} onClick={() => call('GET', `/contacts/${crypto.randomUUID()}`, 'The process ran and found no such contact.')}>An unknown id</Button>
            <Button quiet busy={busy} onClick={() => call('GET', '/contacts/not-an-id', 'The route refused the text: no process ran.')}>Not an id</Button>
            <Button quiet busy={busy} onClick={() => call('POST', '/contacts', 'The input does not fit its type: no process ran.', { firstname: 'Ada' })}>An incomplete body</Button>
        </div>
        {called && <div className="grid gap-2">
            <p className="overflow-x-auto font-mono text-sm">{called.route}</p>
            <AnswerView answer={called.answer} />
            <Hint>{called.note}</Hint>
        </div>}
        <Failure>{error}</Failure>
    </>;
}
