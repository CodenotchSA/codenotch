import { useCodenotch } from '@codenotch/react';
// Generated from menu.i18n.csv: a method per row, and its {0} is an argument
import menu from '../../generated/menu.i18n';
import { Button } from '../components/ui';

const nameOf = (language: string) => new Intl.DisplayNames([language], { type: 'language' }).of(language);

export function Translations() {
    // The component renders again when the language changes, and its texts follow
    const cn = useCodenotch();
    const language = cn.getLanguage();
    const price = new Intl.NumberFormat(language, { style: 'currency', currency: 'CHF' });

    const items = [
        { name: menu.espresso(), price: 3.5, left: 40 },
        { name: menu.tea(), price: 4.2, left: 12 },
        { name: menu.cake(), price: 5.8, left: 3 },
    ];

    return <>
        <div className="flex flex-wrap gap-2">
            {cn.getLanguages().map(other =>
                <Button key={other} quiet={other !== language} className="capitalize"
                    onClick={() => cn.setLanguage(other)}>
                    {nameOf(other)}
                </Button>)}
        </div>
        <div lang={language} className="rounded-lg bg-sunk p-5">
            <p className="text-sm text-muted">{menu.greeting('Ada')}</p>
            <p className="mt-1 font-medium">{menu.title()}</p>
            <ul className="mt-3 grid gap-2 text-sm">
                {items.map(item => <li key={item.name} className="flex gap-4">
                    <span className="flex-1">{item.name}</span>
                    <span className="text-muted">{menu.left(String(item.left))}</span>
                    <span className="w-24 text-right tabular-nums">{price.format(item.price)}</span>
                </li>)}
            </ul>
        </div>
    </>;
}
