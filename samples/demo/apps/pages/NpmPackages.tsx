import { useState, type FormEvent } from 'react';
import { drawQrCode } from '../../processes/draw-qr-code.process';
import { Button, Failure, Input } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function NpmPackages() {
    const { busy, error, run } = useWork();
    const [text, setText] = useState('https://codenotch.com');
    const [drawn, setDrawn] = useState<{ text: string; svg: string }>();

    const draw = (event: FormEvent) => {
        event.preventDefault();
        return run(async () => setDrawn({ text, ...await start(drawQrCode, { text }) }));
    };

    return <>
        <form onSubmit={draw} className="flex flex-wrap gap-2">
            <Input required aria-label="Text" maxLength={500} value={text} onChange={event => setText(event.target.value)} className="flex-1" />
            <Button type="submit" busy={busy}>Draw its QR code</Button>
        </form>
        {drawn && <img alt={`QR code of ${drawn.text}`} src={`data:image/svg+xml,${encodeURIComponent(drawn.svg)}`} className="size-48 rounded-lg border border-line" />}
        <Failure>{error}</Failure>
    </>;
}
