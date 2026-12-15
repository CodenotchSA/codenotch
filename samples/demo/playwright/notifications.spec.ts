import { expect, test } from './fixtures';

// The page Notifications of the chapter People and apps. The headless shell of Chromium has no
// notifications: the whole browser has, once they are allowed.
test.use({ channel: 'chromium', permissions: ['notifications'] });

test('a visitor is asked to sign in before turning the notifications on', async ({ open }) => {
    const demo = await open('notifications');
    await expect(demo.getByRole('status')).toHaveText('A notification goes to a person: sign in first.');
    await expect(demo.getByRole('button', { name: 'Order a coffee' })).toBeDisabled();
});

test.describe('signed in', () => {
    test.use({ signedIn: true });

    test('a person signed in may turn the notifications on', async ({ open }) => {
        const demo = await open('notifications');
        await expect(demo.getByRole('status')).toHaveText(/They are (off|on) in this browser\./);
        await expect(demo.getByRole('button', { name: /Turn the notifications on|Turn them off/ })).toBeEnabled();
    });
});
