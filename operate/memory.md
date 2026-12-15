# Memory and activity workers

A runtime's memory is the runtime process itself plus the Node.js processes that run your
projects' activities. This page explains how to read the memory the portal's **System** page
shows, and the four settings that size it: the garbage collector mode and the activity
workers.

## Before you begin

- A running runtime, and the portal's Admin role.
- If the runtime runs in a container, its memory limit: everything on this page counts toward
  it.

## Read the memory split

Open **System** in the portal. Each running instance of the runtime has a card; its **Total
Memory** is the runtime process plus its Node.js processes, which is what a container's memory
limit sees. Below it, **Memory split** shows an estimate of where that memory goes:

| Slice | What it holds |
| --- | --- |
| **Host** | The runtime itself: its code, its cluster, its buffers. What remains of the runtime process once the scripts and the caches are counted apart |
| **Scripts** | The JavaScript engines that run your processes' code, with the number of sessions |
| **NodeJs** | The Node.js processes that run activities, with their number |
| **Caches** | What the runtime's caches keep, with the number of entries |

On a development runtime, the card also warns when the runtime's own memory looks out of
place: a large heap for a runtime of this size, much free space between objects, large
objects kept alive, or long-lived objects that keep growing since the runtime started. Each
warning points at something your projects keep in memory.

## Size the activity workers

Activities run in Node.js processes next to the runtime, the activity workers. Three variables
size them:

| Variable | Default | What it does |
| --- | --- | --- |
| `NODEJS_PROCESSES` | `1` | How many Node.js processes run activities. One process runs every activity on one JavaScript thread; more processes run activities in parallel, each with its own memory |
| `NODEJS_IDLE_TIMEOUT_SECONDS` | `600` | The workers start with the first activity and stop after this many seconds without one; the next activity starts them again. `0` keeps them running |
| `NODEJS_MAX_HEAP_MB` | `512` | The memory, in MB, each process may give its JavaScript objects. An activity that needs more fails, and its process is replaced. `0` leaves the limit to Node.js |

To size a container, add up the runtime's own memory, as the **Host**, **Scripts** and
**Caches** slices show it under your usual load, and `NODEJS_PROCESSES` times a bit more than
`NODEJS_MAX_HEAP_MB`. When the container's limit is reached, the system stops the largest
process of the container, which is usually the runtime itself.

Raise `NODEJS_PROCESSES` when activities wait for each other, for example when many runs call
CPU-heavy activities at once. Raise `NODEJS_MAX_HEAP_MB` when activities fail on large data.
On a runtime that rarely runs activities, keep the idle timeout: the workers then use no memory
between activities.

## Choose the garbage collector mode

The runtime's .NET garbage collector runs in **workstation** mode by default, which keeps the
memory of an idle runtime low. **Server** mode trades memory, and one collection thread per
processor core, for throughput. It suits a runtime alone on a machine with many cores and busy
all day:

```dotenv
DOTNET_gcServer=1
```

Keep the default, `0`, for small containers and when several runtimes share a machine.

> [!IMPORTANT]
> `DOTNET_gcServer` must be in the runtime's process environment: the container's
> environment, the service unit, or the shell that starts the executable. The runtime reads its
> `.env` file too late for it. In the Compose stack, the stack's `.env` is fine: Docker passes it
> to the container. In the Helm chart, use `extraEnv`.

## Next steps

- [Logs, metrics and traces](telemetry.md): follow memory over time in your dashboards.
- [Run Node.js code in activities](../build/processes/activities.md): what activities are for.
- [Configuration variables](../reference/configuration.md#memory-and-activity-workers): the
  same variables, with the others.
