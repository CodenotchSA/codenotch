/// <reference types="node" />
import { expect, test as base, type Locator } from '@playwright/test';

// What the specs share. A test opens the page of a feature with open('<path>'), the address after
// '#/' in the app, and receives the part of the page to try it, the section 'Try it'. With
// test.use({ signedIn: true }) the page opens signed in: a development host signs people in with
// its dev login, where 'Log as Internal' is admin@example.com, the internal user of the host.

interface Fixtures {
    signedIn: boolean;
    open: (path: string) => Promise<Locator>;
}

export const test = base.extend<Fixtures>({
    signedIn: [false, { option: true }],
    open: async ({ page, signedIn, baseURL }, use) => {
        await use(async path => {
            const address = new URL(`features/#/${path}`, baseURL);
            if (signedIn) {
                await page.goto(`/login?redirectUrl=${encodeURIComponent(address.pathname + address.hash)}`);
                await page.locator('#login-internal').click();
                await page.waitForURL(url => url.pathname === address.pathname);
            }
            else {
                await page.goto(address.href);
            }
            const demo = page.getByRole('region', { name: 'Try it' });
            await expect(demo).toBeVisible();
            return demo;
        });
    },
});

export { expect };

/**
 * Waits for what the page shows once its work is done, or for the failure it shows instead: a
 * failure fails the test, with the message of the page.
 */
export async function expectResult(demo: Locator, result: Locator, options?: { timeout?: number }) {
    await expect(result.or(demo.getByRole('alert')).first()).toBeVisible(options);
    expect(await demo.getByRole('alert').allInnerTexts(), 'the failure the page shows').toEqual([]);
}

/**
 * Checks that the page and its entry of the menu say a connector is missing, naming the parameter
 * to bind it to; with a result, that trying the page then says so too.
 */
export async function expectConnectorMissing(demo: Locator, parameter: string, options?: { tried?: boolean }) {
    const page = demo.page();
    await expect(page.getByRole('note', { name: 'Missing connector' })).toContainText(`none is bound to its parameter ${parameter}`);
    const entry = page.getByRole('navigation', { name: 'Features' }).locator('a[aria-current="page"]');
    await expect(entry.getByRole('img', { name: 'Needs a connector' })).toBeVisible();
    if (options?.tried !== false) await expect(demo.getByRole('alert')).toHaveText(`No connector is bound to ${parameter} yet.`);
}

/** Checks that the page, bound to its connector, warns of nothing. */
export async function expectConnectorBound(demo: Locator) {
    const page = demo.page();
    // The menu is busy until the app knows which connectors are missing
    const menu = page.getByRole('navigation', { name: 'Features' });
    await expect(menu).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByRole('note', { name: 'Missing connector' })).toHaveCount(0);
    await expect(menu.locator('a[aria-current="page"]').getByRole('img', { name: 'Needs a connector' })).toHaveCount(0);
}

/**
 * Skips a test whose page would reach a real provider, a text or a paid model, when the parameter
 * is bound to a connector: such a page is a check for a person.
 */
export function skipWhenBound(parameter: string) {
    const bound = JSON.parse(process.env.DEMO_BOUND_PARAMETERS ?? '[]') as string[];
    test.skip(bound.includes(parameter), `${parameter} is bound to a connector: its page reaches a real provider`);
}
