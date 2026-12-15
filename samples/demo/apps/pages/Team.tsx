import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { SignIn } from '../components/SignIn';
import { Hint, Table } from '../components/ui';
import { callApi, type Answer } from '../lib/api';

type Team = { granted: boolean; members: { name: string; email: string | null; internal: boolean; roles: string[] }[] };

export function Team() {
    const { clusterUrl = '', serviceName } = useCodenotch().env;
    const [answer, setAnswer] = useState<Answer<Team>>();

    useEffect(() => {
        callApi<Team>('GET', '/team').then(setAnswer, () => undefined);
    }, []);

    return <>
        <SignIn />
        {answer && (answer.status !== 200
            ? <Hint>An administrator of the project sees the list here.</Hint>
            : !answer.body.granted
                ? <Hint>The project does not have the permission users.read. <a href={`${clusterUrl}/portal/projects/${serviceName}?tab=permissions`}
                    target="_blank" rel="noreferrer" className="text-accent hover:text-accent-strong">Grant it in the portal</a></Hint>
                : <Table columns={['Name', 'Email', 'Who', 'Roles here']} rows={answer.body.members.map(({ name, email, internal, roles }) =>
                    [name, email, internal ? 'Your organization' : 'Customer', roles.join(', ')])} />)}
    </>;
}
