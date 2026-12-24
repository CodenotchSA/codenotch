import { useState } from 'react';
import { sortProducts } from '../../processes/sort-products.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Hint, Table } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

export function Programs() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [names, setNames] = useState<string[]>();

    const sort = () => run(async () => setNames((await start(sortProducts, {})).names));

    return <>
        <SignIn />
        <div>
            <Button busy={busy || !signedIn} onClick={sort}>Sort the products</Button>
        </div>
        <ConnectorFailure error={error} code={code} parameter="sorter" />
        {names && <>
            <Table columns={['Product']} rows={names.map(name => [name])} />
            <Hint>In the order the program of the host printed them.</Hint>
        </>}
    </>;
}
