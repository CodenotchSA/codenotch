# Build

This section shows how to build a Codenotch project: the processes that hold its logic, the
tables that hold its data, the apps people use, the API other systems call, and the services
it connects to. Each group of pages below covers one part of a project; read the one that
matches what you are building.

## What a project is made of

A project is a folder of TypeScript sources with a `manifest.json` at its root. You declare
each building block in code, in a file named after what it is, and the CLI finds it when it
compiles the project:

| Building block | What it is | Declared with | Files |
| --- | --- | --- | --- |
| Process | The server-side logic: durable, started by a trigger | `process()` | `processes/*.process.ts` |
| Activity | Node.js code a process calls, with npm packages | `activity()` | `activities/*.activity.ts` |
| Table | Rows and columns with a schema | `defineEntity()` | `tables/*.table.ts` |
| Document store | JSON documents of a declared shape | `defineDocument()` | `documents/*.document.ts` |
| App | A React app the runtime serves | a component and its app manifest | `apps/<app>.tsx`, `apps/<app>.manifest.json` |
| Template | An email or a PDF built from data | `template.email()`, `template.pdf()` | `templates/*.email.tsx`, `templates/*.pdf.tsx` |
| Test | A Vitest test of your processes, run against a runtime in test mode | `test()` from `@codenotch/sdk/testing` | `tests/*.test.ts` |

The manifest declares what the code cannot say by itself: the project's names, its roles, its
languages, its parameters and the permissions it asks for. [Tour of a
project](../get-started/project-tour.md) walks through every file.

## How the pieces work together

A person opens an app, and the app starts a process. The process reads and writes tables,
calls external services through connectors, asks a colleague to decide through a user task,
and waits as long as it needs. Other processes start on a timer, on a signal, or when data
changes. The same processes answer HTTP requests from other systems and tool calls from AI
agents. [How Codenotch works](../introduction/how-it-works.md) explains each concept.

## The groups of this section

**[Processes](processes/README.md).** The logic of your project: how a process starts, how it
survives restarts and waits for days, how it calls HTTP APIs, Node.js code and other
processes, and how it handles errors and new versions of its code.

**[Data](data/README.md).** Tables and document stores: declare them, read and write records,
query them in TypeScript or CNQL, control who may read them, change them safely, and react
when they change.

**[Apps](apps/README.md).** The React apps of your project: build one with
`@codenotch/react`, control who opens it, let people exchange live messages in a room,
translate it, make it installable on a phone, and send push notifications.

**[Your project's API](project-api/README.md).** Make processes HTTP endpoints with routes,
shape their requests and responses, receive files, open them to other sites, stream live
updates, and expose processes as tools to AI agents.

**Parameters and connectors.** Declare the [parameters](integrations/parameters.md) each
deployment provides, and the [connectors](integrations/README.md) that reach email, SMS,
chat, payment, storage, LLM and decision services, HTTP APIs and Git repositories, without
credentials in your code.

**[Payments and monetization](monetization/README.md).** Take payments, keep subscriptions,
grant and spend credits, and count usage with meters.

**More building blocks.** [Render emails and PDFs](renderings.md) from templates, and [ask a
person](user-tasks.md) to fill in a form.

**Test and ship.** [Test your processes](testing.md) with a clock you control,
[deploy](deploy.md) your project, [automate](ci.md) builds and deployments, and [work with a
coding agent](coding-agents.md).

## Next steps

- [What a process is](processes/README.md): start with the logic of your project.
- [Tables and document stores](data/README.md): decide where your data lives.
- [Tutorial](../tutorials/README.md): build a complete app, one building block at a time.
