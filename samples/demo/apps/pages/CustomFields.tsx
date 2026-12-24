import { useEffect, useState } from 'react';
import { addField, readRegulars, removeField, restoreField, setField, type Field, type FieldType, type Regular } from '../../processes/shop-fields.process';
import { Button, Failure, Hint, Input, Select, Table } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const TYPES: FieldType[] = ['text', 'number', 'boolean', 'date'];

export function CustomFields() {
    const { busy, error, run } = useWork();
    const [fields, setFields] = useState<Field[]>([]);
    const [regulars, setRegulars] = useState<Regular[]>([]);
    const [name, setName] = useState('');
    const [type, setType] = useState(TYPES[0]);
    const [sortBy, setSortBy] = useState('');
    const [removed, setRemoved] = useState<{ name: string; transactionId: string } | null>(null);

    const load = async () => {
        const read = await start(readRegulars, { sortBy: sortBy || undefined });
        setFields(read.fields);
        setRegulars(read.regulars);
    };

    useEffect(() => { void run(load); }, [sortBy]);

    const add = () => run(async () => {
        await start(addField, { name: name.trim(), type });
        setName('');
        await load();
    });

    const remove = (field: Field) => run(async () => {
        const { transactionId } = await start(removeField, { name: field.name });
        setRemoved(transactionId === null ? null : { name: field.name, transactionId });
        if (sortBy === field.name) setSortBy('');
        await load();
    });

    const restore = (transactionId: string) => run(async () => {
        await start(restoreField, { transactionId });
        setRemoved(null);
        await load();
    });

    const note = (regular: Regular, field: Field, text: string) => {
        if (text === String(regular.custom[field.name] ?? '')) return;
        void run(async () => {
            await start(setField, { id: regular.id, name: field.name, value: text === '' ? null : text });
            await load();
        });
    };

    return <>
        <div className="flex flex-wrap items-center gap-3">
            <Input aria-label="Field name" placeholder="A field: Favourite, Visits" value={name} onChange={event => setName(event.target.value)} className="w-56" />
            <Select aria-label="Field type" value={type} onChange={event => setType(event.target.value as FieldType)}>
                {TYPES.map(option => <option key={option}>{option}</option>)}
            </Select>
            <Button busy={busy || name.trim() === ''} onClick={add}>Add the field</Button>
            <Select aria-label="Sort by" value={sortBy} onChange={event => setSortBy(event.target.value)}>
                <option value="">Sorted by name</option>
                {fields.map(field => <option key={field.name} value={field.name}>Sorted by {field.name}</option>)}
            </Select>
        </div>
        <Table
            columns={['Regular', ...fields.map(field => `${field.name} (${field.type})`)]}
            rows={regulars.map(regular => [regular.name, ...fields.map(field =>
                <Input
                    key={`${field.name}:${String(regular.custom[field.name] ?? '')}`}
                    aria-label={`${field.name} of ${regular.name}`}
                    defaultValue={String(regular.custom[field.name] ?? '')}
                    onBlur={event => note(regular, field, event.target.value.trim())}
                    className="w-36" />)])} />
        <div className="flex flex-wrap items-center gap-3">
            {fields.map(field => <Button key={field.name} quiet busy={busy} onClick={() => remove(field)}>Remove {field.name}</Button>)}
            {removed && <Button quiet busy={busy} onClick={() => restore(removed.transactionId)}>Put {removed.name} back</Button>}
        </div>
        {fields.length === 0 && <Hint>The table has no field yet: add one, then note its value for a regular.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
