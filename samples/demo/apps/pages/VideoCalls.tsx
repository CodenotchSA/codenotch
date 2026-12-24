import { useEffect, useRef, useState } from 'react';
import { useCodenotch, type IJoinedRoom, type IRoomMember } from '@codenotch/react';
import { CallLobby, type CallSignals } from '../../processes/call-lobby.process';
import { SignIn } from '../components/SignIn';
import { Button, Failure, Hint } from '../components/ui';
import { useWork } from '../lib/useWork';

/** The one call of the page: with which member, its offer while it rings here, whether it is connected. */
interface Call { with: string; offer?: string; live?: boolean }

export function VideoCalls() {
    const cn = useCodenotch();
    const { error, run } = useWork();
    const room = useRef<IJoinedRoom<CallSignals>>(undefined);
    const peer = useRef<RTCPeerConnection>(undefined);
    const camera = useRef<MediaStream>(undefined);
    const mine = useRef<HTMLVideoElement>(null);
    const theirs = useRef<HTMLVideoElement>(null);
    const [me, setMe] = useState<string>();
    const [members, setMembers] = useState<IRoomMember[]>([]);
    const [refused, setRefused] = useState<number>();
    // The call: `call` for the page to show, `now` for the handlers of the room to read
    const [call, setCall] = useState<Call>();
    const now = useRef<Call>(undefined);
    const update = (next?: Call) => {
        now.current = next;
        setCall(next);
    };

    // Ends the call on this page, and tells the page of the member `tell` when there is one
    const end = (tell?: string) => {
        if (tell) room.current?.send('hangUp', {}, { to: tell });
        peer.current?.close();
        peer.current = undefined;
        camera.current?.getTracks().forEach(track => track.stop());
        camera.current = undefined;
        for (const video of [mine.current, theirs.current]) if (video) video.srcObject = null;
        update(undefined);
    };

    // Connects to the browser of another member: to call it or, with its offer, to answer it
    const connect = async (other: string, offer?: string) => {
        if (!navigator.mediaDevices) throw new Error('A browser lends its camera to https, or to localhost.');
        update({ with: other });
        const connection = peer.current = new RTCPeerConnection();
        connection.ontrack = ({ streams }) => { theirs.current!.srcObject = streams[0]; };
        connection.onconnectionstatechange = () => {
            if (connection.connectionState === 'connected') update({ with: other, live: true });
            // The other page closed, or the network between the two is lost
            if (['disconnected', 'failed'].includes(connection.connectionState)) end();
        };

        // { audio: true } adds the microphone: two tabs of one computer then hear each other, and it whistles
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        // The call ended while the browser was asking for the camera
        if (peer.current !== connection) return stream.getTracks().forEach(track => track.stop());
        camera.current = mine.current!.srcObject = stream;
        stream.getTracks().forEach(track => connection.addTrack(track, stream));

        if (offer) await connection.setRemoteDescription({ type: 'offer', sdp: offer });
        await connection.setLocalDescription();
        // The description is complete once the browser has found the addresses it can be reached at
        while (connection.iceGatheringState !== 'complete')
            await new Promise(found => { connection.onicegatheringstatechange = found; });
        const { sdp } = connection.localDescription!;
        room.current!.send(offer ? 'answer' : 'offer', { sdp }, { to: other });
    };

    const start = (other: string, offer?: string) => run(() => connect(other, offer).catch(failure => {
        end(other);
        throw failure;
    }));

    useEffect(() => {
        const joined = cn.room(CallLobby, 'main').join();
        joined.on('ready', ready => {
            setMe(ready.member?.id);
            setMembers(ready.members);
        });
        joined.on('members', (members, change) => {
            setMembers(members);
            // The other one left before the two were connected
            const left = 'op' in change && change.op === 'leave' && change.member.id === now.current?.with;
            if (left && !now.current?.live) end();
        });
        // The JoinCallLobby process is for whoever is signed in: the host answers a visitor 401
        joined.on('refused', ({ status }) => setRefused(status));
        // It rings here. One call at a time: a page that is in one declines
        joined.on('offer', ({ sdp }, from) => {
            if (now.current) joined.send('hangUp', {}, { to: from! });
            else update({ with: from!, offer: sdp });
        });
        joined.on('answer', ({ sdp }, from) => {
            if (from === now.current?.with) void peer.current?.setRemoteDescription({ type: 'answer', sdp });
        });
        joined.on('hangUp', (_, from) => {
            if (from === now.current?.with) end();
        });
        room.current = joined;
        return () => {
            end();
            joined.leave();
        };
    }, [cn]);

    const others = members.filter(({ id }) => id !== me);
    const name = members.find(({ id }) => id === call?.with)?.user?.name ?? 'Someone';

    return <>
        <SignIn />
        {refused && <Hint>Calls are for the people who are signed in: the host answered {refused}.</Hint>}
        {me && !others.length && <Hint>
            Open this page in a second tab, or as someone else in a private window: each can call the other.
        </Hint>}
        <div className="flex flex-wrap gap-2">
            {others.map(({ id, user }) => <Button key={id} quiet disabled={!!call} onClick={() => start(id)}>
                Call {user?.name}
            </Button>)}
        </div>
        {call && <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
            {call.offer ? `${name} is calling` : call.live ? `In a call with ${name}` : `Reaching ${name}`}
            {call.offer && <Button onClick={() => start(call.with, call.offer)}>Answer</Button>}
            <Button quiet onClick={() => end(call.with)}>{call.offer ? 'Decline' : 'Hang up'}</Button>
        </div>}
        <div className="grid grid-cols-2 gap-2" hidden={!call || !!call.offer}>
            <video ref={theirs} aria-label="Their camera" autoPlay playsInline
                className="aspect-video w-full rounded-lg bg-sunk" />
            <video ref={mine} aria-label="Your camera" autoPlay playsInline muted
                className="aspect-video w-full rounded-lg bg-sunk" />
        </div>
        <Failure>{error}</Failure>
    </>;
}
