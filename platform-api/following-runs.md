# Follow a process run

A client that starts a run through the platform API receives the run's id and an instance
token, and follows the run with them: it reads the state of the run, or keeps a stream open
that announces each event the process sends and the end of the run. This page shows the start,
the read, the states and errors of a run, and the stream.

## Before you begin

- An API token, or a session, that may start the process. See [Authenticate with API
  tokens](api-tokens.md).
- [What a process is](../build/processes/README.md).

## Start a run

`POST /<uri>/processes/<process-id>/instances` starts a deployed process, with its input in
`input`. It starts only a process whose `trigger` lists `call()`, as a process without a
`trigger` does: see [Start a process by its
id](../build/processes/triggers.md#start-a-process-by-its-id).

```bash
curl -X POST https://<your-runtime>/expenses/processes/ApproveExpenses/instances \
  -H "Authorization: Bearer <api-token>" \
  -H "Content-Type: application/json" \
  -d '{"input":{"ids":["9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c","4b7e1c2d-3f5a-4e6b-9c8d-7a6b5c4d3e2f"]}}'
```

```text
{"instanceId":"5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a","instanceToken":"eyJhbGciOiJSUzI1NiIs…"}
```

`<your-runtime>` is the address of the runtime. The runtime answers `202` as soon as the run
starts, with its id and its instance token, which the `codenotch-instance-token` response
header carries too. The `auth` of the process and the scopes of the token apply as on a
route: `401` without valid credentials, `403` for a caller the process refuses. A process
without `auth` is started by no person: the endpoint refuses every caller. The runtime answers
`404` when the project has no deployed process with this id, or when its `trigger` does not
list `call()`:

```text
Process '<process-id>' of project '<project>' is not started by its id: its trigger lists no call()
```

`<project>` is the name the project is installed under. The runtime answers `409` when the
process limits concurrent runs and skips this one, `400` when the input does not fit the
input type, and `503` with `Retry-After` when the runtime is overloaded and starts nothing:
see [When the runtime is overloaded](../operate/security.md#when-the-runtime-is-overloaded).

An ephemeral process runs at once: the answer is `200` with the final state, in the shape of
the read below, and no instance token.

### Start a run with files

When the input of the process declares files, a `StoredFile` property, send the start as
`multipart/form-data`: the input in a part named `input`, as a JSON object, and each file in a
part named after its input key.

```bash
curl -X POST https://<your-runtime>/expenses/processes/AttachReceipt/instances \
  -H "Authorization: Bearer <api-token>" \
  -F 'input={"id":"42"};type=application/json' \
  -F receipt=@receipt.jpg
```

A file key filled with JSON instead of a file is refused with `400`, and files over the limit
of the runtime with `413`. See [Receive files](../build/project-api/uploads.md).

## Read the state of a run

```bash
curl https://<your-runtime>/instances/<instance-id> \
  -H "codenotch-instance-token: <instance-token>"
```

```json
{ "id": "5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a", "state": "SUCCESS", "output": { "approved": 2 }, "errors": [] }
```

Three callers may read a run, stop it or follow it:

- whoever holds its instance token, valid for 24 hours, sent in the `codenotch-instance-token`
  header. The instance token opens that run and nothing else;
- the user or the API token that started it, with their own credentials;
- an administrator.

Any other caller gets `403` with `Invalid or missing instance token`.

| `state` | The run… |
| --- | --- |
| `EXECUTING` | Is running |
| `WAITING` | Waits: for a timer, a signal, a person's task or another process |
| `SUCCESS` | Ended. `output` is what the process returned; a value that is not an object comes as `{ "result": <value> }` |
| `ERROR` | Ended with an error, described in `errors` |
| `STOPPED` | Was stopped before its end. The read gives `errors: []`; the `over` event of the [stream](#follow-a-run-live) carries the error, with the code `CancelledError` |
| `HALTED` | Stopped running because its code no longer matches what it recorded. See [Deploy new code to running processes](../build/processes/versioning.md) |
| `IDLE` | Is not known to the runtime |

When a run fails, `errors` holds one item:

```json
{ "status": 409, "code": "expense.alreadyDecided", "message": "This expense was already decided.", "details": null }
```

- `status` is what a route would have answered: the status of a `ProcessError`, `400` when it
  has none, `404` for a `NotFoundError`, a `5xx` for any other failure. See [Requests,
  responses and errors](../build/project-api/requests-and-responses.md).
- `code` is the code of a `ProcessError`, or the class of the error when it has none, such as
  `TypeError`.
- `message` is the error's message. Unlike a route, the read gives it for every failure: the
  caller is entitled to the run.
- `details` is what the `ProcessError` carries as details, and `null` when it carries none. The
  `errors` of the [stream](#follow-a-run-live) leave `details` out when there are none.

## Call a process from a script

The examples of this page start `ApproveExpenses`, a process that approves several expenses at
once, in a project at the uri `expenses`. Its code is under [Follow a run live](#follow-a-run-live).
It is not the `ApproveExpense` process of the [tutorial](../tutorials/add-an-approval.md).

A script reaches a process in one of two ways:

- **Through a route**, when the process declares one with `api.post` or another method: one
  request, and the answer comes back within 120 seconds. See [Expose an
  API](../build/project-api/README.md).
- **Through the start endpoint**, for a process whose `trigger` lists `call()` and that the
  caller may start: the script starts a run, then reads it until it ends.

Give the script an [API token](api-tokens.md) whose scope covers the start, such as
`process:ApproveExpenses@expenses:start`, and whose identity the process accepts:
`ApproveExpenses` requires the `Manager` role, so the token's user, or its service account, must
hold `Manager` on the project. Never script the sign-in page: it is made for browsers. This
script starts a run, then reads it every second until it ends:

```ts
// scripts/approve-expenses.ts
const runtimeUrl = 'https://codenotch.example.com';
const apiToken = process.env.CODENOTCH_API_TOKEN;

async function main(): Promise<void> {
    const start = await fetch(`${runtimeUrl}/expenses/processes/ApproveExpenses/instances`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: { ids: ['9f3c2b1a-7d4e-4f5a-8b6c-1e2d3f4a5b6c'] } }),
    });
    if (!start.ok) {
        throw new Error(`The start answered ${start.status}: ${await start.text()}`);
    }
    const { instanceId, instanceToken } = await start.json();

    for (;;) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const read = await fetch(`${runtimeUrl}/instances/${instanceId}`, {
            headers: { 'codenotch-instance-token': instanceToken },
        });
        const run = await read.json();
        if (run.state !== 'EXECUTING' && run.state !== 'WAITING') {
            console.log(run.state, JSON.stringify(run.output ?? run.errors));
            return;
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
```

Run it with Node.js, with the secret of the API token in `CODENOTCH_API_TOKEN`:

```bash
CODENOTCH_API_TOKEN=<api-token> node scripts/approve-expenses.ts
```

Node.js runs a `.ts` file as it is from version 22.18. An earlier 22.x version needs a flag:
`node --experimental-strip-types scripts/approve-expenses.ts`.

The same script starts any process the token may start. For the tutorial's `SubmitExpense` on
the local runtime, set `runtimeUrl` to `http://127.0.0.1:5005`, call
`/expenses/processes/SubmitExpense/instances`, and send the input
`{ description: 'Train to Geneva', amount: '42.50' }`.

- The start of an ephemeral process answers `200` with the final state at once: there is
  nothing to read after it.
- A run that waits for a person or a timer stays `WAITING` for as long as it waits, days
  perhaps: give the loop a limit, or [follow the run live](#follow-a-run-live).
- On a development runtime, the instance token stops working when the runtime restarts. The
  API token goes on working.

On your machine, `cn runtime token --pat --scope 'process:*@expenses:start'` creates an API
token that acts as the local administrator, `admin@example.com`, who holds only the project's
`Admin` role. Give them `Manager` first, from the project's folder, or the start
answers `403`:

```bash
cn project users add admin@example.com --roles Manager
```

The token reads its user's roles at each request, so it may start `ApproveExpenses` from then
on. See [`cn runtime`](../cli/runtime.md) and [`cn project`](../cli/project.md).

## Follow a run live

`GET /instances/<instance-id>/events` keeps the response open and sends Server-Sent Events,
with the same rights as the read. A run tells its client how it progresses with events: declare
them with `events<…>()`, and send them with `ctx.sendEvent`:

```ts
// processes/approve-expenses.process.ts
import { call, events, process } from '@codenotch/process';
import { Expense } from '../tables/expense.table';

export const approveExpenses = process({
    id: 'ApproveExpenses',
    description: 'Approves several expenses at once',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: call(),
    events: events<{ progress: { done: number; total: number } }>(),
    run: async (ctx, input: { ids: string[] }): Promise<{ approved: number }> => {
        let done = 0;
        for (const id of input.ids) {
            await ctx.table(Expense).write(id, { Status: 'Approved' });
            done++;
            await ctx.sendEvent('progress', { done, total: input.ids.length });
        }
        return { approved: done };
    },
});
```

Then follow the run:

```bash
curl -N https://<your-runtime>/instances/<instance-id>/events \
  -H "codenotch-instance-token: <instance-token>"
```

```text
event: ready
data: {"state":"EXECUTING","id":"5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a"}

event: signal
id: 0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f
data: {"ref":"processes.5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a.event.progress","at":"2026-10-28T10:00:01.000Z","payload":{"done":1,"total":2}}

event: signal
id: 1d2e3f4a-5b6c-4d7e-9f8a-0b1c2d3e4f5a
data: {"ref":"processes.5d2a6e8f-1b3c-4d5e-8f9a-0b1c2d3e4f5a.over","at":"2026-10-28T10:00:02.000Z","payload":{"state":"SUCCESS","output":{"approved":2}}}
```

- `ready` comes first, with the state of the run as the read gives it. A run that ended before
  the stream opened shows as ended at once.
- A `signal` event with the ref `processes.<instance-id>.event.<name>` comes for each
  `ctx.sendEvent`, with its payload.
- A `signal` event with the ref `processes.<instance-id>.over` comes when the run ends, with
  `{ "state", "output" }` or `{ "state", "errors" }`.

The stream follows the rules of every stream of the runtime, such as a `: keep-alive` line
every 20 seconds and a reconnection every hour. See [Rules of a
stream](../build/project-api/streaming.md#rules-of-a-stream). On each reconnection, `ready`
gives the current state again.

## Read the stream in code

`EventSource` cannot send the instance token, so read the stream with `fetch`:

```ts
// follow-run.ts
export async function followRun(runtimeUrl: string, instanceId: string, instanceToken: string,
    onEvent: (event: string, data: unknown) => void): Promise<void> {
    const response = await fetch(`${runtimeUrl}/instances/${instanceId}/events`, {
        headers: { 'codenotch-instance-token': instanceToken },
    });
    if (!response.ok || !response.body) {
        throw new Error(`The stream answered ${response.status}`);
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
        const { value, done } = await reader.read();
        if (done) {
            return;
        }
        buffer += value;
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
            const lines = frame.split('\n');
            const event = lines.find((line) => line.startsWith('event: '))?.slice(7);
            const data = lines.filter((line) => line.startsWith('data: ')).map((line) => line.slice(6)).join('\n');
            if (event) {
                onEvent(event, JSON.parse(data));
            }
        }
    }
}
```

When the function returns, the stream has ended: call it again to reconnect, after a short
delay. To read a stream of your project's API with an API token, change the address and send
`Authorization: Bearer <api-token>` instead of the instance token.

## Stop or resume a run

With the same rights as the read:

- `DELETE /instances/<instance-id>` stops the run. Its compensations run, and the processes it
  called settle. The runtime answers `202`.
- `PUT /instances/<instance-id>/resume` replays the record of a stuck run and carries out what
  is due. It does no harm to a healthy or finished run. The runtime answers `202`.

From the terminal, `cn project run <process-id> '<input>'` starts a run and waits for its end,
and `cn project instance <instance-id> --follow` prints its events. See [`cn
project`](../cli/project.md).

## Next steps

- [Handle errors and compensate](../build/processes/errors.md): what runs when a run stops.
- [Monitor process runs](../portal/monitoring.md): every step of a run, in the portal.
