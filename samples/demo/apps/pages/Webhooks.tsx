import { useState } from 'react';
import { signParcelEvent } from '../../processes/sign-parcel-event.process';
import { AnswerView, Button, Failure } from '../components/ui';
import { callHost, type Answer } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Sent = { body: string; signature?: string; answer: Answer };

export function Webhooks() {
    const { busy, error, run } = useWork();
    const [sent, setSent] = useState<Sent>();

    const send = (tamper: (event: { body: string; signature: string }) => { body: string; signature?: string }) => run(async () => {
        const { body, signature } = tamper(await start(signParcelEvent, { parcel: 'P-4071', status: 'shipped' }));
        const headers = signature ? { 'X-Signature': signature } : undefined;
        setSent({ body, signature, answer: await callHost('POST', '/api/hooks/parcels', body, headers) });
    });

    return <>
        <div className="flex flex-wrap gap-2">
            <Button busy={busy} onClick={() => send(event => event)}>The carrier sends an event</Button>
            <Button quiet busy={busy} onClick={() => send(event => ({ ...event, body: event.body.replace('shipped', 'delivered') }))}>Someone changes it on the way</Button>
            <Button quiet busy={busy} onClick={() => send(({ body }) => ({ body }))}>Someone sends one unsigned</Button>
        </div>
        {sent && <>
            <pre aria-label="The request" className="rounded-lg bg-sunk p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {`POST /hooks/parcels\n${sent.signature ? `X-Signature: ${sent.signature}\n` : ''}\n${sent.body}`}
            </pre>
            <AnswerView answer={sent.answer} />
        </>}
        <Failure>{error}</Failure>
    </>;
}
