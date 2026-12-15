import { useState } from 'react';
import { tellTeam } from '../../processes/team-chat.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Hint } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function Chat() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [text, setText] = useState<string>();

    const tell = () => run(async () => setText((await start(tellTeam, {})).text));

    return <>
        <SignIn />
        <div><Button busy={busy || !signedIn} onClick={tell}>Tell the team</Button></div>
        <ConnectorFailure error={error} code={code} parameter="team" />
        {text && <p role="status" className="rounded-lg bg-sunk p-4 text-sm">{text}</p>}
        <Hint>
            When Slack sends its events to the host, write <code className="font-mono">stock</code> in the channel: a process answers.
        </Hint>
    </>;
}
