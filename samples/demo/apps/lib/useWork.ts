import { useCallback, useState } from 'react';

/** Runs the work of a button: `busy` while it lasts, `error` when it fails, with its `code` if it has one. */
export function useWork() {
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<{ message: string; code?: string }>();

    const run = useCallback(async (work: () => Promise<void>) => {
        setBusy(true);
        setFailure(undefined);
        try {
            await work();
        }
        catch (thrown) {
            setFailure(thrown instanceof Error ? thrown : { message: String(thrown) });
        }
        finally {
            setBusy(false);
        }
    }, []);

    return { busy, error: failure?.message, code: failure?.code, run };
}
