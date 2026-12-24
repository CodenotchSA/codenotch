import { useState, type FormEvent } from 'react';
import { searchTheWeb } from '../../processes/search-the-web.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Input } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function WebSearch() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [question, setQuestion] = useState('When is the coffee harvest in Ethiopia?');
    const [found, setFound] = useState<{ answer: string; sources: { url: string; title?: string }[] }>();

    const search = (event: FormEvent) => {
        event.preventDefault();
        return run(async () => setFound(await start(searchTheWeb, { question })));
    };

    return <>
        <SignIn />
        <form onSubmit={search} className="flex flex-wrap gap-2">
            <Input required aria-label="The question" maxLength={300} value={question} onChange={event => setQuestion(event.target.value)} className="flex-1" />
            <Button type="submit" busy={busy || !signedIn}>Search the web</Button>
        </form>
        <ConnectorFailure error={error} code={code} parameter="reader" />
        {found && <>
            <p role="status" className="rounded-lg bg-sunk p-4 text-sm leading-relaxed">{found.answer}</p>
            <ul className="space-y-1 text-sm">
                {found.sources.map(({ url, title }) => <li key={url}>
                    <a href={url} target="_blank" rel="noreferrer" className="text-accent hover:text-accent-strong">{title ?? url}</a>
                </li>)}
            </ul>
        </>}
    </>;
}
