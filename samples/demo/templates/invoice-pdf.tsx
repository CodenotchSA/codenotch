import { template } from '@codenotch/process/template';
import { renderToStaticMarkup } from 'react-dom/server';

export interface Invoice {
    customer: string;
    date: string;
    lines: { product: string; quantity: number; amount: string }[];
    total: string;
}

// Plain CSS: a browser prints the page on the host, with the page numbers in its margin
const STYLES = `
    body { font: 13px Arial, sans-serif; color: #17212b; }
    h1 { margin: 0 0 4px; font-size: 26px; color: #115577; }
    table { width: 100%; margin-top: 40px; border-collapse: collapse; }
    td { padding: 10px 0; border-bottom: 1px solid #dde3e8; }
    td:last-child { text-align: right; }
    tfoot td { border: 0; font-size: 16px; font-weight: bold; }
    @page { @bottom-right { content: counter(page) " / " counter(pages); font: 10px Arial, sans-serif; } }
`;

const Page = ({ customer, date, lines, total }: Invoice) =>
    <html lang="en">
        <head>
            <meta charSet="utf-8" />
            <title>{`Invoice for ${customer}`}</title>
            <style dangerouslySetInnerHTML={{ __html: STYLES }} />
        </head>
        <body>
            <h1>Invoice</h1>
            <p>For {customer}, on {date}</p>
            <table>
                <tbody>
                    {lines.map(({ product, quantity, amount }) => <tr key={product}>
                        <td>{quantity} × {product}</td>
                        <td>{amount}</td>
                    </tr>)}
                </tbody>
                <tfoot>
                    <tr><td>Total</td><td>CHF {total}</td></tr>
                </tfoot>
            </table>
        </body>
    </html>;

export default template.pdf({ format: 'A5', margins: '18mm' }, (invoice: Invoice) => ({
    html: `<!doctype html>${renderToStaticMarkup(<Page {...invoice} />)}`,
}));
