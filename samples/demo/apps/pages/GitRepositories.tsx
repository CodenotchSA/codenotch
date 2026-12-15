import { useCallback, useEffect, useState } from 'react';
import { openRecipe, saveRecipe } from '../../processes/recipe.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Hint, Table, TextArea } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Recipe = { text: string; version: string; changes: { by: string; at: string; version: string }[] };

const FIRST_TEXT = '# Cappuccino\n\n1. One espresso\n2. Hot milk\n3. Foam on top\n';

export function GitRepositories() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [recipe, setRecipe] = useState<Recipe | null>(null);
    const [text, setText] = useState(FIRST_TEXT);

    const open = useCallback(async () => {
        const opened = await start(openRecipe, {});
        setRecipe(opened);
        if (opened) setText(opened.text);
    }, []);
    useEffect(() => { void run(open); }, [run, open]);

    const save = () => run(async () => {
        await start(saveRecipe, { text, version: recipe?.version });
        await open();
    });

    return <>
        <SignIn />
        <TextArea aria-label="The recipe" value={text} spellCheck={false} className="h-40 font-mono"
            onChange={event => setText(event.target.value)} />
        <div className="flex flex-wrap gap-3">
            <Button busy={busy || !signedIn} onClick={save}>Commit the recipe</Button>
            <Button quiet busy={busy} onClick={() => run(open)}>Open it again</Button>
        </div>
        <ConnectorFailure error={error} code={code} parameter="recipes" />
        {recipe && <Table
            columns={['When', 'Who', 'Version']}
            rows={recipe.changes.map(({ at, by, version }) => [
                new Date(at).toLocaleString(), by, <span className="font-mono text-xs">{version.slice(0, 10)}</span>,
            ])} />}
        {recipe && <Hint>Open this page in two tabs, and commit in both: the second one is refused.</Hint>}
    </>;
}
