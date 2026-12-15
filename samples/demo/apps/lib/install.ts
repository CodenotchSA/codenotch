import { useSyncExternalStore } from 'react';

/** What the browser hands over when the app can be installed. Not every browser does. */
interface InstallOffer extends Event {
    prompt(): Promise<unknown>;
}

let offer: InstallOffer | undefined;
const listeners = new Set<() => void>();

const keep = (kept: InstallOffer | undefined) => {
    offer = kept;
    listeners.forEach(listener => listener());
};

// The offer comes once, as the app opens, whatever page it opens on: it is kept for the button
window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    keep(event as InstallOffer);
});
window.addEventListener('appinstalled', () => keep(undefined));

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};

/** The offer of the browser to install the app, while there is one. */
export const useInstallOffer = () => useSyncExternalStore(subscribe, () => offer);

/** Whether the app runs in a window of its own, as installed. */
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;
