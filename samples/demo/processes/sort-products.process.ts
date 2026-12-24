import { call, process, ProcessError } from '@codenotch/process';
import { Products } from '../tables/products';

export const sortProducts = process<Record<string, never>, { names: string[] }>({
    id: 'SortProducts',
    description: 'Has a program of the host put the names of the products in order.',
    // A program starts on the host at each run: it is not open to everyone
    auth: { scope: 'internal' },
    trigger: call(),
    run: async ctx => {
        const products = await ctx.table(Products).run();
        const lines = products.map(product => product.Name).join('\n') + '\n';

        // Which program runs, and with which arguments, is in the connector: the process only
        // gives it something to read. It could add arguments, if the connector allowed them
        const sorted = await ctx.command().run([], { stdin: lines });

        // An exit code other than 0 is an answer like any other: the process decides what it means
        if (!sorted.ok)
            throw new ProcessError('sorter.failed', { message: sorted.stderr.trim() || `The program ended with the code ${sorted.exitCode}.` });

        return { names: sorted.stdout.split(/\r?\n/).filter(name => name !== '') };
    },
});
