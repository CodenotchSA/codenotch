import { expect, expectResult, test } from './fixtures';

// The chapter Data: typed queries, relations, totals, transactions, bulk writes, fields added by users, documents,
// reactions to a change, search by words, access rights, OData, export.

/** The amount of a text such as '1250.00'. */
const amount = (text: string) => Number(text.replace(/[^\d.-]/g, ''));

test('a typed query finds a contact by its name', async ({ open, request }) => {
    const lastname = `Tester${Date.now()}`;
    const created = await request.post('api/contacts', { data: { firstname: 'Query', lastname } });
    expect(created.status()).toBe(201);

    const demo = await open('typed-query');
    await demo.getByRole('textbox', { name: 'Name' }).fill(lastname);
    await expectResult(demo, demo.getByText('1 found'));
    await expect(demo.getByRole('row')).toHaveText(['First nameLast nameEmail', `Query${lastname}`]);

    await demo.getByRole('textbox', { name: 'Name' }).fill(`Nobody${Date.now()}`);
    await expect(demo.getByText('0 found')).toBeVisible();
    await expect(demo.getByText('No contact here.')).toBeVisible();
});

test('an order is read with its lines and their products', async ({ open, request }) => {
    const before = (await (await request.get('api/orders')).json()).length;
    const demo = await open('relations');
    await demo.getByRole('button', { name: 'Add an order' }).click();

    const orders = demo.getByRole('list').first().locator(':scope > li');
    await expectResult(demo, orders.nth(before));
    await expect(orders).toHaveCount(before + 1);
    // A line is a quantity and the name of its product
    await expect(orders.first().getByRole('listitem').first()).toContainText(/\d+ × \S/);
});

test('the totals keep the categories that sold enough', async ({ open }) => {
    const demo = await open('totals');
    await expectResult(demo, demo.getByRole('table'));
    await expect(demo.getByRole('columnheader')).toHaveText(['Category', 'Units', 'Revenue']);

    // The rows of the choice before stay until the answer comes: wait for the ones that sold less to go
    const soldLess = async (least: number) =>
        (await demo.locator('tbody tr td:nth-child(2)').allInnerTexts()).filter(units => Number(units) < least);

    // The orders written at install alone sell 3 units of coffee
    await demo.getByRole('combobox').selectOption('3');
    await expect.poll(() => soldLess(3)).toEqual([]);
    await expect(demo.getByRole('cell', { name: 'Coffee' })).toBeVisible();

    await demo.getByRole('combobox').selectOption('10');
    await expect.poll(() => soldLess(10)).toEqual([]);
});

test('a transfer moves 50, and one to a closed account moves nothing', async ({ open }) => {
    const demo = await open('transactions');
    const ada = demo.getByRole('definition').first();
    const grace = demo.getByRole('definition').nth(1);
    await expect(grace).toBeVisible();
    const [adaBefore, graceBefore] = [amount(await ada.innerText()), amount(await grace.innerText())];

    await demo.getByRole('button', { name: 'Ada sends 50 to Grace' }).click();
    await expect(ada).toHaveText(String((adaBefore - 50).toFixed(2)));
    await expect(grace).toHaveText(String((graceBefore + 50).toFixed(2)));

    await demo.getByRole('button', { name: 'Grace sends 50 to Ada' }).click();
    await expect(ada).toHaveText(String(adaBefore.toFixed(2)));

    // The two writes are one transaction: the refusal of the second undoes the first
    await demo.getByRole('button', { name: 'Ada sends 50 to a closed account' }).click();
    await expect(demo.getByText(/^4\d\d$/)).toBeVisible();
    await expect(ada).toHaveText(String(adaBefore.toFixed(2)));
});

test('a field is added to the regulars, and a value noted for one of them is read back', async ({ open }) => {
    const demo = await open('custom-fields');
    await expect(demo.getByRole('cell', { name: 'Ada', exact: true })).toBeVisible();

    // A column stays once added: a run after the first finds the field there
    const field = demo.getByRole('textbox', { name: 'Field name' });
    if (await demo.getByRole('columnheader', { name: 'Favourite (text)' }).count() === 0) {
        await field.fill('Favourite');
        await demo.getByRole('button', { name: 'Add the field' }).click();
    }
    await expect(demo.getByRole('columnheader', { name: 'Favourite (text)' })).toBeVisible();

    const drink = `Flat white ${Date.now()}`;
    const favourite = demo.getByRole('textbox', { name: 'Favourite of Ada' });
    await favourite.fill(drink);
    await field.focus();
    await expect.poll(() => demo.getByRole('textbox', { name: 'Favourite of Ada' }).inputValue()).toBe(drink);

    // Sorted by the field, the regular that holds a value comes before those that hold none
    await demo.getByRole('combobox', { name: 'Sort by' }).selectOption('Favourite');
    await expect(demo.locator('tbody tr').first()).toContainText('Ada');
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});

test('the prices of a category are raised in one write, and the write is undone', async ({ open }) => {
    const demo = await open('bulk-writes');
    const tea = demo.locator('tbody tr').filter({ hasText: 'Tea' });
    await expect(tea.first()).toBeVisible();
    const prices = async () => (await tea.locator('td:nth-child(3)').allInnerTexts()).map(amount);
    const before = await prices();

    await demo.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await demo.getByRole('button', { name: 'Add 1.00 to each price' }).click();
    await expect.poll(prices).toEqual(before.map(price => price + 1));
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);

    await demo.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(prices).toEqual(before);
    await expect(demo.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('a document is patched item by item, and a write that does not fit its shape is refused', async ({ open }) => {
    const demo = await open('documents');
    const item = demo.getByRole('checkbox').first();
    await expect(item).toBeVisible();
    const checked = await item.isChecked();

    // The box shows the document: it changes once the process has written it, and the page read it again
    await item.click();
    await expect(item).toBeChecked({ checked: !checked });
    await expect(item).toBeEnabled();
    await item.click();
    await expect(item).toBeChecked({ checked });
    await expect(item).toBeEnabled();

    const json = demo.getByRole('textbox', { name: 'The note as JSON' });
    const note = JSON.parse(await json.inputValue());
    await json.fill(JSON.stringify({ ...note, Rating: 5 }));
    await demo.getByRole('button', { name: 'Save' }).click();
    await expect(demo.getByRole('alert')).toContainText('/Rating: not declared');
});

test('a product bought is read again by the page, through the changes it follows', async ({ open }) => {
    const demo = await open('changes');
    await expect(demo.getByRole('status')).toHaveText('Buy until three are left: a process orders more.');

    const product = demo.getByRole('listitem').first();
    const stock = product.locator('span > span').nth(1);
    const before = await stock.innerText();
    await product.getByRole('button', { name: /^Buy / }).click();
    await expect(stock).not.toHaveText(before);
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});

test('the help pages are searched by their words', async ({ open }) => {
    const demo = await open('search-by-words');
    const search = demo.getByRole('searchbox', { name: 'Search the help pages' });
    await expect(search).toHaveValue('coffee');
    await expectResult(demo, demo.getByRole('listitem').first());
    await expect(demo.locator('mark').first()).toHaveText(/coffee/i);

    await demo.getByRole('button', { name: '"warm water"' }).click();
    await expect(search).toHaveValue('"warm water"');
    await expect(demo.locator('mark').first()).toHaveText(/warm|water/i);

    await search.fill('xylophone');
    await expect(demo.getByText('No help page holds these words.')).toBeVisible();
});

test.describe('read by a visitor', () => {
    test('a table open to everyone is read, the others are refused', async ({ open }) => {
        const demo = await open('access-rights');
        await expect(demo.getByText('You are not signed in.')).toBeVisible();
        await expect(demo.getByRole('note')).toHaveCount(0);
        await expect(demo.getByRole('row', { name: /products/ })).toContainText(/\d+ rows/);
        await expect(demo.getByRole('row', { name: /suppliers/ })).toContainText('Refused');
        await expect(demo.getByRole('row', { name: /accounts/ })).toContainText('Refused');
    });
});

test.describe('read by the staff', () => {
    test.use({ signedIn: true });

    // The internal user of a development host holds the project's Admin role, nothing more
    test('the staff reads the tables open to it, not the one only processes read', async ({ open }) => {
        const demo = await open('access-rights');
        await expect(demo.getByText(/You are signed in as .*, with the roles: .*Admin/)).toBeVisible();
        await expect(demo.getByRole('note')).toHaveCount(0);
        await expect(demo.getByRole('row', { name: /products/ })).toContainText(/\d+ rows/);
        await expect(demo.getByRole('row', { name: /suppliers/ })).toContainText(/\d+ rows/);
        await expect(demo.getByRole('row', { name: /accounts/ })).toContainText('Refused');
    });
});

test('OData answers a query of the address', async ({ open }) => {
    const demo = await open('odata');
    await demo.getByRole('button', { name: 'The three dearest' }).click();

    await expectResult(demo, demo.getByText('200', { exact: true }));
    const { value } = JSON.parse(await demo.locator('pre').innerText()) as { value: { Name: string; Price: number }[] };
    expect(value).toHaveLength(3);
    expect(value.map(({ Price }) => Price)).toEqual(value.map(({ Price }) => Price).sort((a, b) => b - a));

    await demo.getByRole('textbox', { name: 'OData query' }).fill('$filter=nothing');
    await demo.getByRole('button', { name: 'Read' }).click();
    await expect(demo.getByText(/^4\d\d$/)).toBeVisible();
});

test('a table is exported as CSV and as JSON', async ({ open }) => {
    const demo = await open('export-import');
    const file = demo.getByLabel('The file');
    await expect(file).toContainText(/Name/);

    await demo.getByRole('combobox', { name: 'Format' }).selectOption('json');
    await expect(file).toHaveText(/^[[{]/);
    expect(JSON.parse(await file.innerText())).toBeTruthy();

    await demo.getByRole('combobox', { name: 'Table or document store' }).selectOption('notes');
    await expect(file).toContainText('opening');
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});
