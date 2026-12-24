import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { useCodenotch, type IJoinedRoom, type IRoomMember } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { Whiteboard as Room, clearWhiteboard, keepShape } from '../../processes/whiteboard.process';
import type { PageMessages, ProcessMessages, Shape } from '../../processes/whiteboard.process';
import { SignIn } from '../components/SignIn';
import { Button, Failure, Hint } from '../components/ui';
import { newId } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Pointer = PageMessages['pointer'];

const COLORS: Record<Shape['Color'], string> = {
    red: '#e5484d', orange: '#d9860a', green: '#2c9a57', blue: '#2f7fe0', violet: '#8e5bd6',
};
const NAMES = Object.keys(COLORS) as Shape['Color'][];

/** The board as everyone sees it, and what this page does to it. */
function useBoard() {
    const cn = useCodenotch(clientDbContext);
    const { error, run } = useWork();
    const room = useRef<IJoinedRoom<PageMessages, ProcessMessages>>(undefined);
    const mine = useRef<Pointer>(undefined);
    const [me, setMe] = useState<string>();
    const [members, setMembers] = useState<IRoomMember[]>([]);
    const [pointers, setPointers] = useState<Record<string, Pointer>>({});
    const [shapes, setShapes] = useState<Record<string, Shape>>({});

    // By its key, a shape takes the place of what it was a moment ago
    const put = useCallback((shape: Shape) => setShapes(previous => ({ ...previous, [shape.Key]: shape })), []);

    useEffect(() => {
        const joined = cn.room(Room, 'main').join();
        // At each connection, the first one and the ones after a cut: the table has what was missed
        joined.on('ready', ready => run(async () => {
            setMe(ready.member?.id);
            setMembers(ready.members);
            setShapes({});
            const kept = await cn.tables.shapes.run();
            // What the others drew while the table was read stays
            setShapes(drawn => ({ ...Object.fromEntries(kept.map(shape => [shape.Key, shape])), ...drawn }));
        }));
        joined.on('members', setMembers);
        joined.on('pointer', (pointer, from) => {
            setPointers(previous => ({ ...previous, [from!]: pointer }));
            if (pointer.shape) put(pointer.shape);
        });
        joined.on('kept', put);
        joined.on('cleared', () => setShapes({}));
        room.current = joined;

        // A mouse moves faster than a page may send: the others get its last move, 20 times a second
        const timer = setInterval(() => {
            if (mine.current) joined.send('pointer', mine.current);
            mine.current = undefined;
        }, 50);
        return () => { clearInterval(timer); joined.leave(); };
    }, [cn, put, run]);

    return {
        me, members, pointers, shapes, error,
        show: (pointer: Pointer) => {
            mine.current = pointer;
            if (pointer.shape) put(pointer.shape);
        },
        keep: (shape: Shape) => run(() => start(keepShape, shape)),
        clear: () => run(() => start(clearWhiteboard, {})),
    };
}

/** Where a shape starts. */
const startOf = ({ Points }: Shape) => Points.split(' ')[0].split(',').map(Number);

export function Whiteboard() {
    const { me, members, pointers, shapes, error, show, keep, clear } = useBoard();
    const [color, setColor] = useState(() => NAMES[Math.floor(Math.random() * NAMES.length)]);
    const [writes, setWrites] = useState(false);
    const line = useRef<Shape>(undefined);
    const [text, setText] = useState<Shape>();

    // The board measures 1600 by 900 for everyone, whatever the size of their screen
    const at = ({ clientX, clientY, currentTarget }: MouseEvent<SVGSVGElement>) => {
        const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(currentTarget.getScreenCTM()!.inverse());
        return { x: Math.round(x), y: Math.round(y) };
    };

    const begin = (event: MouseEvent<SVGSVGElement>) => {
        const { x, y } = at(event);
        // The same point twice: a click alone leaves a dot
        line.current = { Key: newId(), Color: color, Points: `${x},${y} ${x},${y}`, Text: null };
        show({ x, y, color, shape: line.current });
    };

    const move = (event: MouseEvent<SVGSVGElement>) => {
        const { x, y } = at(event);
        if (line.current) line.current = { ...line.current, Points: `${line.current.Points} ${x},${y}` };
        show({ x, y, color, shape: line.current });
        // A message holds 16 KB: a very long line goes on as another one
        if (line.current && line.current.Points.length > 8000) { end(); begin(event); }
    };

    const end = () => {
        if (line.current) keep(line.current);
        line.current = undefined;
    };

    const write = (shape: Shape) => {
        const [x, y] = startOf(shape);
        setText(shape);
        show({ x, y, color: shape.Color, shape });
    };

    const endText = () => {
        if (text?.Text?.trim()) keep(text);
        setText(undefined);
    };

    return <>
        <div className="flex flex-wrap items-center gap-2">
            <Button quiet={writes} aria-pressed={!writes} onClick={() => setWrites(false)}>Draw</Button>
            <Button quiet={!writes} aria-pressed={writes} onClick={() => setWrites(true)}>Write</Button>
            {NAMES.map(name => <button key={name} type="button" aria-label={name} aria-pressed={name === color}
                onClick={() => setColor(name)} style={{ background: COLORS[name] }}
                className="size-7 cursor-pointer rounded-full border-4 border-surface aria-pressed:outline-2 aria-pressed:outline-ink" />)}
            <Button quiet onClick={clear}>Clear the board</Button>
            <span role="status" className="ml-auto text-sm text-muted">{me ? `${members.length} at the board` : 'Joining'}</span>
        </div>
        <svg role="img" aria-label="Board" viewBox="0 0 1600 900" fontSize={36} dominantBaseline="central"
            className={`touch-none rounded-lg border border-line select-none ${writes ? 'cursor-text' : 'cursor-crosshair'}`}
            onPointerDown={event => {
                if (writes || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                begin(event);
            }}
            onPointerMove={move} onPointerUp={end} onPointerCancel={end}
            onClick={event => {
                const { x, y } = at(event);
                if (writes) write({ Key: newId(), Color: color, Points: `${x},${y}`, Text: '' });
            }}>
            {Object.values(shapes).filter(({ Key }) => Key !== text?.Key).map(shape => <Drawn key={shape.Key} shape={shape} />)}
            {text && <foreignObject x={startOf(text)[0]} y={startOf(text)[1] - 30} width={1600 - startOf(text)[0]} height={60}>
                <input key={text.Key} autoFocus spellCheck={false} aria-label="Text" maxLength={80}
                    value={text.Text ?? ''} style={{ color: COLORS[text.Color] }} className="h-full w-full outline-none"
                    onClick={event => event.stopPropagation()}
                    onChange={event => write({ ...text, Text: event.target.value })}
                    onBlur={endText} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
            </foreignObject>}
            {members.filter(({ id }) => id !== me && pointers[id]).map(({ id, user }) =>
                <OtherPointer key={id} name={user?.name ?? 'Guest'} pointer={pointers[id]} />)}
        </svg>
        {/* Whoever is signed in has their name on their pointer */}
        <SignIn />
        {me && members.length < 2 && <Hint>
            Open this page in a second window, next to this one: each one sees the pointer of the other, and what it draws.
        </Hint>}
        <Failure>{error}</Failure>
    </>;
}

function Drawn({ shape }: { shape: Shape }) {
    const [x, y] = startOf(shape);
    return shape.Text === null
        ? <polyline points={shape.Points} fill="none" stroke={COLORS[shape.Color]} strokeWidth={5}
            strokeLinecap="round" strokeLinejoin="round" />
        : <text x={x} y={y} fill={COLORS[shape.Color]}>{shape.Text}</text>;
}

/** The pointer of someone else. It glides from one place to the next, which come 50 ms apart. */
const OtherPointer = ({ name, pointer: { x, y, color } }: { name: string; pointer: Pointer }) =>
    <g aria-label={`Pointer of ${name}`} fill={COLORS[color]} style={{ transform: `translate(${x}px, ${y}px)` }}
        className="pointer-events-none transition-transform duration-75 ease-linear">
        <path d="M0 0v30l8-7h12z" />
        <text x={18} y={42} fontSize={22}>{name}</text>
    </g>;
