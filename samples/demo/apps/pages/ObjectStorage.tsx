import { useCallback, useEffect, useState } from 'react';
import { listSharedPrices, sharePrices } from '../../processes/share-prices.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { Button, Table } from '../components/ui';
import { projectUrl } from '../lib/api';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function ObjectStorage() {
    const { busy, error, code, run } = useWork();
    const [files, setFiles] = useState<{ key: string; size: number }[]>([]);

    const list = useCallback(async () => setFiles(await start(listSharedPrices, {})), []);
    useEffect(() => { void run(list); }, [run, list]);

    const share = () => run(async () => {
        await start(sharePrices, {});
        await list();
    });

    return <>
        <div><Button busy={busy} onClick={share}>Share the prices of the day</Button></div>
        <ConnectorFailure error={error} code={code} parameter="bucket" />
        {files.length > 0 && <Table
            columns={['Object', 'Bytes', '']}
            rows={files.map(({ key, size }) => [
                <span className="font-mono text-xs">{key}</span>,
                size,
                <a href={projectUrl(`/api/${key.replace('.csv', '')}`)} className="text-accent hover:text-accent-strong">Download</a>,
            ])} />}
    </>;
}
