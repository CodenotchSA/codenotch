import { useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { CHAPTERS, type Chapter, type Feature } from './catalog';
import { MissingConnector, WarningIcon } from './components/MissingConnector';
import { Source } from './components/Source';
import { Hint, Input } from './components/ui';
import { pageUrl, useRoute } from './lib/route';
import { search } from './lib/search';
import { useMissingConnectors } from './lib/useMissingConnectors';
import './features.css';

// The frame of the app. A feature is an entry of catalog.ts and a component of pages/.
export default function Features() {
    const route = useRoute();
    const [query, setQuery] = useState('');
    const missing = useMissingConnectors();
    const needsConnector = ({ connector }: Feature) => connector !== undefined && missing?.has(connector) === true;
    const found = search(CHAPTERS, query);
    const feature = CHAPTERS.flatMap(chapter => chapter.features).find(candidate => candidate.path === route);

    useEffect(() => { window.scrollTo(0, 0); }, [route]);

    return <div className="min-h-screen bg-ground text-ink lg:flex">
        <nav aria-label="Features" aria-busy={missing === undefined} className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
            <div className="grid gap-2 p-4 pb-1">
                <a href={pageUrl()} className="px-3 py-2 font-semibold">Codenotch Demo</a>
                <Search query={query} setQuery={setQuery} found={found} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                {found.map(chapter => <div key={chapter.title} className="mt-4">
                    <p className="px-3 text-xs font-medium text-muted">{chapter.title}</p>
                    {chapter.features.map(feature => <a key={feature.path} href={pageUrl(feature.path)} aria-current={feature.path === route ? 'page' : undefined}
                        className="mt-0.5 flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition hover:bg-sunk aria-[current]:bg-accent-soft aria-[current]:font-medium aria-[current]:text-accent">
                        {feature.title}
                        {needsConnector(feature) && <WarningIcon />}
                    </a>)}
                </div>)}
            </div>
        </nav>
        <main className={`mx-auto w-full min-w-0 px-5 py-8 sm:px-8 lg:py-12 ${feature?.wide ? 'max-w-7xl' : 'max-w-4xl'}`}>
            {feature
                ? <FeaturePage key={feature.path} feature={feature} needsConnector={needsConnector(feature)} />
                : <Home query={query} setQuery={setQuery} found={found} needsConnector={needsConnector} />}
        </main>
    </div>;
}

interface SearchProps {
    query: string;
    setQuery: (query: string) => void;
    found: Chapter[];
}

/** Narrows the list as one types. Enter opens the first feature found. */
const Search = ({ query, setQuery, found }: SearchProps) =>
    <form role="search" className="grid gap-2" onSubmit={event => {
        event.preventDefault();
        if (query.trim() && found[0]) window.location.href = pageUrl(found[0].features[0].path);
    }}>
        <Input type="search" aria-label="Search the features" placeholder="Search" value={query} onChange={event => setQuery(event.target.value)} />
        <div role="status">{found.length === 0 && <Hint>No feature found.</Hint>}</div>
    </form>;

const Home = ({ needsConnector, ...props }: SearchProps & { needsConnector: (feature: Feature) => boolean }) => <>
    <h1 className="text-3xl font-semibold tracking-tight">What Codenotch does</h1>
    <p className="mt-2 text-muted">Pick a feature, try it, read its code.</p>
    {/* Where the screen has no room for the menu, its search is here */}
    <div className="mt-6 lg:hidden"><Search {...props} /></div>
    {props.found.map(chapter => <section key={chapter.title} className="mt-10">
        <h2 className="text-sm font-medium text-muted">{chapter.title}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {chapter.features.map(feature => <a key={feature.path} href={pageUrl(feature.path)}
                className="rounded-xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-sm">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="font-medium">{feature.title}</h3>
                    {needsConnector(feature) && <WarningIcon />}
                </div>
                <p className="mt-1 text-sm text-muted">{feature.text}</p>
            </a>)}
        </div>
    </section>)}
</>;

function FeaturePage({ feature: { title, text, process, connector, files, Demo }, needsConnector }: { feature: Feature; needsConnector: boolean }) {
    const { serviceName, clusterUrl = '' } = useCodenotch().env;

    return <>
        <a href={pageUrl()} className="text-sm text-accent lg:hidden">All features</a>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight lg:mt-0">{title}</h1>
        <p className="mt-2 text-muted">{text}</p>
        {needsConnector && connector && <div className="mt-6"><MissingConnector parameter={connector} /></div>}
        <section aria-label="Try it" className="mt-8 grid gap-5 rounded-xl border border-line bg-surface p-5">
            <Demo />
        </section>
        <div className="mt-8 mb-3 flex items-baseline justify-between gap-4">
            <h2 className="font-medium">The code</h2>
            {process && <a href={`${clusterUrl}/portal/projects/${serviceName}/processes/${process}`} target="_blank" rel="noreferrer"
                className="text-sm text-accent hover:text-accent-strong">See its runs in the portal</a>}
        </div>
        <Source files={files} />
    </>;
}
