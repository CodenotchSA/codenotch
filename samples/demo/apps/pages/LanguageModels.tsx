import { useState } from 'react';
import { takeOrder } from '../../processes/take-order.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Table, TextArea } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const MESSAGE = 'Hello! My parents loved the moka pot, so I need two more. '
    + 'And a pack of Earl Grey, please. Do you also sell umbrellas?';

export function LanguageModels() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [message, setMessage] = useState(MESSAGE);
    const [lines, setLines] = useState<{ product: string; quantity: number }[]>();

    const read = () => run(async () => setLines((await start(takeOrder, { message })).lines));

    return <>
        <SignIn />
        <TextArea aria-label="The message of the customer" value={message} maxLength={1000} className="h-24"
            onChange={event => setMessage(event.target.value)} />
        <div><Button busy={busy || !signedIn || !message.trim()} onClick={read}>Read the order</Button></div>
        <ConnectorFailure error={error} code={code} parameter="reader" />
        {lines && <Table columns={['Product', 'Quantity']} rows={lines.map(({ product, quantity }) => [product, quantity])} />}
    </>;
}
