import { useEffect, useState } from 'react';
import { Failure, Hint, Input } from '../components/ui';
import { callApi } from '../lib/api';
import { pageUrl } from '../lib/route';

type Found = { count: number; contacts: { id: string; firstname: string; lastname: string; email: string | null }[] };

export function TypedQuery() {
    const [name, setName] = useState('');
    const [welcomed, setWelcomed] = useState(false);
    const [found, setFound] = useState<Found>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        // A slower answer to an earlier search never replaces a later one
        let current = true;
        callApi<Found>('GET', `/contacts?${new URLSearchParams({ name, welcomed: String(welcomed) })}`).then(({ status, body }) => {
            if (!current) return;
            setError(status === 200 ? undefined : `The host answered ${status}`);
            if (status === 200) setFound(body);
        }, failure => current && setError(String(failure)));
        return () => { current = false; };
    }, [name, welcomed]);

    return <>
        <div className="flex flex-wrap items-center gap-4">
            <Input aria-label="Name" placeholder="Search a name" value={name} onChange={event => setName(event.target.value)} className="w-64" />
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={welcomed} onChange={event => setWelcomed(event.target.checked)} className="accent-accent" />
                Welcomed only
            </label>
            {found && <span className="text-sm text-muted">{found.count} found</span>}
        </div>
        {found && found.count > 0 && <div className="max-h-72 overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-sunk text-muted">
                    <tr>{['First name', 'Last name', 'Email'].map(column => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr>
                </thead>
                <tbody>
                    {found.contacts.map(contact => <tr key={contact.id} className="border-t border-line">
                        <td className="px-3 py-2">{contact.firstname}</td>
                        <td className="px-3 py-2">{contact.lastname}</td>
                        <td className="px-3 py-2">{contact.email}</td>
                    </tr>)}
                </tbody>
            </table>
        </div>}
        {found?.count === 0 && <Hint>No contact here. The <a href={pageUrl('signals')} className="text-accent">Signals</a> page creates some.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
