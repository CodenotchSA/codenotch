import { expect, test } from './fixtures';

// The frame of the app: the list of the features, the search, and a page for each feature.

test('every feature of the list opens its page, with something to try and its code', async ({ page }) => {
    await page.goto('features/');
    await expect(page.getByRole('heading', { name: 'What Codenotch does', level: 1 })).toBeVisible();
    const cards = page.getByRole('main').getByRole('link');
    const features = await Promise.all((await cards.all()).map(async card => ({
        title: await card.getByRole('heading').innerText(),
        href: await card.getAttribute('href'),
    })));
    expect(features.length).toBeGreaterThan(50);

    for (const { title, href } of features) {
        await page.goto(href!);
        await expect(page.getByRole('heading', { name: title, level: 1 }), title).toBeVisible();
        await expect(page.getByRole('region', { name: 'Try it' }), title).toBeVisible();
        await expect(page.getByRole('heading', { name: 'The code' }), title).toBeVisible();
    }
});

test('the search narrows the list, and Enter opens the first feature found', async ({ page }) => {
    await page.goto('features/');
    const search = page.getByRole('navigation', { name: 'Features' }).getByRole('searchbox', { name: 'Search the features' });

    await search.fill('signature');
    await expect(page.getByRole('navigation', { name: 'Features' }).getByRole('link', { name: 'Webhooks' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Features' }).getByRole('link', { name: 'Durable waits' })).toBeHidden();

    await search.fill('nothing like this');
    await expect(page.getByRole('navigation', { name: 'Features' }).getByText('No feature found.')).toBeVisible();

    await search.fill('webhook');
    await search.press('Enter');
    await expect(page.getByRole('heading', { name: 'Webhooks', level: 1 })).toBeVisible();
});
