# Monitor process runs

The **Monitoring** page of the portal shows every run of every process: how it ended, how long
it took, and each step it took, from its journal. It also shows the signals the runtime
received and where it delivered them. This guide explains what you see there, and how to find
why a run failed.

## Before you begin

- The **Admin** role on the portal. See [Users, roles and invitations](users.md).
- Knowing what a run and its journal are helps: see [Durable execution and the replay
  rule](../build/processes/durable-execution.md).

## The Monitoring page

**Monitoring** refreshes itself every ten seconds. At the top, a strip says "✓ No errors in the
last 24 hours." or how many problems there were. Three cards count the last 24 hours:

| Card | Counters |
| --- | --- |
| **Processes (last 24h)** | **Errors**, **Completed**, **In progress**, the waiting runs included |
| **Signals (last 24h)** | **Received**, **Failed deliveries**, **Pending deliveries** |
| **Timers** | **Failing start triggers**, **Timers due** |

Two tabs follow: **Process runs** and **Signals**.

## Process runs

The **Process runs** tab lists the runs, newest first, 50 per page. Filter them by project and
by status; **⚠ Errors only** keeps the runs that failed. When you pick a project, **Running
on:** shows how many of its runs are in progress on each version of its code: click a version
to see only those runs.

| Column | What it shows |
| --- | --- |
| **Process** | The process, and its project under it |
| **Status** | The state of the run, see below |
| **Version** | The version of the project's code the run follows |
| **Started**, **Duration** | When the run started, and how long it took once ended |
| **Started by** | What started it: **API**, **Manual**, **Signal**, **Timer**, **Event**, **Message**, **Process** or **Agent tool** |
| **Error / reason** | The error of a failed run, or why a run is halted. Click it for the full text |
| **Instance** | The id of the run |

**History** opens the run's journal in a dialog; **Open** opens the run on a page of its own.

A run is in one of these states:

| Status | Meaning |
| --- | --- |
| **Running** | The run is doing work |
| **Waiting** | The run waits: for a timer, a signal, a person's task, or a process it called |
| **Completed** | The run ended and returned its output |
| **Error** | The run ended with an error it did not handle |
| **Halted (waiting for code)** | The deployed code cannot replay what the run recorded. The run does nothing until a version that fits is deployed |
| **Stopped** | Someone stopped the run |

The status filter also offers **Starting**, **Ready**, **Paused**, **Stopping**, **Terminated**
and **Failed (state lost)**. No run reaches these states, so filtering on them finds no run.

## The run page

**Open** shows one run: its process and project, who started it, when, how long it took, and
the version it ran on. A failed run shows its error, with its code, in red at the top. A run
that ended well shows its **Output**, the value its process returned, whatever its type: an
object, a list, a text, a number or a boolean.

Under **Journal**, **Timeline** lists each step the run took, in plain words: "Read table
Expense", "Send email", "Create user task 'Expense: Taxi'", "Wait for signal
'expense.submitted.42'", with its duration and its outcome. Click a step to see its full input
and result. **Raw journal** shows the recorded events as the runtime stores them.

The answer a run gave its HTTP caller shows as a step "Responded HTTP 200", with what it
answered: the JSON body or the text, the size and content type of bytes, such as "2048 bytes
of image/png", the rendering or the object of storage it streamed, or the stream it opened.
The bytes themselves are never shown.

**Logs**, on a runtime that keeps its telemetry, lists the lines the run logged, with
`ctx.log` or from the runtime, and refreshes while the run goes on. A line with an error
unfolds its **Stack trace**. See [Read the logs and metrics in the
portal](../operate/telemetry.md#read-the-logs-and-metrics-in-the-portal).

**Download the journal** saves the journal as a JSON file, to attach to a support request.
**Stop** appears while a run is **Running** or **Waiting**, not while it is **Halted**. It
stops the run: its compensations run, and what it did so far stays in the journal.

## Find why a run failed

1. On **Monitoring**, choose **⚠ Errors only**. The red count of problems in the top bar, and
   **Needs attention** on **Overview**, lead here too.
2. Click **Open** on the run.
3. Read the error at the top: its code, such as `expense.invalidAmount`, and its message.
4. Under **Journal**, find the last steps: the failed one is marked, with its error. Click it
   to see what the process sent and what came back.

A step that failed because of a connector, such as an email that could not be sent, often
comes from its settings: test the connector on the **Connectors** page. See [Connectors,
parameters and hosted files](connectors.md).

## Halted runs

A run halts when the code deployed now does not fit what the run already recorded: a process
that asks for the new code, or a change that breaks the replay of its own code. The **Error /
reason** column says where the code and the journal part.

At the next deployment of the project, every halted run tries the new version by itself and
continues if it fits. To move a halted run, deploy a version that fits. See [Deploy new code to
running processes](../build/processes/versioning.md).

## The process page

Click the name of a process, in **Monitoring** or on the **Processes** tab of its project, to
open its page:

- **Starts on**: its triggers, such as **API route**, **Timer** or **Signal**, or "Nothing
  starts this process."
- **Input**: the fields its input type declares, and **Recent inputs**: the inputs of its last
  runs.
- **Runs**: its last 20 runs, with how many started and failed in the last 24 hours.

**All runs** opens its runs in **Monitoring**. **Run**, on a process started by its id, starts
it by hand, as on the project page.

## Signals

The **Signals** tab has three views:

- **Received signals**: each signal the runtime received, when, who sent it (**process**,
  **manual / api** or **system**), its payload, and its deliveries to processes and webhooks.
  The runtime's own signals are hidden: tick **System signals** to see them. **Subscribers**
  shows what listens to a signal; **Deliveries** shows its webhook deliveries.
- **Webhook deliveries**: each call to a webhook, with its status (**Queued**, **Delivering**,
  **Delivered**, **Failed**), the retries left, and the error of each attempt. **Retry** sends a
  failed delivery again, with a new set of retries. See [Webhooks](webhooks.md).
- **Subscriptions**: what listens to each signal: processes and webhooks, with their retry
  policy. Tick **Include unsubscribed** to see the ones that stopped listening.

### Send a signal

To try what a signal starts or wakes, send one by hand:

1. On **Received signals**, click **Send a signal**.
2. Type the **Signal** name, such as `orders.paid`, and a JSON object as **Payload**.
3. Click **Send**.

The dialog says "Sent." and how many subscribers received it, or "No subscriber was
listening." The runtime refuses the names of its own signals.

## Next steps

- [Handle errors and compensate](../build/processes/errors.md): what a process does when a step
  fails.
- [Follow a process run](../platform-api/following-runs.md): follow runs from a script.
- [Logs, metrics and traces](../operate/telemetry.md): what the runtime reports beyond the portal.
