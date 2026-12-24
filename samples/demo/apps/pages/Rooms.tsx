import { useEffect, useRef, useState } from 'react';
import { useCodenotch, type IJoinedRoom, type IRoomMember } from '@codenotch/react';
import { Counter } from '../../processes/counter.process';
import { Button, Failure, Hint } from '../components/ui';
import { callApi } from '../lib/api';
import { useWork } from '../lib/useWork';

const DRINKS = ['An espresso', 'A flat white', 'A cortado', 'A filter coffee'];

export function Rooms() {
    const cn = useCodenotch();
    const { busy, error, run } = useWork();
    const room = useRef<IJoinedRoom<{ cheer: { emoji: string } }, { served: { drink: string } }>>(undefined);
    const [me, setMe] = useState<string>();
    const [members, setMembers] = useState<IRoomMember[]>([]);
    const [heard, setHeard] = useState<{ id: number; text: string }[]>([]);

    // The library opens the connection again by itself when it drops. Leaving the page closes it
    useEffect(() => {
        const hear = (text: string) => setHeard(previous => [{ id: Date.now() + Math.random(), text }, ...previous].slice(0, 6));
        const joined = cn.room(Counter, 'bar').join();
        joined.on('ready', ready => {
            setMe(ready.member?.id);
            setMembers(ready.members);
        });
        joined.on('members', setMembers);
        // From another page, straight through the room: no process ran
        joined.on('cheer', ({ emoji }, from) => hear(`${emoji} from ${from}`));
        // From the ServeDrink process
        joined.on('served', ({ drink }) => hear(`${drink} is served`));
        room.current = joined;
        return () => joined.leave();
    }, [cn]);

    // A page does not receive its own messages
    const cheer = () => room.current?.send('cheer', { emoji: '👏' });

    const serve = () => run(async () => {
        const drink = DRINKS[Math.floor(Math.random() * DRINKS.length)];
        const { status } = await callApi('POST', '/counters/bar/drinks', { drink });
        if (status >= 400) throw new Error(`The host answered ${status}`);
    });

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Button onClick={cheer}>Cheer the others</Button>
            <Button busy={busy} quiet onClick={serve}>Serve a drink</Button>
            <span role="status" className="flex items-center gap-2 text-sm text-muted">
                <span className={`size-2 rounded-full ${me ? 'bg-good' : 'bg-line'}`} />
                {me ? `${members.length} at the counter` : 'Joining'}
            </span>
        </div>
        <ul className="flex flex-wrap gap-2">
            {members.map(({ id }) => <li key={id} className="rounded-lg bg-sunk px-3 py-1 font-mono text-xs">
                {id}{id === me && ' (you)'}
            </li>)}
        </ul>
        {members.length < 2 && <Hint>Open this page in a second tab: each one sees the other arrive, and its cheers.</Hint>}
        <ul className="grid gap-2">
            {heard.map(({ id, text }) => <li key={id} className="rounded-lg bg-sunk px-3 py-2 text-sm">{text}</li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
