# Work with a coding agent

A coding agent, such as Claude Code, Cursor or GitHub Copilot in agent mode, can write a
Codenotch project, test it, deploy it to your local runtime and check what its runs did. It
works with three things: the `cn` command in a terminal, the MCP endpoint of the runtime, and
this documentation, which every runtime serves. This page shows how to set up each one.

## Before you begin

- [Install the tools](../get-started/install.md): the `cn` command and the local runtime,
  with your developer license installed.
- A project: see the [Quickstart](../get-started/quickstart.md).
- A coding agent that runs commands in a terminal. To use the MCP endpoint, the agent must
  connect to MCP servers over HTTP and send a header.

## Let the agent run `cn`

The CLI is made to be driven by a program as well as by a person:

- Results go to the standard output, progress and messages to the standard error.
- Most commands take `--json` for a result a program can read.
- A command that fails exits with code 1: a failed check, a failed test, a refused deployment,
  a run that ended in error.
- Outside a terminal, every question gets its default answer. Confirmations of a deletion
  default to no: pass `--yes` to confirm.

The commands an agent uses most, from the project folder:

| To | Run |
| --- | --- |
| Check the files of the project | `cn validate --json` |
| Compile the project, and update the files of `generated/` | `cn project compile --json` |
| See what the sources declare: processes, tables, apps | `cn project inspect --json` |
| Run the tests, then read why one failed | `cn project test --json`, then `tests/test-report.json` |
| Deploy the changes to the local runtime | `cn project refresh --json` |
| Start a process that lists `call()`, or no trigger, and read its result | `cn project run <process> '<input>' --json` |
| Find the runs that failed, and every step of one | `cn project instances --errors --json`, `cn project instance <id> --history --json` |
| Read the rows of a table | `cn project data <table> --json` |
| Complete a user task a run waits for | `cn project task complete <id> '<answer>'` |

The test report holds, for each failed test, the expected and actual values and the journal of
every run the test caused: an agent can find the cause of a failure from the report alone.
Every command is described in [The `cn` command](../cli/README.md) and its pages.

## Connect the agent to the runtime

Every runtime serves an MCP endpoint at `/mcp`. Through it, an agent works on what runs on the
runtime: it lists the projects and their deployments, reads the journal of each run, queries
the tables, sends signals, calls the project's API, sets parameters and works on user tasks.
Every tool is listed in [The MCP endpoint](../platform-api/mcp.md).

The endpoint needs an API token that acts as an administrator. On your local runtime, create
one with the CLI:

```bash
cn runtime token --pat --name "Claude Code" --expires 2027-01-31
```

The command prints the token, `CN_…`, once. It acts as the administrator of the local runtime,
with every scope. It stays valid when the runtime restarts, until it expires or you erase the
runtime's data with `cn runtime clear`.

Then register the endpoint with the agent. For Claude Code:

```bash
claude mcp add --transport http --scope user codenotch http://127.0.0.1:5005/mcp \
  --header "Authorization: Bearer <api-token>"
```

`<api-token>` is the token the previous command printed. `--scope user` keeps it in your own
Claude Code settings, out of the project folder. Another agent takes the same two things: the
address of the endpoint, and the `Authorization` header.

The endpoint does not run tests, and its tool that deploys a project from a folder takes a
compiled project. For the TypeScript sources of your project, the agent runs `cn project test`
and `cn project refresh` in the terminal, then uses the endpoint to look at the result.

To connect an agent to a runtime of your organisation, create the token on the portal's
**API tokens** page instead. See [The MCP endpoint](../platform-api/mcp.md).

## Give the agent the documentation

Every runtime serves this documentation, at its own version. `/docs` lists the pages, and
`/docs/<page>.md` returns one as Markdown, such as `/docs/build/testing.md`. Both need the
token of an administrator. The MCP endpoint serves the same pages with its `list_docs` and
`read_doc` tools.

Most agents read an instructions file at the root of the project. Tell the agent there where
the documentation is and how to check its work, for example:

```markdown
This is a Codenotch project. Read the Codenotch documentation with the list_docs and
read_doc tools of the codenotch MCP server before you change it.

- After each change, run `cn validate --json` and `cn project test`, then
  `cn project refresh` to deploy it.
- Never edit the files of `generated/`: the CLI writes them.
- In a process, everything that touches the outside world goes through `ctx`.
```

## A project's own tools for agents

The endpoint of this page is the runtime's: it is for the people who build and run projects.
A project can also serve its own MCP endpoint, at `/<uri>/mcp`, with tools its processes
declare for the agents of its users. See [Expose tools to AI
agents](project-api/agent-tools.md).

## Next steps

- [The MCP endpoint](../platform-api/mcp.md): every tool and the rights each one needs.
- [Test your processes](testing.md): what the agent's tests can check.
- [The `cn` command](../cli/README.md): every command the agent can run.
