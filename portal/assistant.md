# The assistant

The portal has an assistant: a chat that answers questions about your runtime, explains how
things work from this documentation, and acts on the runtime when you ask, with your approval
for every change. It answers through an LLM connector you choose, so the provider, the model and
the cost are yours. This guide shows how to set it up, how to work with it, and what to watch.

## Before you begin

- The **Admin** role on the portal: the chat is for administrators.
- An LLM connector: Anthropic, OpenAI, Google Gemini, or any OpenAI-compatible endpoint, such as
  a model you host. See [Register a connector](connectors.md#register-a-connector).

## Set up the assistant

Until a connector is chosen, the top bar shows **Set up the assistant** instead of
**Assistant**.

1. Open **Configuration → Assistant**.
2. Choose the **Connector**: each LLM connector shows with its provider and its default model.
3. Click **Save**.

The assistant answers with the connector's default model, within its limit of output tokens. To
change the model, change the connector's default model, or choose another connector. **Off**
turns the assistant off: the top bar shows **Set up the assistant** again, and tasks lose
**Draft with AI**.

With a connector chosen, the people who work on tasks also get **Draft with AI**: see [Draft
with the assistant](tasks.md#draft-with-the-assistant).

## Ask and act

Click **Assistant** in the top bar. The page shows the model in use, and some things to try.
Type a question or a job, then press **Enter** (**Shift+Enter** starts a new line):

- "Which user tasks are open, and who holds them?"
- "Why did the most recent failed process instance fail?"
- "How do I configure an email connector?"
- "Create an API token for an integration, with read access to one project."

The assistant works with tools: the same operations as the portal and the platform API, run
as you. It cannot do what you may not do yourself. Each tool call shows as a card: open it to
see what was asked and what came back. **Stop** ends the current turn.

Reading is immediate. Anything that changes the runtime pauses the conversation: a card says
"The assistant wants to run", with the exact tool and its input. Click **Allow**, or **Deny**,
with an optional reason the assistant reads. Nothing changes before you allow it.

What it reads: the runtime's state, projects and their files, parameters and bindings, runs and
their journals, signals and webhook deliveries, user tasks, API tokens (never their secrets),
tenant parameters and connectors, renderings, users, usage meters and their caps, this
documentation, and the projects' data through queries.

What it does, with your approval: create, complete, reassign or cancel user tasks; create,
change, rotate and delete API tokens; create, change and invite users and set their roles, the
portal's **Admin**, **Manager** and **Dev** included; set tenant parameters, connectors, project
bindings and meter caps; send signals; retry webhook deliveries; install and remove projects.
It also tests a connector. Deleting users, erasing a project's data and arbitrary API calls stay
out of its reach.

A connector the assistant sets holds no credential of its own: for a password or a key, it
names a secret tenant parameter. Type the secret yourself on **Configuration → Parameters**,
never in the chat, which goes to the LLM provider. See [Tenant parameters and
secrets](connectors.md#tenant-parameters-and-secrets).

A secret a tool returns, such as the secret of a new token, shows once in its card, marked
"Shown to you only, never to the model, and not kept: copy them now."

## Your conversations

Conversations stay in your browser, on this device, one list per user: the server keeps none.
**Conversations** lists them, to go back to one or delete it; **New conversation** starts
another. The whole conversation goes to the model at each turn, so a long one costs more: start
a new one when the topic changes. The page shows the tokens the conversation used.

You can leave the page while the assistant works. The **Assistant** button pulses meanwhile, and
shows a count when an answer or an approval request arrived while you were elsewhere. If you
allowed notifications, one brings you back. Reloading the portal ends the turn in progress.

## Read before you allow

> [!WARNING]
> Everything the assistant reads can carry instructions planted by someone else: a task a
> customer filled in, a record, a document, a webhook payload. Such text can lead the model to
> propose a change nobody asked for. Read each approval card before you allow it, and check what
> the assistant reports before you act on it.

## What leaves your runtime

Everything the assistant reads goes to the connector's provider: in the chat, every tool result,
journals, documents and the rows of a query included; for a task draft, the task and its
context. Choose the connector with that in mind, and prefer a model you host when the runtime
holds data that must not leave your infrastructure. Small models call the wrong tool, or none:
choose a capable one.

## Next steps

- [Use an LLM](../build/integrations/llm.md): the LLM connectors, for projects too.
- [The MCP endpoint](../platform-api/mcp.md): the same tools, for a coding agent.
- [Work on tasks](tasks.md): drafts of task answers.
