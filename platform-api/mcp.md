# The MCP endpoint

Every runtime serves an MCP endpoint at `/mcp`, through which a coding agent such as Claude
Code deploys, starts, inspects and configures the projects of that runtime, with the rights of
an administrator's API token. This page shows how to connect an agent and what its tools do.

This endpoint is the runtime's, for the people who develop and operate it. Each project also
serves an endpoint of its own, at `/<uri>/mcp`, with the tools its processes declare for the
agents that use the project: see [Expose tools to AI
agents](../build/project-api/agent-tools.md).

## Before you begin

- The portal's `Admin` role on the runtime.
- An MCP client that speaks MCP over HTTP and can send a header, such as Claude Code.

## Create a token for the agent

The endpoint takes the API token of an administrator. Create one for the agent, once, on the
portal's **API tokens** page:

- **Acts as**: **Me**. The agent works for you, with your roles and nothing more. A service
  account suits an agent that no person runs.
- **Name**: the agent's, such as `Claude Code`, with an **Expires** date.
- **Scopes**: the **Admin automation (\*)** preset, which adds `*`. The endpoint needs
  `tenant:admin:write`, and each tool is checked against the token's scopes like any call to
  the platform API: a narrower token loses tools.

On your machine, `cn runtime token --pat --name "Claude Code"` creates such a token on the
local runtime: it acts as the local administrator, with the `*` scope.

The session token of a sign-in does not suit an agent: it expires within hours. An API token
lives in the runtime's database, so restarts keep it until it expires, but a runtime started
on an empty database needs a new one. See [Authenticate with API tokens](api-tokens.md).

## Connect Claude Code

```bash
claude mcp add --transport http --scope user codenotch https://<your-runtime>/mcp \
  --header "Authorization: Bearer <api-token>"
```

`<your-runtime>` is the address of the runtime, and `<api-token>` the secret of the token. On
your machine, the address of the local runtime is `http://127.0.0.1:5005`. `--scope user`
keeps the secret in your own Claude Code settings, out of the project folder.

Any MCP client that speaks MCP over HTTP and can send a header connects the same way. The
endpoint keeps nothing between calls: it works the same on your machine and behind a proxy,
and each call acts with the rights of the token that makes it.

## What the tools do

| Tools | What they do |
| --- | --- |
| `host_status` | The health of the runtime and the state of every project: what it serves, and the last or current deployment with its errors |
| `validate_project` | What a deployment would refuse in a package, without deploying it |
| `deploy_project` | Deploys a project and waits for the outcome. With `acceptPermissions`, it accepts every permission the project's manifest declares; without it, a project whose required permissions are not granted yet is refused. See [Where the sources live](#where-the-sources-live) |
| `uninstall_project`, `remove_project` | Two steps: stop serving a project and keep its data; then, once confirmed, erase that data for good |
| `deployment_history` | Every deployment, uninstall and removal, with its outcome |
| `project_manifest`, `project_files`, `project_file`, `project_schema` | What the runtime installed: the manifest, the files of the package, the database schema |
| `list_parameters`, `set_parameter`, `remove_parameter_binding` | The parameters of a project, their values and bindings, and the required ones still missing |
| `invoke_api`, `send_signal` | Run a process: call a route of a project, or send the signal a process waits for |
| `list_instances`, `instance_history` | The runs, and the record of every step of a run: what it did, for certain |
| `list_signals`, `monitoring_summary` | The signals sent and delivered, and the health counters |
| `query_datasource` | A CNQL query over a project's tables, to check what a run wrote |
| `list_user_tasks`, `get_user_task`, `create_user_task`, `complete_user_task`, `cancel_user_task`, `reassign_user_task` | User tasks: the open ones, a task's form, creating, completing, cancelling and reassigning one |
| `list_api_tokens`, `get_api_token`, `create_api_token`, `update_api_token`, `rotate_api_token`, `delete_api_token` | API tokens and their scopes. A new secret is shown once |
| `list_tenant_parameters`, `get_tenant_parameter`, `set_tenant_parameter`, `set_connector`, `list_connector_providers`, `test_connector` | The runtime's parameters, secrets and connectors, and their tests. `set_connector` creates or replaces a connector entry; it takes no credential, only the names of secret parameters that hold them |
| `list_renderings`, `get_rendering` | The documents the processes rendered and the runtime stored |
| `list_users`, `get_user`, `create_user`, `update_user`, `set_user_roles`, `invite_user`, `delete_user` | Users and their roles. A user is never created with a password: `invite_user` returns the invitation link once, and can send it by email or SMS |
| `list_meter_totals`, `list_meter_caps`, `set_meter_cap` | Usage per project, meter, user and month, and the caps of the meters |
| `list_webhooks`, `list_webhook_deliveries`, `retry_webhook_delivery` | Outbound webhooks and their deliveries |
| `list_docs`, `read_doc` | The runtime's documentation, at the runtime's version |

The tools take a project by its name, not its uri. An agent settles into a loop:
`validate_project` before a deployment, `deploy_project` after an edit, `invoke_api` or
`send_signal` to run the process, `instance_history` to read what the run did, and
`query_datasource` to check what it wrote.

## Where the sources live

The endpoint works on what a runtime runs: what is deployed, what runs, what the data holds.
It never touches your sources: the agent edits, compiles and packages them on its own machine,
with `cn`.

- On your machine, the agent deploys and tests with `cn project refresh` and
  `cn project test`, then inspects with the tools.
- `deploy_project` takes a package as a zip, or a git repository, which the runtime then
  compiles: `git` and the `cn` CLI must be installed on the runtime's machine for that. A
  development runtime also takes a compiled project folder on its own machine, such as the one
  `cn project compile -o <folder>` writes.
- `deploy_project` never replaces another project: a name that another project holds is
  refused.

## The portal's assistant

The portal's assistant answers with the same tools, except `delete_user`, `invoke_api`,
`remove_project` and `validate_project`. There, every tool that changes something
waits for the person's approval. See [The assistant](../portal/assistant.md).

## Next steps

- [Work with a coding agent](../build/coding-agents.md): set up an agent to build your
  project.
- [Expose tools to AI agents](../build/project-api/agent-tools.md): the endpoint of each
  project.
