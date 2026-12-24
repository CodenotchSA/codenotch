import { expect, expectConnectorBound, expectConnectorMissing, expectResult, skipWhenBound, test } from './fixtures';

// The chapter Connectors. The setup binds the connectors that need no account: the payments, the
// bucket, the recipes and the key of the passes, whose pages are tried for real and warn of nothing.
// The others need an account or the internet: their tests check that the page and the menu say
// which parameter to bind, and are skipped when it is bound.

test.describe('signed in', () => {
    test.use({ signedIn: true });

    test('a mug is paid at the provider, then refunded', async ({ open, page }) => {
        const demo = await open('payments');
        await expectConnectorBound(demo);
        await demo.getByRole('button', { name: 'Buy a mug, CHF 18.00' }).click();

        // The Mock payment provider has a checkout page of its own, then sends the buyer back
        await page.getByRole('button', { name: 'Pay 18.00 CHF' }).click();
        await expect(demo.getByRole('row').nth(1)).toContainText('Paid', { timeout: 20_000 });

        await demo.getByRole('row').nth(1).getByRole('button', { name: 'Refund' }).click();
        await expect(demo.getByRole('row').nth(1)).toContainText('Refunded');
        expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
    });

    test('a recipe is committed under the name of who wrote it, and a stale one is refused', async ({ open, context }) => {
        const demo = await open('git');
        const recipe = demo.getByRole('textbox', { name: 'The recipe' });
        const commit = demo.getByRole('button', { name: 'Commit the recipe' });
        // The newest change heads the history, which shows once the recipe has one
        const latest = demo.getByRole('row').nth(1);
        const newest = async () => await latest.count() ? latest.innerText() : '';
        await expect(commit).toBeEnabled();
        const before = await newest();

        const text = `# Cappuccino\n\n1. One espresso\n2. Hot milk, ${Date.now()}\n`;
        await recipe.fill(text);
        await commit.click();
        await expect.poll(newest).not.toBe(before);
        await expect(latest).toContainText('Admin Codenotch');
        expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);

        // Another tab opens it, then this one commits again: the other one holds a stale version
        const other = (await context.newPage()).getByRole('region', { name: 'Try it' });
        await other.page().goto(demo.page().url());
        await expect(other.getByRole('textbox', { name: 'The recipe' })).toHaveValue(text);
        const committed = await newest();
        await recipe.fill(`${text}3. Cocoa on top\n`);
        await commit.click();
        await expect.poll(newest).not.toBe(committed);

        await other.getByRole('textbox', { name: 'The recipe' }).fill('# Cappuccino\n\nNothing else\n');
        await other.getByRole('button', { name: 'Commit the recipe' }).click();
        await expect(other.getByRole('alert')).toBeVisible();
    });

    test('a pass is signed by the key that is published, and a changed one is a fake', async ({ open }) => {
        const demo = await open('signing-keys');
        await demo.getByRole('button', { name: 'Give me a pass' }).click();
        await expectResult(demo, demo.getByRole('status'));
        await expect(demo.getByRole('status')).toHaveText('The key of the shop signed this pass');
        await expect(demo.getByRole('row').nth(1)).toContainText('Admin Codenotch');

        await demo.getByRole('button', { name: 'Change the name in it' }).click();
        await expect(demo.getByRole('status')).toHaveText('This pass is a fake');
        await expect(demo.getByRole('row').nth(1)).toContainText('Someone else');
    });

    test('a model reads an order', async ({ open }) => {
        skipWhenBound('reader');
        const demo = await open('language-models');
        await demo.getByRole('button', { name: 'Read the order' }).click();
        await expectConnectorMissing(demo, 'reader');
    });

    test('a decision model sorts a review', async ({ open }) => {
        skipWhenBound('reviews');
        const demo = await open('decision-models');
        await demo.getByRole('button', { name: 'Sort the review' }).click();
        await expectConnectorMissing(demo, 'reviews');
    });

    test('the order of the day is left on the server of the supplier', async ({ open }) => {
        skipWhenBound('supplier');
        const demo = await open('file-transfer');
        await demo.getByRole('button', { name: 'Order what is running out' }).click();
        await expectConnectorMissing(demo, 'supplier');
    });

    test('a text tells that the coffee is ready', async ({ open }) => {
        skipWhenBound('texts');
        const demo = await open('text-messages');
        await demo.getByRole('textbox', { name: 'Your phone number' }).fill('+41790000000');
        await demo.getByRole('button', { name: 'Tell me my coffee is ready' }).click();
        await expectConnectorMissing(demo, 'texts');
    });

    test('the team is told about the stock', async ({ open }) => {
        skipWhenBound('team');
        const demo = await open('chat');
        await demo.getByRole('button', { name: 'Tell the team' }).click();
        await expectConnectorMissing(demo, 'team');
    });

    test('the products are sorted by a program of the host', async ({ open }) => {
        skipWhenBound('sorter');
        const demo = await open('programs');
        await demo.getByRole('button', { name: 'Sort the products' }).click();
        await expectConnectorMissing(demo, 'sorter');
    });
});

test('the prices of the day are shared in the bucket, listed and downloaded', async ({ open, request }) => {
    const demo = await open('object-storage');
    await demo.getByRole('button', { name: 'Share the prices of the day' }).click();

    const shared = demo.getByRole('row').filter({ hasText: /prices\/\d{4}-\d{2}-\d{2}\.csv/ }).first();
    await expectResult(demo, shared);
    const download = await shared.getByRole('link', { name: 'Download' }).getAttribute('href');
    const file = await request.get(download!);
    expect(file.status()).toBe(200);
    expect(await file.text()).toMatch(/^Name,Price\n/);
});

test('the prices are converted at the rate of an API', async ({ open }) => {
    skipWhenBound('rates');
    const demo = await open('http-apis');
    await demo.getByRole('button', { name: 'Convert the prices' }).click();
    await expectConnectorMissing(demo, 'rates');
});

test('the invoices are read from the database of the CRM', async ({ open }) => {
    skipWhenBound('crm');
    const demo = await open('external-database');
    await expectConnectorMissing(demo, 'crm', { tried: false });
    await demo.getByRole('button', { name: 'Read the invoices' }).click();
    // The route fails while nothing is bound: the page shows its answer
    await expect(demo.locator('p.font-mono')).toHaveText(/^[45]\d\d$/);
});
