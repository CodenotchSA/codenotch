import { api, Decimal, NotFoundError, process } from '@codenotch/process';
import { OrderLines, Orders } from '../tables/orders';
import invoicePdf from '../templates/invoice-pdf';

export const printInvoice = process<{ id: string }, void>({
    id: 'PrintInvoice',
    description: 'Prints the invoice of an order, and answers with the PDF.',
    auth: { scope: 'public' },
    trigger: api.post('/orders/{id:guid}/invoice'),
    run: async (ctx, { id }) => {
        const [order] = await ctx.table(Orders)
            .filter(order => order.Id.Equal(id))
            .select(order => ({
                customer: order.Customer,
                Lines: order.Lines(OrderLines, lines => lines.select(line => ({
                    product: line.Product.Name,
                    quantity: line.Quantity,
                    price: line.Price,
                }))),
            }))
            .run();
        if (order === undefined) throw new NotFoundError('There is no such order.');

        // Decimal keeps money exact, which a number does not
        const lines = order.Lines.map(({ product, quantity, price }) =>
            ({ product, quantity, amount: Decimal.from(price).times(quantity).toFixed(2) }));

        const invoice = await ctx.render.pdf(invoicePdf, {
            customer: order.customer,
            date: ctx.now().toISOString().slice(0, 10),
            lines,
            total: lines.reduce((sum, { amount }) => sum.plus(amount), Decimal.from(0)).toFixed(2),
        }, {
            filename: `invoice-${id}.pdf`,
            // The portal finds the PDF by these two
            user: order.customer,
            tags: ['invoice'],
        });

        // The host keeps the PDF: the process has its id, its name and its size, never its bytes
        await ctx.respond(200, { rendering: invoice });
    },
});
