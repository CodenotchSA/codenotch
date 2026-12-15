import type { ComponentProps, ReactNode } from 'react';
import type { Answer } from '../lib/api';

export function Button({ busy, quiet, className = '', ...props }: ComponentProps<'button'> & { busy?: boolean; quiet?: boolean }) {
    const look = quiet
        ? 'border border-line bg-surface hover:border-accent'
        : 'bg-accent text-on-accent hover:bg-accent-strong';
    return <button type="button" disabled={busy || props.disabled} {...props}
        className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-default disabled:opacity-50 ${look} ${className}`} />;
}

export const Input = ({ className = '', ...props }: ComponentProps<'input'>) =>
    <input {...props} className={`min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none transition focus:border-accent ${className}`} />;

export const Select = ({ className = '', ...props }: ComponentProps<'select'>) =>
    <select {...props} className={`cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none transition focus:border-accent ${className}`} />;

export const TextArea = ({ className = '', ...props }: ComponentProps<'textarea'>) =>
    <textarea {...props} className={`resize-y rounded-lg border border-line bg-sunk p-3 text-sm leading-relaxed outline-none transition focus:border-accent ${className}`} />;

/** Rows under the names of their columns. */
export const Table = ({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) =>
    <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm">
            <thead className="bg-sunk text-muted">
                <tr>{columns.map(column => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr>
            </thead>
            <tbody>
                {rows.map((cells, row) => <tr key={row} className="border-t border-line">
                    {cells.map((cell, column) => <td key={column} className="px-3 py-2 tabular-nums">{cell}</td>)}
                </tr>)}
            </tbody>
        </table>
    </div>;

export const Failure = ({ children }: { children?: ReactNode }) =>
    children ? <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{children}</p> : null;

export const Hint = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted">{children}</p>;

/** What a route answered: its status and its body. */
export const AnswerView = ({ answer }: { answer?: Answer }) => answer === undefined ? null :
    <div className="overflow-hidden rounded-lg border border-line text-sm">
        <p className={`border-b border-line px-3 py-1.5 font-mono font-medium ${answer.status < 400 ? 'text-good' : 'text-bad'}`}>{answer.status}</p>
        <pre className="max-h-64 overflow-auto bg-sunk p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">{JSON.stringify(answer.body, null, 2)}</pre>
    </div>;

export interface Step {
    label: string;
    detail?: string;
    state: 'todo' | 'doing' | 'done';
}

/** The steps of something under way, from the first to the last. */
export const Steps = ({ steps }: { steps: Step[] }) =>
    <ol className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {steps.map(step => <li key={step.label} className={`border-t-2 pt-2 transition-colors duration-500 ${step.state === 'todo' ? 'border-line' : 'border-accent'}`}>
            <p className={`text-sm font-medium ${step.state === 'todo' ? 'text-muted' : ''} ${step.state === 'doing' ? 'animate-pulse text-accent' : ''}`}>{step.label}</p>
            <p className="min-h-5 text-sm text-muted">{step.state === 'todo' ? '' : step.detail}</p>
        </li>)}
    </ol>;
