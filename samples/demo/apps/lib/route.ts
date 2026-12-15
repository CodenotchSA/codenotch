import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
    window.addEventListener('hashchange', listener);
    return () => window.removeEventListener('hashchange', listener);
};

/** The page the address names after its '#/', '' for the home page. */
export const useRoute = () => useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#\/?/, ''));

/** The address of a page. A bare '#/' would follow the <base> the host sets, and load the app again. */
export const pageUrl = (path = '') => `${window.location.href.split('#')[0]}#/${path}`;
