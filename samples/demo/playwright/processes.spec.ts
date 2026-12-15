import { expect, expectResult, test } from './fixtures';

// The chapter Processes: a run that waits, signals, races, parallel work, calls, npm packages,
// schedules and the code that runs at install.

test('a durable wait answers once its three seconds are over', async ({ open }) => {
    const demo = await open('durable-wait');
    await demo.getByRole('button', { name: 'Start the process' }).click();

    // The detail of the last step is the time of the answer, then the message
    await expectResult(demo, demo.getByRole('listitem').filter({ hasText: /Answered.*: \S/ }));
});

test('a contact created by one process is welcomed by the process its signal starts', async ({ open }) => {
    const demo = await open('signals');
    await demo.getByRole('button', { name: 'Create the contact' }).click();
    await expectResult(demo, demo.getByText('welcomed Ada'), { timeout: 25_000 });
});

test('a seat confirmed before the time runs out is confirmed', async ({ open }) => {
    const demo = await open('race');
    await demo.getByRole('button', { name: 'Hold a seat' }).click();
    await demo.getByRole('button', { name: 'Confirm it as Ada' }).click();
    await expect(demo.getByRole('status')).toHaveText('Confirmed by Ada.');
});

test('a seat nobody confirms is free again after ten seconds', async ({ open }) => {
    const demo = await open('race');
    await demo.getByRole('button', { name: 'Hold a seat' }).click();
    await expect(demo.getByRole('status')).toHaveText('On hold for ten seconds.');
    await expect(demo.getByRole('status')).toHaveText('Nobody confirmed: the seat is free again.', { timeout: 20_000 });
});

test('eight orders are prepared, three at a time', async ({ open }) => {
    const demo = await open('parallel');
    await demo.getByRole('button', { name: 'Prepare eight orders' }).click();

    // Each order has a bar, its time or 'too long'
    await expectResult(demo, demo.getByRole('listitem'), { timeout: 40_000 });
    await expect(demo.getByRole('listitem')).toContainText(['Order 1', 'Order 2', 'Order 3', 'Order 4', 'Order 5', 'Order 6', 'Order 7', 'Order 8']);
});

test('a process asks three suppliers through three runs of another, the best price first', async ({ open }) => {
    const demo = await open('calls');
    await demo.getByRole('button', { name: 'Ask three suppliers' }).click();

    const offers = demo.getByRole('listitem');
    await expectResult(demo, offers);
    await expect(offers).toHaveCount(3);
    const prices = (await offers.locator('p:last-child').allInnerTexts()).map(Number);
    expect(prices.every(Number.isInteger)).toBe(true);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test('a package of npm draws a QR code', async ({ open }) => {
    const demo = await open('npm-packages');
    await demo.getByRole('textbox', { name: 'Text' }).fill('https://example.com/menu');
    await demo.getByRole('button', { name: 'Draw its QR code' }).click();
    await expectResult(demo, demo.getByRole('img', { name: 'QR code of https://example.com/menu' }));
});

test('a schedule has nothing to press', async ({ open }) => {
    const demo = await open('schedule');
    await expect(demo.getByText('Nothing to press: it runs every hour')).toBeVisible();
});

test('the rows written at install are read by the app', async ({ open }) => {
    const demo = await open('install');
    await expectResult(demo, demo.getByRole('listitem'));
    await expect(demo.getByRole('listitem')).toHaveCount(3);
    await expect(demo.getByRole('listitem')).toContainText(['Welcome', 'Public data', 'Closed to writes']);
});
