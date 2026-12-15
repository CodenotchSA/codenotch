import { useCallback, useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import { refundMug, sellMug } from '../../processes/sell-mug.process';
import type { IPayments } from '../../tables/payments';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Table } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const STATUSES: Record<string, string> = {
    pending: 'Waiting for the buyer', paid: 'Paid', canceled: 'Canceled', refunded: 'Refunded',
};

export function Payments() {
    const cn = useCodenotch(clientDbContext);
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [payments, setPayments] = useState<IPayments[]>([]);

    const read = useCallback(async () => {
        setPayments(await cn.tables.payments.sort('CreatedAt', 'DESC').take(6).run());
    }, [cn]);

    // The provider tells the project, and nobody tells the page: it looks again
    useEffect(() => {
        const look = () => { read().catch(() => undefined); };
        look();
        const timer = setInterval(look, 2000);
        return () => clearInterval(timer);
    }, [read]);

    const buy = () => run(async () => {
        const { redirectUrl } = await start(sellMug, {});
        window.location.assign(redirectUrl);
    });

    const refund = (id: string) => run(async () => {
        await start(refundMug, { id });
        await read();
    });

    return <>
        <div><Button busy={busy} onClick={buy}>Buy a mug, CHF 18.00</Button></div>
        <ConnectorFailure error={error} code={code} parameter="payments" />
        {payments.length > 0 && <Table
            columns={['When', 'Payment', '']}
            rows={payments.map(({ Id, CreatedAt, Status }) => [
                new Date(String(CreatedAt)).toLocaleTimeString(),
                STATUSES[Status] ?? Status,
                Status === 'paid' && <Button quiet busy={busy || !signedIn} onClick={() => refund(Id)}>Refund</Button>,
            ])} />}
        {!signedIn && payments.some(({ Status }) => Status === 'paid') && <SignIn />}
    </>;
}
