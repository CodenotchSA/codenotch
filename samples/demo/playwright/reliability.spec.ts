import { expect, expectResult, test } from './fixtures';

// The chapter Reliability: crash recovery, undo after a failure, one run at a time, new versions,
// runs without a history.

test('a long run moves on step by step', async ({ open }) => {
    // Stopping the host in the middle is for a person to try: the test sees the run go on
    const demo = await open('crash-recovery');
    await demo.getByRole('button', { name: 'Start a one-minute run' }).click();

    await expect(demo.getByText('Now stop the host, and start it again.')).toBeVisible();
    await expect(demo.getByRole('progressbar', { name: 'Steps' })).not.toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});

test('a trip whose hotel is full is refunded, and its flight undone', async ({ open }) => {
    const demo = await open('undo');
    await expect(demo.getByRole('checkbox', { name: 'The hotel is full' })).toBeChecked();
    await demo.getByRole('button', { name: 'Book a trip' }).click();

    // The run fails on purpose: the page shows why, and the lines left once it is undone
    await expect(demo.getByRole('alert')).toHaveText('The hotel is full.', { timeout: 20_000 });
    await expect(demo.getByRole('listitem')).toHaveText(['Payment-180', 'Refund+180']);
});

test('a trip with a room keeps its flight and its hotel', async ({ open }) => {
    const demo = await open('undo');
    await demo.getByRole('checkbox', { name: 'The hotel is full' }).uncheck();
    await demo.getByRole('button', { name: 'Book a trip' }).click();

    await expectResult(demo, demo.getByRole('listitem').filter({ hasText: 'Hotel' }), { timeout: 20_000 });
    await expect(demo.getByRole('listitem')).toHaveText(['Flight+180', 'Payment-180', 'Hotel+320']);
});

test('four labels asked at once are printed one after the other', async ({ open }) => {
    const demo = await open('one-at-a-time');
    await demo.getByRole('button', { name: 'Print four labels at once' }).click();

    await expectResult(demo, demo.getByRole('listitem').nth(3), { timeout: 30_000 });
    await expect(demo.getByRole('listitem')).toHaveCount(4);
    await expect(demo.getByRole('listitem').filter({ hasText: 'printed' })).toHaveCount(4);
});

test('two runs that wait answer with their code once finished', async ({ open }) => {
    // Deploying new code while they wait is for a person to try: with the same code, both answer alike
    const demo = await open('versions');
    await demo.getByRole('button', { name: 'Start two runs' }).click();
    await demo.getByRole('button', { name: 'Finish them' }).click();

    await expectResult(demo, demo.getByRole('definition'));
    await expect(demo.getByRole('definition')).toHaveText(['the first version', 'the first version']);
});

test('a route answers with and without a history of its runs', async ({ open }) => {
    const demo = await open('ephemeral');
    await demo.getByRole('button', { name: 'Count the contacts ten times each way' }).click();

    await expectResult(demo, demo.getByText('The average time of an answer, seen from this page.'), { timeout: 40_000 });
    await expect(demo.getByRole('listitem')).toContainText([/Without a history[\d.]+ ms/, /With a history[\d.]+ ms/]);
});
