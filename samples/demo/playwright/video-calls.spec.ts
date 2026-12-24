import { expect, test } from './fixtures';
import type { BrowserContext, Locator } from '@playwright/test';

// The page Video calls of the chapter People and apps, in the whole browser: a call goes from
// one page to the other as it does between two computers.
test.use({ channel: 'chromium' });

/** Gives the pages a picture that keeps changing in place of a camera, which a test machine does not have. */
async function drawCamera(context: BrowserContext) {
    await context.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = async () => {
            const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
            const pen = canvas.getContext('2d')!;
            setInterval(() => {
                pen.fillStyle = `hsl(${Date.now() / 10 % 360} 80% 50%)`;
                pen.fillRect(0, 0, canvas.width, canvas.height);
            }, 100);
            return canvas.captureStream();
        };
    });
}

/** The picture of a camera has arrived once its video has a size. */
const width = (camera: Locator) => camera.evaluate((video: HTMLVideoElement) => video.videoWidth);

test('a visitor is not let among the people to call', async ({ open }) => {
    const demo = await open('video-calls');
    await expect(demo.getByText('Calls are for the people who are signed in: the host answered 401.')).toBeVisible();
});

test.describe('signed in', () => {
    test.use({ signedIn: true });

    test('one page calls, the other answers, and each shows the camera of the other', async ({ open, page, context }) => {
        await drawCamera(context);
        const demo = await open('video-calls');
        const second = await context.newPage();
        await second.goto(page.url());
        const other = second.getByRole('region', { name: 'Try it' });

        // The page that calls shows its own camera, and it rings on the other, which shows none yet
        await demo.getByRole('button', { name: /^Call / }).click();
        await expect(demo.getByRole('status')).toContainText('Reaching ');
        await expect.poll(() => width(demo.getByLabel('Your camera'))).toBeGreaterThan(0);
        await expect(other.getByRole('status')).toContainText(' is calling');
        await expect(other.getByLabel('Their camera')).toBeHidden();
        await other.getByRole('button', { name: 'Answer' }).click();

        for (const side of [demo, other]) {
            await expect(side.getByRole('status')).toContainText('In a call with ');
            await expect.poll(() => width(side.getByLabel('Their camera'))).toBeGreaterThan(0);
        }

        // Hanging up on one page ends the call on both
        await demo.getByRole('button', { name: 'Hang up' }).click();
        await expect(demo.getByRole('status')).toHaveCount(0);
        await expect(other.getByRole('status')).toHaveCount(0);
        await expect(other.getByRole('button', { name: /^Call / })).toBeEnabled();
    });

    test('a call that is declined ends where it started', async ({ open, page, context }) => {
        await drawCamera(context);
        const demo = await open('video-calls');
        const second = await context.newPage();
        await second.goto(page.url());
        const other = second.getByRole('region', { name: 'Try it' });

        await demo.getByRole('button', { name: /^Call / }).click();
        await other.getByRole('button', { name: 'Decline' }).click();
        await expect(other.getByRole('status')).toHaveCount(0);
        await expect(demo.getByRole('status')).toHaveCount(0);
        await expect(demo.getByRole('alert')).toHaveCount(0);
    });
});
