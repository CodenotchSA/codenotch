# Expose tools to AI agents

Every deployed project serves its own MCP endpoint, at `/<uri>/mcp`, through which an AI
agent calls your processes as tools and reads your tables. This page shows how a process
becomes a tool, what a call returns, who sees which tool, and how to connect an agent such as
Claude Code with an API token.

## Before you begin

- [What a process is](../processes/README.md), and [Expose an API](README.md) for who may
  call a process.
- An MCP client: Claude Code, or any client that speaks MCP over HTTP and can send a header.

This endpoint belongs to your project and serves the agents that use it. The runtime has its
own MCP endpoint, for the people who develop and operate it: see [The MCP
endpoint](../../platform-api/mcp.md).

## Declare a tool

A process becomes a tool with the `mcp.tool` trigger:

```ts
// processes/expense-status.process.ts
import { mcp, process } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

interface ExpenseStatusInput {
    /** The id of the expense, as submit_expense returned it */
    id: string;
}

export const expenseStatus = process({
    id: 'ExpenseStatus',
    kind: 'ephemeral',
    auth: { scope: 'internal' },
    trigger: mcp.tool('expense_status', {
        description: 'The status of one expense (Submitted, Approved or Rejected) and the comment of '
            + 'the manager who decided it. Use it when someone asks where an expense stands.',
        effect: 'read',
        idempotent: true,
    }),
    run: async (ctx, input: ExpenseStatusInput): Promise<{ status: string; comment: string | null }> => {
        const expense = await ctx.table(Expense).require(input.id);
        return { status: expense.Status, comment: expense.Comment };
    },
});
```

| Option | What it is |
| --- | --- |
| The name | Unique among the project's tools: a lowercase letter, then lowercase letters, digits or `_`, 64 characters at most. `describe_data` and `query_data` are taken |
| `description` | Required. What the tool does and when to use it, written for a model: it is the one text the model decides from, so say what the arguments mean and what comes back |
| `effect` | `'read'` when the tool changes nothing, `'write'` (the default) when it changes data, `'destructive'` when it deletes or undoes something. Clients use it to run a read without asking, and to ask the person before the others |
| `idempotent` | `true` when calling the tool again with the same arguments changes nothing more |
| `title` | A display name, for clients that show one |

A tool's process must declare its `auth`, which says who may call the tool. A deployment
refuses a tool whose process has none, a tool without a description, a name outside the rule,
or a name that two processes declare.

The input type of the process is the tool's input: the model sees each argument, its type,
whether it is required, and the JSDoc comment above it as its description. The runtime checks
every call against that type before a run exists, and answers a call that does not fit with
an error naming each problem, such as `/id: required`, so the model can correct it. A process
without an input type advertises an object with no declared arguments.

A process can be a tool and a route at once:
`trigger: [api.post('/expenses'), mcp.tool('submit_expense', { description: '…' })]`. Give
each tool its own process when you can: its description then stays true.

## What a call returns

A call starts the process with the arguments as its input, as the caller, and returns what
the process returned, or what it sent with `ctx.respond` (see [Requests, responses and
errors](requests-and-responses.md#choose-the-format-of-the-answer)):

- **JSON or text** comes back as the text of the result.
- **Bytes** come back as an image when their content type is `image/…`, as audio when it is
  `audio/…`, and as a file otherwise, each with its content type.
- **A rendering or an object of a bucket** is read by the runtime and comes back as bytes, up
  to 1 MB. A larger one returns an error saying so.
- **Errors** come back as an error result with the body a route would send: a `ProcessError`
  with its `code` and `details`, a failure with the `instanceId` to report. An answer whose
  status is not `2xx` is an error result too.
- **An overloaded runtime** refuses the call before anything starts, with an error result such
  as `The host is overloaded: nothing was started, try again in 3 s`.
- **A long run**: a call waits up to two minutes. After that it returns
  `{ "running": true, "instanceId": "…" }` with a message telling the agent not to call the
  tool again; a durable run goes on. An ephemeral process suits a read tool: it answers at
  once.
- **A stream** cannot be carried by a tool: the call returns an error saying so.
- `ctx.request` is `null` in a run that a tool call started.

Each call is a run like any other: the portal's **Monitoring** page lists it with the origin
`MCP` and the tool's name, so you see what an agent did, and as whom.

## Who sees which tool

The endpoint answers anyone, and lists to each caller the tools it may call: the same rule as
starting the process from a route.

- The `auth` of the process judges the caller. An anonymous client sees the tools of `public`
  processes only.
- An API token must also hold a scope that covers the process, such as
  `process:ExpenseStatus@expenses:start` or `project:expenses:*`. A token limited to one
  process sees one tool.

Each call is checked again, and a refused call returns an error.

## Let the agent read your tables

When the caller may read at least one table of the project, two more tools appear:

| Tool | What it does |
| --- | --- |
| `describe_data` | Without an argument: the tables the caller may read, with their descriptions, and the CNQL reference. With a table name (`datastore`): its columns, their types and descriptions, its relations and an example query |
| `query_data` | Runs a CNQL query as the caller and returns `{ rows, count, truncated }`. `limit` caps the rows: 100 by default, 1 000 at most |

They read under the same access policies as your apps (see [Control who can read your
data](../data/access-policies.md)), and they never write: an agent changes data only through
the tools you declare. An API token needs a read scope on the project's tables, such as
`table:*@expenses:read`, for them to appear. The descriptions come from your table
declarations. See [CNQL](../../reference/cnql.md) for the language.

## Tell the agent about your project

The instructions are the text a client receives when it connects: what the project is, its
units, what its status values mean. Write them in the `mcp` key of `manifest.json`:

```json
{
    "name": "expenses",
    "uri": "expenses",
    "mcp": {
        "instructions": "Expense claims of the staff of Acme SA. Amounts are decimal texts in CHF, such as \"42.50\". An expense is Submitted, then Approved or Rejected by a manager."
    }
}
```

The other keys of the manifest are left out here. Keep the instructions short: every session
reads them, and the runtime refuses more than 8 000 characters. The endpoint adds a sentence
of its own that names the project and, when the caller may read tables, lists them and advises
calling `describe_data` first.

## Connect an agent

1. On the portal's **API tokens** page, create a token for the agent. The **Agent on the
   project** preset gives it `project:<name>:*`: every process and table of the project, and
   nothing of the platform API. The token acts as you, so the agent can do what you can, and
   no more. See [API tokens](../../portal/api-tokens.md).
2. Register the endpoint in your client. For Claude Code:

   ```bash
   claude mcp add --transport http --scope user expenses https://<your-runtime>/expenses/mcp \
     --header "Authorization: Bearer <api-token>"
   ```

   `<your-runtime>` is the address of the runtime, and `<api-token>` the secret of the token.
   `--scope user` keeps the secret in your own Claude Code settings, out of the project folder.

The **Agent tools** tab of the project's page in the portal lists the tools the deployed
processes declare, with their effect and description, and shows this command with the right
address. A client that sends no token sees the public tools only.

## Next steps

- [Authenticate with API tokens](../../platform-api/api-tokens.md): scopes, expiry and
  rotation.
- [The MCP endpoint](../../platform-api/mcp.md): the runtime's own endpoint, to deploy and
  inspect projects from a coding agent.
