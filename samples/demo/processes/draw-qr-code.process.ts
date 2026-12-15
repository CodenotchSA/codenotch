import { call, process } from '@codenotch/process';
import { qrCode } from '../activities/qr-code.activity';

export const drawQrCode = process<{ text: string }, { svg: string }>({
    id: 'DrawQrCode',
    description: 'Draws a QR code with an npm package.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, input) => {
        // A process imports no package: it asks an activity, and its result is recorded like any step
        return ctx.activity(qrCode, { text: input.text }, {
            timeout: 'PT10S',
            retry: { attempts: 3, interval: 'PT1S' },
        });
    },
});
