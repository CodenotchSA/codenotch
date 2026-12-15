import { expect, expectResult, test } from './fixtures';

// The chapter Monetization: credits, usage meters, subscriptions, each for one customer.

const coffees = (balance: number) => balance === 1 ? '1 coffee' : `${balance} coffees`;

test('coffees are bought three at a time, and drunk one by one', async ({ open, request }) => {
    const { balance: before } = await (await request.get('api/coffee-card')).json() as { balance: number };
    const demo = await open('credits');
    const balance = demo.getByText(/^\d+ coffees?$/);
    await expect(balance).toHaveText(coffees(before));

    await demo.getByRole('button', { name: 'Buy three coffees' }).click();
    await expect(balance).toHaveText(coffees(before + 3));
    await demo.getByRole('button', { name: 'Drink a coffee' }).click();
    await expect(balance).toHaveText(coffees(before + 2));

    await expect(demo.getByRole('row').nth(1)).toContainText('Drunk');
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});

test('the cups a machine makes are counted for its customer', async ({ open }) => {
    const demo = await open('meters');
    const ada = demo.getByRole('row', { name: /^Ada / });
    const cups = ada.locator('td').nth(1);
    // The list shows once it is read: Ada has no row before her first cup
    await demo.getByRole('button', { name: 'Alan makes 1 cup' }).click();
    await expectResult(demo, demo.getByRole('table'));
    const before = await ada.count() === 0 ? 0 : Number(await cups.innerText());

    await demo.getByRole('button', { name: 'Ada makes 5 cups' }).click();
    await expectResult(demo, ada);
    await expect(cups).toHaveText(String(before + 5));
});

test('a member of the club pays for a minute more, and leaves', async ({ open }) => {
    const demo = await open('subscriptions');
    const state = demo.getByRole('status');
    await expect(state).toContainText(/Not a member|Member/);

    if (await state.getByText('Not a member').isVisible()) {
        await demo.getByRole('button', { name: 'Join for a minute' }).click();
        await expectResult(demo, state.getByText('Member', { exact: true }));
        await expect(demo.getByRole('row', { name: /Joined/ }).first()).toBeVisible();
    }
    await demo.getByRole('button', { name: 'Pay for a minute more' }).click();
    await expect(demo.getByRole('row', { name: /A minute more/ }).first()).toBeVisible();

    await demo.getByRole('button', { name: 'Leave' }).click();
    await expectResult(demo, state.getByText('Not a member'));
});
