import { useState } from 'react';
import { AnswerView, Button, Failure } from '../components/ui';
import { callApi, type Answer } from '../lib/api';
import { useWork } from '../lib/useWork';

export function ExternalDatabase() {
    const { busy, error, run } = useWork();
    const [answer, setAnswer] = useState<Answer>();

    return <>
        <div><Button busy={busy} onClick={() => run(async () => setAnswer(await callApi('GET', '/crm/invoices')))}>Read the invoices</Button></div>
        <AnswerView answer={answer} />
        <Failure>{error}</Failure>
    </>;
}
