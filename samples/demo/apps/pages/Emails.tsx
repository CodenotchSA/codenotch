import { useState } from 'react';
import { sendWelcome } from '../../processes/write-welcome.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Hint, Input } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Mail = { subject: string; html: string; text: string };

export function Emails() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [name, setName] = useState('Ada');
    const [mail, setMail] = useState<Mail>();
    const [sentTo, setSentTo] = useState<string>();

    const write = () => run(async () => {
        setSentTo(undefined);
        setMail(bodyOf(await callApi<Mail>('POST', '/emails/welcome', { name })));
    });

    const send = () => run(async () => setSentTo((await start(sendWelcome, { name })).to));

    return <>
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); write(); }}>
            <Input aria-label="Name of the customer" required maxLength={40} value={name}
                onChange={event => setName(event.target.value)} />
            <Button type="submit" busy={busy}>Write the email</Button>
        </form>
        {mail && <>
            <div className="overflow-hidden rounded-lg border border-line text-sm">
                <p className="border-b border-line px-3 py-2 font-medium">{mail.subject}</p>
                {/* An email is a page of its own: the frame keeps its styles apart, the sandbox stops its scripts */}
                <iframe title="The email" srcDoc={mail.html} sandbox="" className="h-72 w-full bg-white" />
            </div>
            <Hint>As plain text: {mail.text}</Hint>
            <div className="flex flex-wrap items-center gap-3">
                <Button quiet busy={busy || !signedIn} onClick={send}>Send it to me</Button>
                {sentTo ? <Hint>Sent to {sentTo}.</Hint> : !signedIn && <SignIn />}
            </div>
        </>}
        <ConnectorFailure error={error} code={code} parameter="mail" />
    </>;
}
