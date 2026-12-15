import { expect, expectConnectorMissing, expectResult, skipWhenBound, test } from './fixtures';

// The chapter Emails and PDFs: an email written from its template, then sent through the
// connector the project binds, which needs a server: its test is skipped when it is bound; an
// invoice printed as a PDF.

test('an email is written from its template', async ({ open }) => {
    const demo = await open('emails');
    await demo.getByRole('textbox', { name: 'Name of the customer' }).fill('Grace');
    await demo.getByRole('button', { name: 'Write the email' }).click();

    const email = demo.frameLocator('iframe[title="The email"]');
    await expectResult(demo, demo.locator('iframe[title="The email"]'));
    await expect(email.locator('body')).toContainText('Grace');
    await expect(demo.getByText(/^As plain text: .*Grace/)).toBeVisible();
    // Sending it takes a person to send it to
    await expect(demo.getByRole('button', { name: 'Send it to me' })).toBeDisabled();
});

test.describe('signed in', () => {
    test.use({ signedIn: true });

    test('an email is sent to the person signed in, through the connector of the project', async ({ open }) => {
        skipWhenBound('mail');
        const demo = await open('emails');
        await demo.getByRole('button', { name: 'Write the email' }).click();
        await demo.getByRole('button', { name: 'Send it to me' }).click();
        await expectConnectorMissing(demo, 'mail');
    });
});

test('an invoice is printed as a PDF', async ({ open, request }) => {
    const orders = await (await request.get('api/orders')).json();
    expect(orders.length, 'the orders the shop starts with').toBeGreaterThan(0);

    const demo = await open('pdfs');
    await expect(demo.getByRole('combobox', { name: 'Order' }).locator('option')).toHaveCount(orders.length);
    await demo.getByRole('button', { name: 'Print the invoice' }).click();

    await expectResult(demo, demo.locator('iframe[title="The invoice"]'), { timeout: 40_000 });
    await expect(demo.getByRole('link', { name: 'Open it in a tab' })).toHaveAttribute('href', /^blob:/);
});
