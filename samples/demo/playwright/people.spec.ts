import { expect, expectResult, test } from './fixtures';
import type { Locator } from '@playwright/test';

// The chapter People and apps: sign-in and roles, questions to a person, users, the installable
// app, translations, parameters. The notifications have a file of their own.

/** The roles the page says the person signed in holds. */
async function rolesOf(demo: Locator) {
    const said = await demo.getByText(/You are signed in as .*, with the roles: /).innerText();
    return /with the roles: (.*?)\.(\s|$)/.exec(said)![1].split(', ');
}

test.describe('a visitor', () => {
    test('a visitor calls the route open to everyone, and is asked to sign in for the others', async ({ open }) => {
        const demo = await open('sign-in');
        await expect(demo.getByText('You are not signed in.')).toBeVisible();
        await expect(demo.getByRole('row', { name: /\/shop\/hours/ })).toContainText('200, Open from 7 to 18');
        await expect(demo.getByRole('row', { name: /\/shop\/card/ })).toContainText('401, not signed in');
        await expect(demo.getByRole('row', { name: /\/shop\/till/ })).toContainText('401, not signed in');
    });

    test('a visitor does not see the users', async ({ open }) => {
        const demo = await open('users');
        await expect(demo.getByText('An administrator of the project sees the list here.')).toBeVisible();
    });
});

test.describe('a person signed in', () => {
    test.use({ signedIn: true });

    test('a person signed in calls the routes the roles allow', async ({ open }) => {
        const demo = await open('sign-in');
        const roles = await rolesOf(demo);
        await expect(demo.getByRole('row', { name: /\/shop\/hours/ })).toContainText('200, Open from 7 to 18');
        await expect(demo.getByRole('row', { name: /\/shop\/card/ })).toContainText('200, The card of ');
        await expect(demo.getByRole('row', { name: /\/shop\/till/ }))
            .toContainText(roles.includes('Admin') ? '200, The till, opened by ' : '403, not allowed');
    });

    test('an administrator sees the users, once the project may read them', async ({ open }) => {
        const demo = await open('users');
        const roles = await rolesOf(demo);
        if (!roles.includes('Admin')) {
            await expect(demo.getByText('An administrator of the project sees the list here.')).toBeVisible();
            return;
        }
        // users.read is an optional permission: granted on the deployment or in the portal, or not
        await expect(demo.getByRole('table').or(demo.getByText('The project does not have the permission users.read.'))).toBeVisible();
        if (await demo.getByRole('table').isVisible()) {
            await expect(demo.getByRole('columnheader')).toHaveText(['Name', 'Email', 'Who', 'Roles here']);
        }
    });
});

test('a question waits for the person who has its link, and goes on with the answer', async ({ open, page }) => {
    const demo = await open('questions');
    await expect(demo.getByRole('combobox', { name: 'Who decides' })).toHaveValue('link');
    await demo.getByRole('button', { name: 'Ask for 20 % off' }).click();

    await expectResult(demo, demo.getByRole('status'));
    await expect(demo.getByRole('status')).toContainText('20 % off for Ada?');
    await expect(demo.getByRole('status')).toContainText('The process waits for the answer.');

    // Whoever has the link answers, signed in or not
    const opened = page.waitForEvent('popup');
    await demo.getByRole('link', { name: 'Answer it' }).click();
    const task = await opened;
    await expect(task.getByRole('heading', { name: '20 % off for Ada?' })).toBeVisible();
    await task.getByRole('combobox').first().selectOption({ label: 'Grant it' });
    await task.getByRole('textbox').first().fill('A loyal customer');
    await task.getByRole('button', { name: 'Complete task' }).click();

    await expect(demo.getByRole('status')).toContainText('Granted: A loyal customer');
});

test('the app can be installed: it has a web manifest and a service worker', async ({ open, page, request }) => {
    const demo = await open('installable-app');
    await expect(demo.getByText('It gets an icon and a window of its own, and opens without a network.')).toBeVisible();

    const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
    const answer = await request.get(new URL(manifest!, page.url()).href);
    expect(answer.ok()).toBe(true);
    expect(await answer.json()).toMatchObject({ name: 'Codenotch Demo', short_name: 'Demo' });
    await expect.poll(() => page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration()))).toBe(true);
});

test('the texts follow the language chosen', async ({ open }) => {
    const demo = await open('translations');
    await demo.getByRole('button', { name: /^english$/i }).click();
    await expect(demo.getByText('Good morning, Ada!')).toBeVisible();
    await expect(demo.getByText('Menu of the day')).toBeVisible();

    await demo.getByRole('button', { name: /^français$/i }).click();
    await expect(demo.getByText('Bonjour, Ada !')).toBeVisible();
    await expect(demo.getByText('Thé vert')).toBeVisible();
    await expect(demo.getByText('Encore 12')).toBeVisible();

    await demo.getByRole('button', { name: /^deutsch$/i }).click();
    await expect(demo.getByText('Guten Morgen, Ada!')).toBeVisible();
    await expect(demo.getByText('Tageskarte')).toBeVisible();
});

test('the app reads the parameters declared visible, and no other', async ({ open }) => {
    const demo = await open('parameters');
    const message = await demo.locator('p.text-xl').innerText();
    expect(message.length).toBeGreaterThan(0);
    await expect(demo.getByRole('row', { name: /welcomeMessage/ })).toContainText(message);
    await expect(demo.getByRole('row', { name: /maxResults/ })).toContainText('Not sent');
    await expect(demo.getByRole('row', { name: /partnerApiKey/ })).toContainText('Not sent');
});
