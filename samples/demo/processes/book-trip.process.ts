import { call, process, ProcessError } from '@codenotch/process';
import { TripLines } from '../tables/trip-lines';

export const bookTrip = process<{ trip: string; hotelIsFull: boolean }, void>({
    id: 'BookTrip',
    description: 'Books a flight, then a hotel, and undoes the flight when the hotel is full.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, input) => {
        const addLine = (Label: string, Amount: number, options?: { undoOnFailure: boolean }) =>
            ctx.table(TripLines).write(ctx.uuid(), { Trip: input.trip, Label, Amount }, options);

        // The platform takes this write back if the run fails later
        await addLine('Flight', 180, { undoOnFailure: true });

        // A payment is not erased, it is refunded: you say how, once it has succeeded
        await addLine('Payment', -180);
        ctx.onCompensate(() => addLine('Refund', 180));

        await ctx.wait('PT3S');

        // An error that nobody catches fails the run, and what is above is undone, the last first
        if (input.hotelIsFull)
            throw new ProcessError('trip.hotelFull', { message: 'The hotel is full.' });

        await addLine('Hotel', 320, { undoOnFailure: true });
    },
});
