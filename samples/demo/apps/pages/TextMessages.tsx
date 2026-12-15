import { useState } from 'react';
import { coffeeReady } from '../../processes/coffee-ready.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Hint, Input } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function TextMessages() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [phone, setPhone] = useState('');
    const [sentTo, setSentTo] = useState<string>();

    const send = () => run(async () => {
        setSentTo(undefined);
        await start(coffeeReady, { phone });
        setSentTo(phone);
    });

    return <>
        <SignIn />
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); send(); }}>
            <Input aria-label="Your phone number" type="tel" required pattern="\+[0-9]{6,15}" title="+41791234567"
                placeholder="+41791234567" value={phone} onChange={event => setPhone(event.target.value)} />
            <Button type="submit" busy={busy || !signedIn}>Tell me my coffee is ready</Button>
        </form>
        <ConnectorFailure error={error} code={code} parameter="texts" />
        {sentTo && <Hint>Sent to {sentTo}.</Hint>}
    </>;
}
