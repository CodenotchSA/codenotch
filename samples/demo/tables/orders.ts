import { defineEntity, p, type InferEntity } from '@codenotch/orm';
import { Products } from './products';

/** An order has many lines. Deleting it deletes them. */
export const Orders = defineEntity({
    name: 'orders',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        CreatedAt: p.createdAt(),
        Customer: p.string(),
        Lines: () => p.hasMany(OrderLines, { belongsTo: 'Order', onDelete: 'cascade' }),
    },
});

/** A line belongs to an order, and to a product. */
export const OrderLines = defineEntity({
    name: 'order_lines',
    accessPolicy: {
        everyone: { read: 'all', create: 'none', update: 'none', delete: 'none' },
    },
    properties: {
        Id: p.uuid().primary(),
        Quantity: p.int(),
        /** The price on the day of the order: the one of the product may change */
        Price: p.decimal(8, 2),
        Order: () => p.belongsTo(Orders, { key: 'OrderId' }),
        Product: () => p.belongsTo(Products, { key: 'ProductId' }),
    },
});

export type IOrders = InferEntity<typeof Orders>;
export type IOrderLines = InferEntity<typeof OrderLines>;
