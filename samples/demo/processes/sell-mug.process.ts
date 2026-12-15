import {
    call, connectorEvent, process,
    type PaymentFailedEvent, type PaymentSucceededEvent, type RefundSucceededEvent,
} from '@codenotch/process';
import { Payments } from '../tables/payments';

type PaymentEvent = PaymentSucceededEvent | PaymentFailedEvent | RefundSucceededEvent;

export const sellMug = process<Record<string, never>, { redirectUrl: string }>({
    id: 'SellMug',
    description: 'Sells a mug, and gives the address where the buyer pays.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        const id = ctx.uuid();
        const page = `${ctx.project.baseUrl}/features/#/payments`;

        // The buyer pays on a page of the provider: no card number ever comes here
        const { redirectUrl, paymentRef } = await ctx.payment().checkout({
            reference: id,
            productName: 'Coffee mug',
            // In the smallest unit of the currency: 18 francs
            amountMinor: 1800,
            currency: 'chf',
            successUrl: page,
            cancelUrl: page,
        });

        await ctx.table(Payments).write(id, { PaymentRef: paymentRef, Status: 'pending' });
        return { redirectUrl };
    },
});

// The provider tells what happens to a payment, and this process starts, with the buyer or without
export const recordPayment = process<PaymentEvent, void>({
    id: 'RecordPayment',
    description: 'Writes down where a payment stands, each time the provider tells.',
    trigger: [
        connectorEvent.payment.succeeded(),
        connectorEvent.payment.failed(),
        connectorEvent.payment.refundSucceeded(),
    ],
    run: async (ctx, { payload: { paymentRef } }) => {
        if (!paymentRef) return;

        // Another project may sell through the same provider: its payments are not here
        const [payment] = await ctx.table(Payments).filter(row => row.PaymentRef.Equal(paymentRef)).run();
        if (payment === undefined) return;

        // An event says that something happened. What is true now, the provider is asked
        const { status } = await ctx.payment().get(paymentRef);
        await ctx.table(Payments).write(payment.Id, { Status: status });
    },
});

export const refundMug = process<{ id: string }, void>({
    id: 'RefundMug',
    description: 'Gives the money of a mug back.',
    auth: { scope: 'internal' },
    trigger: call(),
    run: async (ctx, { id }) => {
        const { PaymentRef } = await ctx.table(Payments).require(id);
        await ctx.payment().refund(PaymentRef);

        // Some providers take days, and send an event once it is done
        const { status } = await ctx.payment().get(PaymentRef);
        await ctx.table(Payments).write(id, { Status: status });
    },
});
