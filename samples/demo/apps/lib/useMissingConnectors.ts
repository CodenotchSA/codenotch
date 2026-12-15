import { useEffect, useState } from 'react';
import { missingConnectors } from '../../processes/missing-connectors.process';
import { start } from './start';

let reading: Promise<ReadonlySet<string>> | undefined;

/**
 * The connector parameters of the project that nobody bound, read once when the app opens:
 * undefined until they are known, none when they could not be read.
 */
export function useMissingConnectors(): ReadonlySet<string> | undefined {
    const [missing, setMissing] = useState<ReadonlySet<string>>();
    useEffect(() => {
        reading ??= start(missingConnectors, {}).then(found => new Set<string>(found.missing), () => new Set<string>());
        let current = true;
        void reading.then(found => { if (current) setMissing(found); });
        return () => { current = false; };
    }, []);
    return missing;
}
