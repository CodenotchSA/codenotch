# Control who can read your data

Your processes always read and write your project's tables and document stores. Everyone else,
from the visitors of your apps to API tokens, AI agents, other projects and people in the
portal, gets only what the access policy of each table or store grants. This page shows how to
write a policy, and how to limit users to the rows granted to them.

## Before you begin

- A table to protect: see [Declare a table](tables.md). The examples use its `Invoice` table.
- The kinds of users and their scopes: see [How Codenotch works](../../introduction/how-it-works.md#users-and-access).

## Who the policy applies to

| Caller | What decides its access |
| --- | --- |
| Your project's processes | Nothing: they read and write everything, and the policy does not apply |
| An app | The policy, for the visitor who uses it: anonymous, external, or internal with their roles |
| An API token, an AI agent | The policy, for the token's user, or for the roles given to its service account. The token also needs a scope over the table, such as `table:Invoice@billing:read` for the `Invoice` table of the project `billing` |
| Another project's processes | The `system` audience of the policy, by project name |
| A person in the portal | The policy, with the roles the person holds on your project. The roles a person holds on the portal itself grant nothing on your data |

A table or a store without a policy is read and written by your processes only. This holds on
a development runtime too: no role reads past the policies. The one exception is the
developer's own reading on a development runtime: an Admin sees every record in the portal's
Data explorer, and so do `cn project data`, `cn project query` and a coding agent reading
through the runtime's MCP endpoint with the Admin's token. Your apps, as anyone uses them
there, get what the policies grant, and so does the portal's assistant. See
[Data](../../portal/data.md).

## Write a policy

Add `accessPolicy` to the declaration:

```ts
// tables/invoice.table.ts
import { defineEntity, type InferEntity, p } from '@codenotch/orm';
import { Customer } from './customer.table';

export const Invoice = defineEntity({
    name: 'Invoice',
    properties: {
        Id: p.uuid().primary(),
        Version: p.version(),
        Number: p.string().maxLength(20).unique(),
        Amount: p.decimal(10, 2),
        Status: p.enum(['Draft', 'Sent', 'Paid']),
        DueDate: p.date(),
        PaidAt: p.datetime().nullable(),
        Customer: () => p.belongsTo(Customer, { key: 'CustomerId' }),
    },
    accessPolicy: {
        public: { read: 'none', create: 'none', update: 'none', delete: 'none' },
        external: { read: 'rls', create: 'none', update: 'none', delete: 'none', maxCount: 100 },
        internal: {
            Accountant: { read: 'all', create: 'all', update: 'all', delete: 'none' },
            _other: { read: 'all', create: 'none', update: 'none', delete: 'none' },
        },
        system: {
            crm: { read: 'all', create: 'none', update: 'none', delete: 'none' },
        },
    },
});

export type IInvoice = InferEntity<typeof Invoice>;
```

Here, anonymous visitors get nothing, signed-in customers read the invoices granted to them, 100
at most per read, accountants read and change every invoice, the rest of the staff reads them,
and the processes of the project `crm` read them.

The four audiences:

| Audience | Who | Written as |
| --- | --- | --- |
| `public` | Anonymous callers | One set of rights |
| `external` | Signed-in users outside your organisation | One set of rights |
| `internal` | Your organisation's users | One set of rights per role, by the name of a role of your manifest. `_other` stands for every role you do not list |
| `system` | The processes of other projects | One set of rights per project, by the name it is installed under. `_other` stands for every other project. `{}` grants none |

Each set of rights names the four actions, and may add `maxCount`:

| Key | Values | What it allows |
| --- | --- | --- |
| `read` | `'all'`, `'rls'`, `'none'` | Reading rows |
| `create` | `'all'`, `'none'` | Creating rows |
| `update` | `'all'`, `'rls'`, `'none'` | Changing rows |
| `delete` | `'all'`, `'rls'`, `'none'` | Deleting rows |
| `maxCount` | A positive integer | The most rows one read returns to this audience |

`'all'` means every row, `'none'` no row, and `'rls'` only the rows granted to the caller (see
below). Apps never write: `create`, `update` and `delete` matter for people editing data in the
portal, and for other projects' processes.

The export of a table or a store holds what `read` grants the caller. An import needs `create`,
`update` and `read`. See [Export and import data](export-and-import.md).

Rules of a policy:

- Name all four audiences, and the four actions of each set of rights. What is not written is
  refused: a missing key fails when the module loads, so nothing is open by mistake.
- Write the policy in place, as a `const` of the same file, or in another file of the project
  that you import with a relative path, to share one policy between tables. The CLI reads it
  from your sources. A policy it cannot read, such as one built by a function, fails the
  compile: deployed without its policy, the table would refuse everyone.
- `everyone` gives the same rights to the four audiences at once. An audience you also write
  takes its own rights instead:
  `{ everyone: { read: 'all', … }, public: { read: 'none', … } }`.
- `'rls'` never applies to `public` or `system`, which have no user, nor to `create`.
- Role names match without regard to case: `Accountant` and `accountant` are the same role,
  and a policy may not list both. Write them as your manifest declares them.
- A name that is not a role of your manifest is not refused: it matches nobody, and those users
  get the rights of `_other`. Check the spelling of each role.
- A user who holds several of the listed roles gets, for each action, the most generous right
  among them, and the highest `maxCount`. `_other` applies only to users who hold none of them.

## Limit users to their own rows

With `'rls'`, a caller reads, changes or deletes only the rows granted to them. A process grants
a row when it writes it:

```ts
const id = ctx.uuid();
await ctx.table(Invoice).write(id, {
    Number: 'A-1003',
    Amount: '250.00',
    Status: 'Sent',
    DueDate: '2026-12-31',
    PaidAt: null,
    CustomerId: input.customerId,
}, { grants: [{ user: input.customerUserId, access: 'r' }] });
```

- `user` is the id of a user, such as `ctx.user.id`.
- `access` is `'r'` (read), `'ru'` (read and update) or `'rud'` (read, update and delete).
- `ctx.data` writes the same grants with `grant(id, { user, read, update, delete })` and takes
  them back with `revoke(id, user)`, or in the `grants` and `revokes` options of a write, so the
  row and its rights land in one transaction. See [Write in transactions and in
  bulk](transactions-and-bulk-writes.md).
- A grant on a table whose policy uses `'rls'` nowhere is refused. A table declared with
  `rls: false` keeps no grants at all, and its policy cannot use `'rls'`.
- An API token that acts as a service account is a user too: a row granted to the token's id is
  granted to it.
- Deleting a row deletes all its grants, in the same transaction, the rows a cascade deletes
  included. A row created later under the same id is granted to no one.

## Open a table to another project

Name the other project in the `system` audience, as `crm` above. Its processes then read the
table by your project's name, here `billing`:

```ts
const invoices = ctx.table('Invoice', { project: 'billing' });
const invoice = await invoices.read(input.invoiceId);
```

To let it write, grant `'all'`: `write` and `patch` need `read`, `create` and `update`, and
`delete` needs `read`, `update` and `delete`. A write made with `{ undoOnFailure: true }` is
undone with the opposite right when its run fails: grant all four for such a write to be undone.
Without the right, the row stays as the write left it.

## Document stores

A store's `accessPolicy` is written the same way, without `maxCount`. A store without a policy
makes the deployment print a warning. See [Document stores](document-stores.md#who-can-read-a-store).

## Next steps

- [Query your data](queries.md): what an app reads with these rights.
- [Users, roles and invitations](../../portal/users.md): give roles to the people of your
  organisation.
- [API tokens](../../platform-api/api-tokens.md): the scopes of a token.
