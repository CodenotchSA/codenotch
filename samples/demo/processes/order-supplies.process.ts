import { call, type FileTransferItem, process } from '@codenotch/process';
import { Products } from '../tables/products';

export const orderSupplies = process<Record<string, never>, FileTransferItem[]>({
    id: 'OrderSupplies',
    description: 'Leaves the order of the day on the server of the supplier.',
    auth: { scope: 'internal' },
    trigger: call(),
    run: async ctx => {
        const missing = await ctx.table(Products).filter(product => product.Stock.LessThan(10)).run();
        const lines = missing.map(({ Name, Stock }) => `${Name},${20 - Stock}`);

        // The folder is created when it is missing, and a file of the same name is replaced
        const supplier = ctx.fileTransfer();
        const day = ctx.now().toISOString().slice(0, 10);
        await supplier.upload(`orders/${day}.csv`, ['Product,Quantity', ...lines].join('\n'));

        return supplier.list('orders');
    },
});
