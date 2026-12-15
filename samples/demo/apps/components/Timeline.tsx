export interface Bar {
    label: string;
    /** ISO-8601 instants: when it was asked for, when the work began, when it ended */
    asked?: string;
    began: string;
    ended: string;
    note: string;
    failed?: boolean;
}

/** What ran when, one line each, on a shared scale. The time before the work began is dimmed. */
export function Timeline({ bars }: { bars: Bar[] }) {
    if (bars.length === 0) return null;
    const from = Math.min(...bars.map(bar => Date.parse(bar.asked ?? bar.began)));
    const span = Math.max(...bars.map(bar => Date.parse(bar.ended))) - from;
    const at = (instant: string) => (Date.parse(instant) - from) / span * 100;

    return <ul className="grid gap-2 text-sm">
        {bars.map(({ label, asked, began, ended, note, failed }) => <li key={label} className="grid grid-cols-[5rem_1fr_5rem] items-center gap-3">
            <span className="truncate font-medium">{label}</span>
            <span className="relative h-6 rounded bg-sunk">
                {asked && <span className="absolute inset-y-0 rounded bg-line" style={{ left: `${at(asked)}%`, width: `${at(began) - at(asked)}%` }} />}
                <span className={`absolute inset-y-0 rounded ${failed ? 'bg-bad' : 'bg-accent'}`} style={{ left: `${at(began)}%`, width: `${at(ended) - at(began)}%` }} />
            </span>
            <span className={failed ? 'text-bad' : 'text-muted'}>{note}</span>
        </li>)}
    </ul>;
}

/** The time between two instants, as '2.4 s'. */
export const seconds = (from: string, to: string) => `${((Date.parse(to) - Date.parse(from)) / 1000).toFixed(1)} s`;
