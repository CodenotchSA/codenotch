import type { ReactNode } from 'react';
import { useCodenotch } from '@codenotch/react';
import type { ConnectorParameter } from '../../processes/missing-connectors.process';

interface Need {
    /** The kind of connector the portal asks for */
    kind: string;
    /** What it is added with */
    what: ReactNode;
    /** Whether "Set up mock providers" binds one: a development host has a mock of its kind */
    mock?: true;
}

const code = (text: string) => <code className="font-mono break-all">{text}</code>;

/** What each connector parameter of the project waits for. */
const NEEDS: Record<ConnectorParameter, Need> = {
    payments: { kind: 'Payment', what: <>an account at Stripe or PayPal</>, mock: true },
    bucket: { kind: 'Object storage', what: <>an S3 bucket or an Azure Blob container</>, mock: true },
    recipes: { kind: 'Git repository', what: <>a repository and its branch {code('main')}</>, mock: true },
    passKey: { kind: 'Signing key', what: <>what {code('openssl ecparam -name prime256v1 -genkey -noout')} writes</>, mock: true },
    rates: { kind: 'HTTP API', what: <>the base URL {code('https://api.frankfurter.dev/v1')}, which needs no account</> },
    mail: { kind: 'Email', what: <>an SMTP server. Mailpit, on the machine of the host, only catches the emails: {code('localhost')}, port {code('1025')}</> },
    reader: { kind: 'LLM', what: <>the key of a provider, or the address of a model on your machine, with Ollama for one</> },
    reviews: { kind: 'Decision model', what: <>the key of an account at TypeSafe</> },
    supplier: { kind: 'File transfer', what: <>the address of an SFTP server and how to sign in</> },
    texts: { kind: 'SMS', what: <>an account at Twilio</> },
    team: { kind: 'Chat', what: <>a channel of Slack, Microsoft Teams or Telegram</> },
    sorter: { kind: 'Command', what: <>the full path of a program that prints the lines it reads, in order: {code('/usr/bin/sort')}, or {code('C:\\Windows\\System32\\sort.exe')} on Windows</> },
    crm: { kind: 'Database', what: <>a database that has the tables of {code('external/crm.db-schema.xml')}</> },
};

/** Marks what needs a connector that nobody bound. */
export const WarningIcon = () =>
    <svg role="img" aria-label="Needs a connector" viewBox="0 0 16 16" className="size-4 shrink-0 text-warn">
        <path fill="currentColor" d="M8 1.5a1 1 0 0 1 .87.5l6.5 11.25A1 1 0 0 1 14.5 14.75h-13a1 1 0 0 1-.87-1.5L7.13 2a1 1 0 0 1 .87-.5Zm0 4a.75.75 0 0 0-.75.75v3.5a.75.75 0 0 0 1.5 0v-3.5A.75.75 0 0 0 8 5.5Zm0 7.25a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z" />
    </svg>;

/**
 * Says that nobody bound a connector to the parameter, and how to bind one. Above the section
 * to try, it is a note; where a run failed for it, an alert.
 */
export function MissingConnector({ parameter, alert }: { parameter: ConnectorParameter; alert?: boolean }) {
    const { clusterUrl = '', serviceName } = useCodenotch().env;
    const { kind, what, mock } = NEEDS[parameter];
    const link = { target: '_blank', rel: 'noreferrer', className: 'font-medium text-accent hover:text-accent-strong' };
    const parameters = `${clusterUrl}/portal/projects/${serviceName}?tab=parameters`;

    return <div role={alert ? 'alert' : 'note'} aria-label="Missing connector" className="flex gap-3 rounded-lg bg-warn-soft p-4 text-sm">
        <WarningIcon />
        <div className="grid gap-2">
            <p className="font-medium">This page needs a connector, and none is bound to its parameter {code(parameter)}.</p>
            <ul className="grid list-disc gap-1 pl-5">
                {mock && <li>
                    On a development host, <a href={parameters} {...link}>Set up mock providers</a>, in the parameters of
                    {' '}the project, binds a mock of its kind.
                </li>}
                <li>
                    <a href={`${clusterUrl}/portal/connectors`} {...link}>{mock ? 'Or add one' : 'Add one'} in the portal</a>, of kind {kind},
                    {' '}with {what}. Then <a href={parameters} {...link}>bind it to the project</a> as {code(parameter)}.
                </li>
            </ul>
        </div>
    </div>;
}
