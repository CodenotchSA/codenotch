import { call, process, ProcessError, type AddedColumn, type AddedColumnType } from '@codenotch/process';
import { Regulars } from '../tables/regulars';

export type Field = AddedColumn;
export type FieldType = AddedColumnType;
export type Regular = { id: string; name: string; custom: Record<string, string | number | boolean> };

/** The page stops at a handful of fields. */
const MOST_FIELDS = 5;

export const addField = process<{ name: string; type: FieldType }, Field>({
    id: 'AddField',
    description: 'Adds a field to the regulars of the shop.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, field) => {
        const regulars = ctx.table(Regulars);
        const fields = await regulars.columns();
        if (fields.length >= MOST_FIELDS && !fields.some(({ name }) => name.toLowerCase() === field.name.toLowerCase())) {
            throw new ProcessError('fields.tooMany', { status: 409, message: `The regulars have ${MOST_FIELDS} fields already.` });
        }
        // The column exists once this returns. Adding it again changes nothing
        return await regulars.addColumn(field);
    },
});

export const removeField = process<{ name: string }, { transactionId: string | null }>({
    id: 'RemoveField',
    description: 'Removes a field of the regulars, with its values.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { name }) => {
        // The column goes with the values the regulars hold for it. The transaction answered brings both back
        return await ctx.table(Regulars).dropColumn(name);
    },
});

export const restoreField = process<{ transactionId: string }, void>({
    id: 'RestoreField',
    description: 'Puts a removed field back, with its values.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { transactionId }) => {
        await ctx.data.rollback(transactionId).run();
    },
});

export const setField = process<{ id: string; name: string; value: string | null }, void>({
    id: 'SetField',
    description: 'Notes the value of a field for a regular.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { id, name, value }) => {
        // The values of the added columns go under custom, by the name of their column.
        // The database reads a text as the type of the column: '3' is a number for a number. null clears the value
        await ctx.table(Regulars).write(id, { custom: { [name]: value } });
    },
});

export const readRegulars = process<{ sortBy?: string }, { fields: Field[]; regulars: Regular[] }>({
    id: 'ReadRegulars',
    description: 'Reads the regulars with their fields, sorted by one of them.',
    auth: { scope: 'public' },
    trigger: call(),
    run: async (ctx, { sortBy }) => {
        const regulars = ctx.table(Regulars);
        const fields = await regulars.columns();
        const field = fields.find(({ name }) => name === sortBy)?.name;

        // custom(name) is the value of one added column: it sorts here, and filters and selects the same way
        const sorted = field === undefined ? regulars.orderBy('Name', 'ASC') : regulars.orderBy(regular => regular.custom(field), 'DESC');

        // A whole row comes back with custom: the values it holds, by column name
        const rows = await sorted.run();
        return { fields, regulars: rows.map(({ Id, Name, custom }) => ({ id: Id, name: Name, custom })) };
    },
});
