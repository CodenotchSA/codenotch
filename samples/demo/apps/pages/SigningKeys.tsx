import { useState } from 'react';
import { issuePass } from '../../processes/issue-pass.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Table } from '../components/ui';
import { bodyOf, callApi } from '../lib/api';
import { forge, readPass, type Claims } from '../lib/pass';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function SigningKeys() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [checked, setChecked] = useState<{ pass: string; claims: Claims; valid: boolean }>();

    // What whoever receives a pass does: take the public key, and check
    const check = async (pass: string) => {
        const { keys: [key] } = bodyOf(await callApi<{ keys: JsonWebKey[] }>('GET', '/pass/keys'));
        setChecked({ pass, ...await readPass(pass, key) });
    };

    return <>
        <SignIn />
        <div className="flex flex-wrap gap-2">
            <Button busy={busy || !signedIn} onClick={() => run(async () => check((await start(issuePass, {})).pass))}>Give me a pass</Button>
            {checked && <Button quiet busy={busy} onClick={() => run(() => check(forge(checked.pass, { name: 'Someone else' })))}>Change the name in it</Button>}
        </div>
        <ConnectorFailure error={error} code={code} parameter="passKey" />
        {checked && <>
            <p role="status" className={`text-lg font-semibold ${checked.valid ? 'text-good' : 'text-bad'}`}>
                {checked.valid ? 'The key of the shop signed this pass' : 'This pass is a fake'}
            </p>
            <Table columns={['For', 'Until']} rows={[[checked.claims.name, new Date(checked.claims.exp * 1000).toLocaleTimeString()]]} />
            <pre aria-label="The pass" className="rounded-lg bg-sunk p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">{checked.pass}</pre>
        </>}
    </>;
}
