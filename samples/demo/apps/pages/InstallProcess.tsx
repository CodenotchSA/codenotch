import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IAnnouncements } from '../../tables/announcements';
import { Failure, Hint } from '../components/ui';

export function InstallProcess() {
    const cn = useCodenotch(clientDbContext);
    const [announcements, setAnnouncements] = useState<IAnnouncements[]>([]);
    const [error, setError] = useState<string>();

    // The app reads the table itself: the access policy of the table opens it to anyone
    useEffect(() => {
        cn.tables.announcements.sort(announcement => announcement.PublishedAt, 'ASC').run()
            .then(setAnnouncements, failure => setError(String(failure)));
    }, [cn]);

    return <>
        <Hint>These rows were written when the project was installed.</Hint>
        <ul className="grid gap-3 sm:grid-cols-3">
            {announcements.map(({ Id, Title, Body }) => <li key={Id} className="rounded-lg bg-sunk p-4">
                <p className="font-medium">{Title}</p>
                <p className="mt-1 text-sm text-muted">{Body}</p>
            </li>)}
        </ul>
        <Failure>{error}</Failure>
    </>;
}
