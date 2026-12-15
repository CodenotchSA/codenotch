import { activity } from '@codenotch/process/activity';
import { renderSVG } from 'uqr';

// Runs on Node.js, beside the process, with the packages it imports. The network is open, the disk is not.
export const qrCode = activity(async (io, input: { text: string }) => {
    io.log.info('drawing a QR code', { length: input.text.length });
    return { svg: renderSVG(input.text) };
});
