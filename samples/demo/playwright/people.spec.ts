import { expect, expectResult, test } from './fixtures';
import type { Locator } from '@playwright/test';

// The chapter People and apps: sign-in and roles, questions to a person, users, the chat between
// people, the whiteboard, the installable app, translations, parameters. The notifications and the
// video calls have a file of their own.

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

    test('a visitor is not let into the lounge', async ({ open }) => {
        const demo = await open('people-chat');
        await expect(demo.getByText('The lounge is for the people who are signed in: the host answered 401.')).toBeVisible();
        await expect(demo.getByRole('button', { name: 'Send' })).toBeDisabled();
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

    test('the people in the lounge see each other, and write to everyone or to one of them', async ({ open, page, context }) => {
        const demo = await open('people-chat');
        await expect(demo.getByRole('status')).toHaveText('1 in the lounge');

        // The same person in a second page is a second member, under the same name
        const second = await context.newPage();
        await second.goto(page.url());
        const other = second.getByRole('region', { name: 'Try it' });
        await expect(other.getByRole('status')).toHaveText('2 in the lounge');
        await expect(demo.getByRole('status')).toHaveText('2 in the lounge');
        const name = await demo.getByRole('combobox', { name: 'To' }).locator('option').nth(1).innerText();
        expect(name.length).toBeGreaterThan(0);

        // To everyone: the other page reads it under the name of its sender, the sender under 'You'
        await demo.getByRole('textbox', { name: 'Message' }).fill('Coffee is ready');
        await demo.getByRole('button', { name: 'Send' }).click();
        await expect(other.getByRole('list', { name: 'Messages' }).getByRole('listitem').first()).toHaveText(`${name}: Coffee is ready`);
        await expect(demo.getByRole('list', { name: 'Messages' }).getByRole('listitem').first()).toHaveText('You: Coffee is ready');

        // To one member: the page that receives it reads that nobody else did
        await other.getByRole('combobox', { name: 'To' }).selectOption({ index: 1 });
        await other.getByRole('textbox', { name: 'Message' }).fill('Keep me a cup');
        await other.getByRole('button', { name: 'Send' }).click();
        await expect(demo.getByRole('list', { name: 'Messages' }).getByRole('listitem').first()).toHaveText(`${name} (to you only): Keep me a cup`);
        await expect(other.getByRole('list', { name: 'Messages' }).getByRole('listitem').first()).toHaveText(`You (to ${name} only): Keep me a cup`);

        // Once the other page is gone, the one that stays writes to everyone again
        await second.close();
        await expect(demo.getByRole('status')).toHaveText('1 in the lounge');
        await expect(demo.getByRole('combobox', { name: 'To' })).toHaveValue('');
    });
});

test('two pages draw and write on one board, each seeing the pointer and the work of the other', async ({ open, page, context }) => {
    const demo = await open('whiteboard');
    await expect(demo.getByRole('status')).toHaveText('1 at the board');
    const second = await context.newPage();
    await second.goto(page.url());
    const other = second.getByRole('region', { name: 'Try it' });
    await expect(demo.getByRole('status')).toHaveText('2 at the board');

    // Whatever earlier runs left there
    await demo.getByRole('button', { name: 'Clear the board' }).click();
    const [mine, theirs] = [demo, other].map(side => side.getByRole('img', { name: 'Board' }));
    await expect(mine.locator('polyline, text')).toHaveCount(0);
    await expect(theirs.locator('polyline, text')).toHaveCount(0);

    // The line is on the other page before the button of the mouse is up, with the pointer that draws it
    const board = (await mine.boundingBox())!;
    await page.mouse.move(board.x + 100, board.y + 100);
    await page.mouse.down();
    await page.mouse.move(board.x + 300, board.y + 200, { steps: 10 });
    await expect(theirs.locator('polyline')).toHaveCount(1);
    await expect(theirs.getByLabel('Pointer of Guest')).toBeVisible();
    await page.mouse.up();
    await expect.poll(async () => theirs.locator('polyline').getAttribute('points'))
        .toBe(await mine.locator('polyline').getAttribute('points'));

    // So is a text, letter by letter. Enter ends it
    await other.getByRole('button', { name: 'Write' }).click();
    await theirs.click({ position: { x: 200, y: 300 } });
    await second.keyboard.type('Two sugars');
    await expect(mine.getByText('Two sugars')).toBeVisible();
    await second.keyboard.press('Enter');
    await expect(theirs.getByText('Two sugars')).toBeVisible();

    // Whoever comes later finds both
    await expect(async () => {
        await second.reload();
        await expect(theirs.locator('polyline')).toHaveCount(1, { timeout: 3000 });
        await expect(theirs.getByText('Two sugars')).toBeVisible({ timeout: 3000 });
    }).toPass();

    await demo.getByRole('button', { name: 'Clear the board' }).click();
    await expect(theirs.locator('polyline, text')).toHaveCount(0);
    await expect(demo.getByRole('alert')).toHaveCount(0);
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
