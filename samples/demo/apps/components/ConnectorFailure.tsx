import type { ConnectorParameter } from '../../processes/missing-connectors.process';
import { useMissingConnectors } from '../lib/useMissingConnectors';
import { MissingConnector } from './MissingConnector';
import { Failure } from './ui';

interface Props {
    error?: string;
    code?: string;
    /** The parameter of the project that waits for the connector */
    parameter: ConnectorParameter;
}

/** Why a page that needs a connector failed: when nobody bound one, what to do about it. */
export function ConnectorFailure({ error, code, parameter }: Props) {
    const missing = useMissingConnectors();
    if (code !== 'connector.notBound') return <Failure>{error}</Failure>;
    // The page says above how to bind one, unless it learned only now that none is bound
    return missing?.has(parameter)
        ? <Failure>No connector is bound to <code className="font-mono">{parameter}</code> yet.</Failure>
        : <MissingConnector parameter={parameter} alert />;
}
