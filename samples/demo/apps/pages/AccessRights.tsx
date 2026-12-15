import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { SignIn } from '../components/SignIn';
import { Table } from '../components/ui';

const READERS = [
    { table: 'products', readers: 'Everyone' },
    { table: 'suppliers', readers: 'The staff of your organization' },
    { table: 'accounts', readers: 'The processes of the project' },
] as const;

export function AccessRights() {
    const cn = useCodenotch(clientDbContext);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    // A development runtime lets a Dev of the project read and write all its tables, whatever their policy
    const devSeesAll = !cn.env.isProd && (cn.getLoggedUser()?.roles.includes('Dev') ?? false);

    // The page asks for the three tables alike: the host judges who is asking
    useEffect(() => {
        for (const { table } of READERS) {
            cn.tables[table].map(row => ({ rows: row.Count() })).first().then(
                found => setAnswers(previous => ({ ...previous, [table]: `${found?.rows ?? 0} rows` })),
                () => setAnswers(previous => ({ ...previous, [table]: 'Refused' })));
        }
    }, [cn]);

    return <>
        <SignIn />
        {devSeesAll && <p role="note" className="rounded-lg bg-accent-soft px-3 py-2 text-sm">
            You are a Dev of this project on a development runtime: you read every table of it, whatever its policy says.
            {' '}Sign in as someone else to see the policies at work. A production runtime applies them to a Dev too.
        </p>}
        <Table columns={['Table', 'Who may read it', 'What you get']} rows={READERS.map(({ table, readers }) => [
            <span className="font-mono text-xs">{table}</span>,
            readers,
            <span className={answers[table] === 'Refused' ? 'text-bad' : 'text-good'}>{answers[table]}</span>,
        ])} />
    </>;
}
