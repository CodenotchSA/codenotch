import { useEffect, useState } from 'react';
import { useCodenotch, type PushState } from '@codenotch/react';
import { announceOrder } from '../../processes/announce-order.process';
import { SignIn } from '../components/SignIn';
import { Button, Failure, Hint } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const STATES: Record<PushState, string> = {
    unsupported: 'This browser cannot receive them here: it takes https, or localhost.',
    denied: 'You blocked them for this site. The settings of the browser allow them again.',
    signedOut: 'A notification goes to a person: sign in first.',
    unsubscribed: 'They are off in this browser.',
    subscribed: 'They are on in this browser.',
};

export function Notifications() {
    const { push } = useCodenotch();
    const turn = useWork();
    const order = useWork();
    const [state, setState] = useState<PushState>();
    const [sent, setSent] = useState<number>();

    useEffect(() => { push.state().then(setState, () => setState('unsupported')); }, [push]);

    const on = state === 'subscribed';
    // The browser asks the person, which it only does on a click
    const turnOnOrOff = () => turn.run(async () => {
        await (on ? push.unsubscribe() : push.subscribe());
        setState(await push.state());
        setSent(undefined);
    });

    // The process answers once it has sent the notification
    const orderCoffee = () => order.run(async () => setSent((await start(announceOrder, {})).sent));

    return <>
        <SignIn />
        <div className="flex flex-wrap gap-2">
            <Button quiet={on} busy={turn.busy || !(on || state === 'unsubscribed')} onClick={turnOnOrOff}>
                {on ? 'Turn them off' : 'Turn the notifications on'}
            </Button>
            <Button quiet={!on} busy={order.busy || !on} onClick={orderCoffee}>Order a coffee</Button>
        </div>
        <div role="status"><Hint>
            {order.busy ? 'Ready in five seconds. Go to another window.'
                : sent !== undefined ? `Sent to ${sent} ${sent === 1 ? 'browser' : 'browsers'}.`
                : state && STATES[state]}
        </Hint></div>
        <Failure>{turn.error ?? order.error}</Failure>
    </>;
}
