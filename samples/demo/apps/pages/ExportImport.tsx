import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { Failure, Select } from '../components/ui';
import { projectUrl } from '../lib/api';

const STORES = ['products', 'orders', 'order_lines', 'articles', 'notes'];

export function ExportImport() {
    const { clusterUrl = '' } = useCodenotch().env;
    const [store, setStore] = useState(STORES[0]);
    const [format, setFormat] = useState('csv');
    const [file, setFile] = useState('');
    const [error, setError] = useState<string>();
    const address = projectUrl(`/export/${store}?format=${format}`);

    useEffect(() => {
        // A slower answer to an earlier choice never replaces a later one
        let current = true;
        fetch(address).then(async response => {
            const text = await response.text();
            if (!current) return;
            setError(response.ok ? undefined : `The host answered ${response.status}`);
            setFile(response.ok ? text : '');
        }, failure => current && setError(String(failure)));
        return () => { current = false; };
    }, [address]);

    return <>
        <div className="flex flex-wrap items-center gap-3">
            <Select aria-label="Table or document store" value={store} onChange={event => setStore(event.target.value)}>
                {STORES.map(name => <option key={name}>{name}</option>)}
            </Select>
            <Select aria-label="Format" value={format} onChange={event => setFormat(event.target.value)}>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
            </Select>
            <a href={address} download className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-strong">Download</a>
            <a href={`${clusterUrl}/portal/data-explorer`} target="_blank" rel="noreferrer" className="text-sm text-accent hover:text-accent-strong">Import a file in the portal</a>
        </div>
        <pre aria-label="The file" className="max-h-72 overflow-auto rounded-lg bg-sunk p-3 font-mono text-xs leading-relaxed">{file}</pre>
        <Failure>{error}</Failure>
    </>;
}
