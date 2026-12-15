/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FullConfig } from '@playwright/test';

// Before the tests, with the 'cn' of the PATH and its runtime, on this machine: the parameters
// whose kind has a mock on a development host are bound to it, as "Set up mock providers" does in
// the portal, so that their pages are tried for real. Then the parameters bound to a connector are
// read: a test of a page that would reach a real provider, a text or a paid model, is skipped when
// its connector is bound (DEMO_BOUND_PARAMETERS, for the tests).

const WINDOWS = process.platform === 'win32';

/** The mocks of a development host, one entry of each kind shared by every project, as the portal names them. */
const MOCKS = [
    { parameter: 'payments', entry: 'mock-payment', connector: { kind: 'payment', provider: 'mock' } },
    { parameter: 'bucket', entry: 'mock-object-storage', connector: { kind: 'objectStorage', provider: 'localFolder' } },
    { parameter: 'recipes', entry: 'mock-git', connector: { kind: 'git', provider: 'mock' } },
    { parameter: 'passKey', entry: 'mock-signing-key', connector: { kind: 'signingKey', provider: 'mock' } },
];

/** Runs cn in the project, and gives what it printed. A failure stops the tests, with its output. */
function cn(project: string, args: string[], { allowFailure = false } = {}) {
    const quote = (arg: string) => (/[\s&|<>^()"]/.test(arg) ? `"${arg}"` : arg);
    const result = spawnSync(WINDOWS ? 'cn.cmd' : 'cn', WINDOWS ? args.map(quote) : args, { cwd: project, shell: WINDOWS, encoding: 'utf8' });
    if (result.error) throw new Error(`cn could not start: ${result.error.message}. The tests call the cn of the PATH.`);
    if (result.status !== 0 && !allowFailure) throw new Error(`cn ${args.join(' ')} failed:\n${result.stdout}${result.stderr}`);
    return { ok: result.status === 0, stdout: result.stdout };
}

export default function globalSetup(config: FullConfig) {
    const project = path.dirname(config.configFile!);
    const files = fs.mkdtempSync(path.join(os.tmpdir(), 'codenotch-demo-tests-'));
    try {
        for (const { parameter, entry, connector } of MOCKS) {
            const found = cn(project, ['runtime', 'params', 'get', entry, '--json'], { allowFailure: true });
            if (found.ok) {
                // An entry of that name is used only if it is the mock: another one could reach a real service
                const { connector: held } = JSON.parse(found.stdout.slice(found.stdout.indexOf('{'))) as { connector?: { kind: string; provider: string } };
                if (held?.kind !== connector.kind || held.provider !== connector.provider) {
                    throw new Error(`The entry ${entry} of the runtime is not the mock of kind ${connector.kind}: the tests leave it alone.`);
                }
            }
            else {
                const descriptor = path.join(files, `${entry}.json`);
                fs.writeFileSync(descriptor, JSON.stringify({ ...connector, settings: {} }));
                cn(project, ['runtime', 'params', 'set', entry, '--type', 'connector', '--connector', `@${descriptor}`]);
            }
            cn(project, ['project', 'params', 'set', parameter, '--ref', entry]);
        }
    }
    finally {
        fs.rmSync(files, { recursive: true, force: true });
    }

    const { stdout } = cn(project, ['project', 'params', 'list', '--json']);
    const { bindings } = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { bindings: { name: string; declaredType: string; refName: string | null }[] };
    process.env.DEMO_BOUND_PARAMETERS = JSON.stringify(bindings.filter(({ declaredType, refName }) => declaredType === 'connector' && refName).map(({ name }) => name));
}
