import { expect, test } from '@codenotch/sdk/testing';
import appManifest from '../apps/features.manifest.json';
import { EXCERPTS } from '../apps/lib/excerpts';
import manifest from '../manifest.json';

test('the pages show the manifests as they are', () => {
    const excerpt = (name: string) => JSON.parse(`{${EXCERPTS[name]}}`);

    expect(excerpt('manifest.json#permissions')).toEqual({ permissions: manifest.permissions });
    expect(manifest.parameters).toEqual(expect.arrayContaining(excerpt('manifest.json#parameters').parameters));
    for (const parameter of manifest.parameters.filter(({ type, name }) => type === 'connector' && name !== 'crm'))
        expect(JSON.parse(EXCERPTS[`manifest.json#${parameter.name}`])).toEqual(parameter);
    expect(excerpt('apps/features.manifest.json#pwa')).toEqual({ pwa: appManifest.pwa });
});
