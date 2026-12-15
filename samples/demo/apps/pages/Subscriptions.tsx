import { useCallback, useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IClubEvents } from '../../tables/club-events';
import { Button, Failure, Hint, Table } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

type Subscription = { state: string; paidUntil: string; graceUntil: string | null };

const CHANGES: Record<string, string> = {
    'subscription.activated': 'Joined',
    'subscription.renewed': 'A minute more',
    'subscription.lapsed': 'What was paid is over',
    'subscription.expired': 'Ended',
};

const time = (instant: string) => new Date(instant).toLocaleTimeString();

function describe(subscription: Subscription | null) {
    if (subscription === null) return { title: 'Not a member', text: 'Join, and follow what happens.' };
    const { state, paidUntil, graceUntil } = subscription;
    return state === 'grace' && graceUntil
        ? { title: 'Member, with a payment late', text: `The rights stay until ${new Date(graceUntil).toLocaleDateString()}.` }
        : { title: 'Member', text: `Paid until ${time(paidUntil)}. The host looks every 30 seconds.` };
}

export function Subscriptions() {
    const cn = useCodenotch(clientDbContext);
    const { busy, error, run } = useWork();
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [events, setEvents] = useState<IClubEvents[]>([]);

    const read = useCallback(async () => {
        setSubscription(bodyOf(await callApi<Subscription | null>('GET', '/club')));
        setEvents(await cn.tables.club_events.sort('CreatedAt', 'DESC').take(6).run());
    }, [cn]);

    // Nobody tells the page when the host ends a subscription: it looks again
    useEffect(() => {
        const look = () => { read().catch(() => undefined); };
        look();
        const timer = setInterval(look, 2000);
        return () => clearInterval(timer);
    }, [read]);

    const change = (route: string) => run(async () => {
        bodyOf(await callApi('POST', route, {}));
        await read();
    });

    const { title, text } = describe(subscription);
    return <>
        <div role="status" className="rounded-lg bg-sunk p-4">
            <p className="text-sm text-muted">The coffee club, for Ada</p>
            <p className="text-2xl font-semibold">{title}</p>
            <p className="mt-1 text-sm text-muted">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
            <Button busy={busy} onClick={() => change('/club')}>{subscription ? 'Pay for a minute more' : 'Join for a minute'}</Button>
            <Button quiet busy={busy || subscription === null} onClick={() => change('/club/leave')}>Leave</Button>
        </div>
        <Failure>{error}</Failure>
        {events.length > 0 && <Table columns={['When', 'What the host said']}
            rows={events.map(({ CreatedAt, Type }) => [time(String(CreatedAt)), CHANGES[Type] ?? Type])} />}
        <Hint>
            <a href={`${cn.env.clusterUrl ?? ''}/portal/monetization?tab=subscriptions`} target="_blank" rel="noreferrer"
                className="text-accent hover:text-accent-strong">Choose in the portal</a> how long the rights stay after the end.
        </Hint>
    </>;
}
