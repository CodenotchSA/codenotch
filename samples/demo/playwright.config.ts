/// <reference types="node" />
import { defineConfig, devices } from '@playwright/test';

// The tests of the pages of the app: the '*.spec.ts' files of playwright/, run in a real browser
// against the project deployed on a runtime, never against a dev server. CODENOTCH_PROJECT_URL is
// the address the project is served under, such as 'http://localhost:5105/demo/'. Deploy with
// 'cn project start', then set it. The browser comes from 'npx playwright install chromium'.
// Before the tests, a setup binds to the project the connectors that need no account.

const baseURL = process.env.CODENOTCH_PROJECT_URL;
if (!baseURL) {
    throw new Error("CODENOTCH_PROJECT_URL is not set: deploy the project ('cn project start'), then set it to its address, such as 'http://localhost:5105/demo/'");
}

export default defineConfig({
    testDir: './playwright',
    // Binds the connectors that need no account, with the cn of the PATH: see the file
    globalSetup: './playwright/global-setup.ts',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    // A page waits for its processes, some for seconds
    timeout: 60_000,
    expect: { timeout: 15_000 },
    // What a run leaves behind goes under generated/, ignored by git: the traces, the screenshots
    // and the html report ('npx playwright show-report generated/playwright-report')
    outputDir: './generated/test-results',
    reporter: [['list'], ['html', { open: 'never', outputFolder: './generated/playwright-report' }]],
    use: {
        baseURL: baseURL.endsWith('/') ? baseURL : `${baseURL}/`,
        trace: 'on-first-retry'
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } }
    ]
});
