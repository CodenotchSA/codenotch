import { call, process } from '@codenotch/process';

/** The connector parameters of the manifest. A page that needs one names it in apps/catalog.ts. */
export const CONNECTOR_PARAMETERS = [
    'crm', 'payments', 'recipes', 'bucket', 'mail', 'rates', 'reader', 'reviews', 'supplier', 'texts', 'team', 'passKey', 'sorter',
] as const;

export type ConnectorParameter = typeof CONNECTOR_PARAMETERS[number];

// The app asks once, when it opens, and marks the pages that would fail
export const missingConnectors = process<Record<string, never>, { missing: ConnectorParameter[] }>({
    id: 'MissingConnectors',
    description: 'Names the connector parameters of the project that nobody bound.',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: call(),
    run: async ctx => {
        const missing: ConnectorParameter[] = [];
        for (const parameter of CONNECTOR_PARAMETERS) {
            if (!await ctx.connectors.isBound(parameter)) missing.push(parameter);
        }
        return { missing };
    },
});
