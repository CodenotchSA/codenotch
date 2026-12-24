import { useEffect, useRef, useState } from 'react';
import { useCodenotch, type IJoinedRoom, type IRoomMember } from '@codenotch/react';
import { Lounge, type LoungeMessages } from '../../processes/lounge.process';
import { SignIn } from '../components/SignIn';
import { Button, Hint, Input, Select } from '../components/ui';

interface Line { id: number; from: string; text: string; aside?: string }

export function PeopleChat() {
    const cn = useCodenotch();
    const room = useRef<IJoinedRoom<LoungeMessages>>(undefined);
    const [me, setMe] = useState<string>();
    const [members, setMembers] = useState<IRoomMember[]>([]);
    const [refused, setRefused] = useState<number>();
    const [lines, setLines] = useState<Line[]>([]);
    const [to, setTo] = useState('');
    const [text, setText] = useState('');

    const add = (from: string, text: string, aside?: string) => setLines(previous =>
        [{ id: Date.now() + Math.random(), from, text, aside }, ...previous].slice(0, 20));

    useEffect(() => {
        const joined = cn.room(Lounge, 'main').join();
        // A message comes with the id of the member who sent it. The presence of the room is
        // 'full': a member has the user it is signed in as
        const nameOf = (id?: string | null) =>
            joined.members.find(member => member.id === id)?.user?.name ?? 'Someone';
        joined.on('ready', ready => {
            setMe(ready.member?.id);
            setMembers(ready.members);
        });
        joined.on('members', setMembers);
        // The JoinLounge process is for whoever is signed in: the host answers a visitor 401
        joined.on('refused', ({ status }) => setRefused(status));
        joined.on('say', ({ text }, from) => add(nameOf(from), text));
        joined.on('whisper', ({ text }, from) => add(nameOf(from), text, 'to you only'));
        room.current = joined;
        return () => joined.leave();
    }, [cn]);

    // A member is a connection: someone with the page open twice is there twice
    const others = members.filter(({ id }) => id !== me);
    // The one member the message goes to. Everyone, when none is chosen or the one chosen left
    const one = others.find(({ id }) => id === to);

    const send = () => {
        if (one) room.current?.send('whisper', { text }, { to: one.id });
        else room.current?.send('say', { text });
        // A page does not receive its own messages
        add('You', text, one && `to ${one.user?.name} only`);
        setText('');
    };

    return <>
        <SignIn />
        {refused && <Hint>The lounge is for the people who are signed in: the host answered {refused}.</Hint>}
        <p role="status" className="text-sm text-muted">
            {me ? `${members.length} in the lounge` : !refused && 'Joining'}
        </p>
        <ul className="flex flex-wrap gap-2">
            {members.map(({ id, user }) => <li key={id} className="rounded-lg bg-sunk px-3 py-1 text-sm">
                {user?.name}{id === me && ' (you)'}
            </li>)}
        </ul>
        {me && !others.length && <Hint>
            Open this page in a second tab, or as someone else in a private window: each one sees the other.
        </Hint>}
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); send(); }}>
            <Select aria-label="To" value={one?.id ?? ''} onChange={event => setTo(event.target.value)}>
                <option value="">Everyone</option>
                {others.map(({ id, user }) => <option key={id} value={id}>{user?.name}</option>)}
            </Select>
            <Input aria-label="Message" className="flex-1" value={text}
                onChange={event => setText(event.target.value)} />
            <Button type="submit" disabled={!me || !text.trim()}>Send</Button>
        </form>
        <ul aria-label="Messages" className="grid gap-2 text-sm">
            {lines.map(({ id, from, text, aside }) => <li key={id} className="rounded-lg bg-sunk px-3 py-2">
                <span className="font-medium">{from}</span>
                {aside && <span className="text-muted"> ({aside})</span>}: {text}
            </li>)}
        </ul>
    </>;
}
