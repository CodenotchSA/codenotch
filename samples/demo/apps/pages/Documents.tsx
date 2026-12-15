import { useCallback, useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { Notes, type INote } from '../../documents/notes';
import { checkItem, saveNote } from '../../processes/save-note.process';
import { Button, Failure } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const NOTE = 'opening';

export function Documents() {
    const cn = useCodenotch();
    const { busy, error, run } = useWork();
    const [note, setNote] = useState<INote>();
    const [text, setText] = useState('');

    const read = useCallback(async () => {
        const found = await cn.doc(Notes).read(NOTE);
        if (!found) return;
        const { Title, Content, Checklist } = found;
        setNote({ Title, Content, Checklist });
        setText(JSON.stringify({ Title, Content, Checklist }, null, 2));
    }, [cn]);
    useEffect(() => { read().catch(() => undefined); }, [read]);

    const check = (item: number, done: boolean) => run(async () => {
        await start(checkItem, { id: NOTE, item, done });
        await read();
    });

    const save = () => run(async () => {
        await start(saveNote, { id: NOTE, note: JSON.parse(text) });
        await read();
    });

    return <>
        <div className="grid gap-5 md:grid-cols-2">
            <div>
                <p className="font-medium">{note?.Title}</p>
                <p className="text-sm text-muted">{note?.Content}</p>
                <ul className="mt-3 grid gap-2">
                    {note?.Checklist?.map(({ Text, Done }, item) => <li key={item}>
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                            <input type="checkbox" checked={Done} disabled={busy} onChange={event => check(item, event.target.checked)} className="size-4 accent-accent" />
                            <span className={Done ? 'text-muted line-through' : ''}>{Text}</span>
                        </label>
                    </li>)}
                </ul>
            </div>
            <div className="grid gap-3">
                <textarea aria-label="The note as JSON" value={text} spellCheck={false} onChange={event => setText(event.target.value)}
                    className="h-72 resize-y rounded-lg border border-line bg-sunk p-3 font-mono text-xs leading-relaxed outline-none transition focus:border-accent" />
                <div className="flex flex-wrap items-center gap-3">
                    <Button busy={busy} onClick={save}>Save</Button>
                    <span className="text-sm text-muted">Remove the title, or add a key, and save.</span>
                </div>
            </div>
        </div>
        <Failure>{error}</Failure>
    </>;
}
