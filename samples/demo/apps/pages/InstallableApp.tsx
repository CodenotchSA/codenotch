import { Button, Failure, Hint } from '../components/ui';
import { isInstalled, useInstallOffer } from '../lib/install';
import { useWork } from '../lib/useWork';

export function InstallableApp() {
    const offer = useInstallOffer();
    const { busy, error, run } = useWork();

    return <>
        <div className="flex items-center gap-4">
            <img src="assets/icon-192.png" alt="" className="size-16 rounded-xl" />
            {isInstalled()
                ? <p className="text-sm font-medium text-good">You are in the installed app.</p>
                : offer
                    ? <Button busy={busy} onClick={() => run(async () => { await offer.prompt(); })}>Install the app</Button>
                    : <Hint>The menu of your browser installs this page as an app, when it can.</Hint>}
        </div>
        <Hint>It gets an icon and a window of its own, and opens without a network.</Hint>
        <Failure>{error}</Failure>
    </>;
}
