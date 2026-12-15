import { useCodenotch } from '@codenotch/react';
import { Hint, Table } from '../components/ui';

const PARAMETERS = [
    { name: 'welcomeMessage', readers: 'The processes and the app' },
    { name: 'maxResults', readers: 'The processes' },
    { name: 'partnerApiKey', readers: 'The processes, and it is never shown again' },
];

export function Parameters() {
    const cn = useCodenotch();
    const { clusterUrl = '', serviceName } = cn.env;

    return <>
        <p className="text-xl font-medium">{cn.params.welcomeMessage.getValue()}</p>
        <Table
            columns={['Parameter', 'Who reads it', 'In this page']}
            rows={PARAMETERS.map(({ name, readers }) => [
                <span className="font-mono text-xs">{name}</span>,
                readers,
                // Only what the manifest declares "clientVisible" reaches a browser
                cn.params[name].getValue() ?? <span className="text-muted">Not sent</span>,
            ])} />
        <Hint>
            <a
                href={`${clusterUrl}/portal/projects/${serviceName}?tab=parameters`}
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:text-accent-strong">
                Change the message in the portal
            </a>, then load this page again.
        </Hint>
    </>;
}
