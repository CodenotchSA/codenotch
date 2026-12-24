// The rows the SeedCoffeeShop process writes. Their ids never change, so that writing them again
// puts back the same rows.
const id = (table: number, row: number) => `${table}0000000-0000-4000-8000-00000000000${row}`;

export const PRODUCTS = [
    { Id: id(1, 1), Name: 'Espresso beans', Category: 'Coffee', Price: '14.50', Stock: 12 },
    { Id: id(1, 2), Name: 'Decaf beans', Category: 'Coffee', Price: '15.20', Stock: 8 },
    { Id: id(1, 3), Name: 'Green tea', Category: 'Tea', Price: '7.80', Stock: 20 },
    { Id: id(1, 4), Name: 'Earl Grey', Category: 'Tea', Price: '8.40', Stock: 5 },
    { Id: id(1, 5), Name: 'Moka pot', Category: 'Equipment', Price: '32.00', Stock: 6 },
    { Id: id(1, 6), Name: 'Hand grinder', Category: 'Equipment', Price: '49.90', Stock: 4 },
] as const;

export const ORDERS = [
    { Id: id(2, 1), Customer: 'Ada' },
    { Id: id(2, 2), Customer: 'Grace' },
    { Id: id(2, 3), Customer: 'Alan' },
];

export const ORDER_LINES = [
    { Id: id(3, 1), OrderId: id(2, 1), ProductId: id(1, 1), Quantity: 2, Price: '14.50' },
    { Id: id(3, 2), OrderId: id(2, 1), ProductId: id(1, 5), Quantity: 1, Price: '32.00' },
    { Id: id(3, 3), OrderId: id(2, 2), ProductId: id(1, 3), Quantity: 3, Price: '7.80' },
    { Id: id(3, 4), OrderId: id(2, 3), ProductId: id(1, 6), Quantity: 1, Price: '49.90' },
    { Id: id(3, 5), OrderId: id(2, 3), ProductId: id(1, 2), Quantity: 1, Price: '15.20' },
];

export const ACCOUNTS = [
    { Id: id(4, 1), Owner: 'Ada' },
    { Id: id(4, 2), Owner: 'Grace' },
];

export const ENTRIES = [
    { Id: id(7, 1), AccountId: id(4, 1), Amount: '500.00' },
    { Id: id(7, 2), AccountId: id(4, 2), Amount: '200.00' },
];

export const SUPPLIERS = [
    { Id: id(5, 1), Name: 'Contoso Roasters', Discount: 12 },
    { Id: id(5, 2), Name: 'Northwind Teas', Discount: 8 },
];

export const REGULARS = [
    { Id: id(8, 1), Name: 'Ada' },
    { Id: id(8, 2), Name: 'Grace' },
    { Id: id(8, 3), Name: 'Alan' },
];

export const ARTICLES = [
    {
        Id: id(6, 1),
        Title: 'Returns',
        Body: 'Send a product back within 30 days. We refund the price of the product once the parcel has '
            + 'arrived, and the delivery when the product was damaged.',
    },
    {
        Id: id(6, 2),
        Title: 'Delivery',
        Body: 'A parcel leaves the same day when you order before noon. The delivery takes two days, '
            + 'and it is free above 40 francs.',
    },
    {
        Id: id(6, 3),
        Title: 'Storing your coffee',
        Body: 'Keep the beans in a closed jar, away from light. Ground coffee loses its taste in a week, '
            + 'so grind the beans just before you brew.',
    },
    {
        Id: id(6, 4),
        Title: 'Cleaning a moka pot',
        Body: 'Rinse the moka pot with warm water after each coffee, without soap. Change its seal once a year.',
    },
    {
        Id: id(6, 5),
        Title: 'Brewing green tea',
        Body: 'Let the water cool to 80 degrees: boiling water makes the tea bitter. Two minutes are enough.',
    },
];

export const OPENING_NOTE = {
    Title: 'Before the opening',
    Content: 'What is left to do this morning.',
    Checklist: [
        { Text: 'Fill the grinder', Done: true },
        { Text: 'Clean the moka pots', Done: false },
        { Text: 'Write the menu of the day', Done: false },
    ],
};
