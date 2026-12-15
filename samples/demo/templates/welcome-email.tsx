import { template } from '@codenotch/process/template';
import { renderToStaticMarkup } from 'react-dom/server';

export interface Welcome {
    name: string;
    /** The free coffees of a new member */
    coffees: number;
}

// The styles go on the elements: many mail programs drop the others
const PAGE = { margin: 0, padding: '32px 16px', background: '#f4f6f8', fontFamily: 'Arial, sans-serif' };
const CARD = { maxWidth: 440, margin: '0 auto', padding: 32, background: '#ffffff', borderRadius: 12 };
const OFFER = { margin: '24px 0 0', padding: 16, background: '#115577', color: '#ffffff', borderRadius: 8 };

const Mail = ({ name, coffees }: Welcome) =>
    <html lang="en">
        <body style={PAGE}>
            <div style={CARD}>
                <h1 style={{ margin: 0, fontSize: 22, color: '#17212b' }}>Welcome, {name}</h1>
                <p style={{ fontSize: 15, lineHeight: '24px', color: '#4a5763' }}>
                    The coffee shop is open every day, from 7 to 18.
                </p>
                <p style={OFFER}>Your first {coffees} coffees are on us.</p>
            </div>
        </body>
    </html>;

// A function: data in, an email out. It uses the packages you like, here React
export default template.email((welcome: Welcome) => ({
    subject: `Welcome, ${welcome.name}`,
    html: `<!doctype html>${renderToStaticMarkup(<Mail {...welcome} />)}`,
    text: `Welcome, ${welcome.name}. Your first ${welcome.coffees} coffees are on us.`,
}));
