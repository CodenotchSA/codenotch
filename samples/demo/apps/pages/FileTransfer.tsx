import { useState } from 'react';
import { orderSupplies } from '../../processes/order-supplies.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Table } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function FileTransfer() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [files, setFiles] = useState<{ path: string; size: number }[]>([]);

    const order = () => run(async () => setFiles(await start(orderSupplies, {})));

    return <>
        <SignIn />
        <div><Button busy={busy || !signedIn} onClick={order}>Order what is running out</Button></div>
        <ConnectorFailure error={error} code={code} parameter="supplier" />
        {files.length > 0 && <Table columns={['On the server of the supplier', 'Bytes']}
            rows={files.map(({ path, size }) => [<span className="font-mono text-xs">{path}</span>, size])} />}
    </>;
}
