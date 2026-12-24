import { expect, expectResult, test } from './fixtures';

// The chapter API and agents: routes, answers of every kind, webhooks, rate limits, live streams,
// rooms, the API description, the tools for agents.

test('a route answers its process, and refuses what does not fit its types', async ({ open }) => {
    const demo = await open('routes');
    const status = demo.locator('p.font-mono').last();

    await demo.getByRole('button', { name: 'A contact', exact: true }).click();
    await expectResult(demo, demo.getByText('The process read the contact and returned it.'));
    await expect(status).toHaveText('200');
    await expect(demo.locator('pre')).toContainText('"firstname": "Grace"');

    await demo.getByRole('button', { name: 'An unknown id' }).click();
    await expect(demo.getByText('The process ran and found no such contact.')).toBeVisible();
    await expect(status).toHaveText('404');

    await demo.getByRole('button', { name: 'Not an id' }).click();
    await expect(demo.getByText('The route refused the text: no process ran.')).toBeVisible();
    await expect(status).toHaveText(/^4\d\d$/);

    await demo.getByRole('button', { name: 'An incomplete body' }).click();
    await expect(demo.getByText('The input does not fit its type: no process ran.')).toBeVisible();
    await expect(status).toHaveText('400');
});

test('a route answers JSON, a file, a picture, a redirect and a refusal', async ({ open }) => {
    const demo = await open('answers');
    const answer = demo.locator('div.border').first();

    await demo.getByRole('button', { name: 'JSON' }).click();
    await expect(answer).toContainText('200 GET /downloads/prices.json');
    await expect(answer).toContainText('Content-Type: application/json');

    await demo.getByRole('button', { name: 'A file' }).click();
    await expect(answer).toContainText('200 GET /downloads/prices.csv');
    await expect(answer).toContainText(/Content-Disposition: attachment/);
    await expect(demo.getByRole('link', { name: 'Save the file' })).toBeVisible();

    await demo.getByRole('button', { name: 'A picture' }).click();
    await expect(answer).toContainText('Content-Type: image/');
    await expect(demo.getByRole('img', { name: 'The logo of the shop' })).toBeVisible();

    await demo.getByRole('button', { name: 'A redirect' }).click();
    await expect(answer).toContainText('Redirected to');

    await demo.getByRole('button', { name: 'An unknown name' }).click();
    await expect(answer).toContainText('404 GET /downloads/secrets.txt');
    expect(await demo.getByRole('alert').allInnerTexts()).toEqual([]);
});

test('a webhook takes an event signed by the carrier, and refuses one changed or unsigned', async ({ open }) => {
    const demo = await open('webhooks');
    const status = demo.locator('p.font-mono');

    await demo.getByRole('button', { name: 'The carrier sends an event' }).click();
    await expectResult(demo, status);
    await expect(status).toHaveText(/^2\d\d$/);
    await expect(demo.getByLabel('The request')).toContainText('X-Signature: ');

    await demo.getByRole('button', { name: 'Someone changes it on the way' }).click();
    await expect(status).toHaveText('401');
    await expect(demo.getByLabel('The request')).toContainText('delivered');

    await demo.getByRole('button', { name: 'Someone sends one unsigned' }).click();
    await expect(status).toHaveText('401');
    await expect(demo.getByLabel('The request')).not.toContainText('X-Signature');
});

test('a route asked too often answers 429, and says when to come back', async ({ open }) => {
    const demo = await open('rate-limit');
    const ask = demo.getByRole('button', { name: 'Ask for a tip' });
    const refused = demo.getByRole('listitem').filter({ hasText: /^429/ });

    for (let asked = 0; asked < 6 && await refused.count() === 0; asked++) {
        await ask.click();
        await expect(demo.getByRole('listitem')).toHaveCount(asked + 1);
    }
    await expect(refused.first()).toBeVisible();
    await expect(demo.getByRole('status')).toHaveText(/The barista answers again in \d+ s\./);
});

test('a live stream shows the signals of the contacts created', async ({ open }) => {
    const demo = await open('live-stream');
    await expect(demo.getByRole('status')).toHaveText('Listening');

    await demo.getByRole('button', { name: 'Create a contact' }).click();
    await expectResult(demo, demo.getByRole('listitem').first());
    await expect(demo.getByRole('listitem').first()).toContainText(/Ada|Grace|Alan|Margaret|Edsger/);
});

test('a room shows who is there, and carries a cheer between two pages and what a process sends', async ({ open, page, context }) => {
    const demo = await open('rooms');
    await expect(demo.getByRole('status')).toHaveText('1 at the counter');

    // A second page joins the same room: each one sees the other
    const second = await context.newPage();
    await second.goto(page.url());
    const other = second.getByRole('region', { name: 'Try it' });
    await expect(other.getByRole('status')).toHaveText('2 at the counter');
    await expect(demo.getByRole('status')).toHaveText('2 at the counter');

    // A cheer goes from one page to the other, and not back to its sender
    await other.getByRole('button', { name: 'Cheer the others' }).click();
    await expect(demo.getByText(/👏 from/)).toBeVisible();
    await expect(other.getByText(/👏 from/)).toHaveCount(0);

    // What a process sends reaches everyone in the room
    await demo.getByRole('button', { name: 'Serve a drink' }).click();
    await expectResult(demo, demo.getByText(/is served$/));
    await expect(other.getByText(/is served$/)).toBeVisible();

    await second.close();
    await expect(demo.getByRole('status')).toHaveText('1 at the counter');
});

test('the API description has an operation for each route', async ({ open }) => {
    const demo = await open('api-description');
    const route = demo.getByRole('combobox', { name: 'Route' });
    await expect(route).toHaveValue('POST /contacts');
    await expectResult(demo, demo.getByLabel('Its description'));
    await expect(demo.getByLabel('Its description')).toContainText('"operationId"');

    await route.selectOption('GET /contacts/{id}');
    await expect(demo.getByLabel('Its description')).toContainText('"parameters"');
});

test('an agent finds products, orders one, and is told its mistake', async ({ open }) => {
    const demo = await open('agent-tools');
    await expect(demo.getByText('find_products', { exact: true })).toBeVisible();
    await expect(demo.getByText('place_order', { exact: true })).toBeVisible();
    const result = demo.getByLabel('The result');

    await demo.getByRole('button', { name: 'Find tea under 10' }).click();
    await expectResult(demo, result);
    const found = JSON.parse(await result.innerText()) as { id: string; name: string }[];
    expect(found.length).toBeGreaterThan(0);

    await demo.getByRole('button', { name: 'Order the first one' }).click();
    await expect(demo.getByText(/^place_order /)).toBeVisible();
    await expect(result).not.toHaveClass(/text-bad/);

    await demo.getByRole('button', { name: 'Ask for juice' }).click();
    await expect(demo.getByText(/^find_products \{"category":"Juice"\}/)).toBeVisible();
    await expect(result).toHaveClass(/text-bad/);
});
