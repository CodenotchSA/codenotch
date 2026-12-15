import { api, process } from '@codenotch/process';

// 'crm' is an optional connector of the manifest, whose tables are in external/crm.db-schema.xml.
// While it is not bound to a database, the project installs and only this query fails.
export const crmInvoices = process<Record<string, never>, { invoices: unknown[] }>({
    id: 'CrmInvoices',
    description: 'Reads the invoices of an external database.',
    auth: { scope: 'public' },
    trigger: api.get('/crm/invoices'),
    run: async ctx => {
        const invoices = await ctx.query(
            '<CNQL xmlns="crm" Format="LIST"><Invoices><Id /><Balance /></Invoices></CNQL>');
        return { invoices };
    },
});
