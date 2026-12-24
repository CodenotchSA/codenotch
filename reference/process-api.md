# Process API

The reference of `@codenotch/process` for the code of a project's processes: `process()` and
its keys, every trigger function, every member of `ctx`, the error classes and the standard
library. Each entry links to the guide that explains it. The package typings describe every
parameter and option in your editor.

## Entry points

| Import | For | See |
| --- | --- | --- |
| `@codenotch/process` | Processes: `process()`, the triggers, the errors, the standard library and the types | [What a process is](../build/processes/README.md) |
| `@codenotch/process/activity` | Activities: `activity()` and its `io` | [Run Node.js code in activities](../build/processes/activities.md) |
| `@codenotch/process/template` | Email and PDF templates: `template.email()`, `template.pdf()` | [Render emails and PDFs](../build/renderings.md) |

Process tests import from `@codenotch/sdk/testing`: see the [Testing API](testing-api.md).

## process()

`process(definition)` declares a process and returns its handle. `In` and `Out` are the types
of `run`'s input and output.

- A process that lists `call()`, or declares no `trigger`, returns a `Process<In, Out, E>`,
  which `ctx.call` and `cn.startProcess` take.
- Any other process returns an `UncallableProcess<In, Out, E>`, which `ctx.call` refuses.

| Key | Type | Default | What it is |
| --- | --- | --- | --- |
| `id` | `string` | Required | The name of the process, unique in the project |
| `description` | `string` | None | One sentence for the portal and the OpenAPI description |
| `auth.scope` | `'public'`, `'external'` or `'internal'` | None | The people who may start the process: through its routes, its tools, and by its id. Required with an `api`, `mcp.tool` or `room(…).join()` trigger. Without `auth`, no person starts the process. See [Triggers](../build/processes/triggers.md#who-may-start-a-process) |
| `auth.roles` | `string[]` | None | With `external` or `internal`: the caller must hold one of these roles. Names match without regard to case |
| `trigger` | A trigger, or an array of triggers | `call()` | The ways the process starts, and the only ones. See [Triggers](../build/processes/triggers.md) |
| `kind` | `'durable'` or `'ephemeral'` | `'durable'` | See [Ephemeral processes](../build/processes/ephemeral-processes.md) |
| `versioning` | `'pinned'`, `'try-upgrade'`, `'upgrade'` or `'restart'` | `'pinned'` | What a run in progress does with new code. See [Deploy new code to running processes](../build/processes/versioning.md) |
| `concurrency.key` | `(input: In) => string` | None | The key a run holds. See [Limit concurrent runs](../build/processes/concurrency.md) |
| `concurrency.limit` | `number` | `1` | How many runs may hold the same key |
| `concurrency.onConflict` | `'ignore'`, `'queue'` or `'replace'` | Required with `concurrency` | What a start beyond the limit does |
| `events` | `events<E>()` | None | The events a run sends with `ctx.sendEvent`. See [Wait, signal and combine](../build/processes/waits-and-signals.md#send-events-to-whoever-follows-the-run) |
| `run` | `(ctx, input: In) => Promise<Out>` | Required | The code of each run |

A deployment refuses a key that `process()` does not know, in the definition and in `auth`
and `concurrency`.

## Triggers

| Function | Starts a run when… | Options | See |
| --- | --- | --- | --- |
| `api.get(route, options?)`, `api.post`, `api.put`, `api.delete` | An HTTP request matches the route under `/<uri>/api/` | `headers`, `rawBody`, `cors`, `rateLimit` | [Routes](../build/project-api/routes.md) |
| `mcp.tool(name, options)` | An AI agent calls the tool | `description` (required), `effect`, `idempotent`, `title` | [Expose tools to AI agents](../build/project-api/agent-tools.md) |
| `room(type).join()` | A page asks to join a room of the type, which `defineRoom` declared. The input is `{ room }`, the id of the room. One process per type | None | [Exchange live messages in a room](../build/apps/rooms.md) |
| `signal(ref, options?)` | A signal named `ref`, or below it, is sent | `retry` | [Wait, signal and combine](../build/processes/waits-and-signals.md#signals) |
| `timer(schedule, options?)` | A duration, a repeating interval or a cron expression is due. The input is a `TimerOccurrence` | `missed`, `timeZone`, `retry` | [Triggers](../build/processes/triggers.md#timers) |
| `install(options?)` | The project is deployed. The input is an empty object, `{}` | `once` | [Triggers](../build/processes/triggers.md#after-a-deployment) |
| `call(options?)` | Another process of the project calls it with `ctx.call`, or a person `auth` admits starts it by its id. The default when `trigger` is absent | `exported`: processes of other projects may call it too | [Triggers](../build/processes/triggers.md#start-a-process-by-its-id) |
| `table(table, id?, options?)` | A record of the table changes: the table's declaration or its name, any record or the one with that id. The input is a `RecordChange` | `project`, `retry` | [React to data changes](../build/data/change-signals.md) |
| `document(store, id?, options?)` | A document of the store changes: the store's declaration or its name. The input is a `RecordChange` | `project`, `retry` | [React to data changes](../build/data/change-signals.md) |
| `connectorEvent.payment.checkoutCompleted(binding?, options?)`, `.succeeded`, `.failed`, `.refundSucceeded`, `.refundFailed`, `.chargebackOpened`, `.chargebackClosed`, `.other` | The payment connector receives that event | `retry` | [Take payments](../build/monetization/payments.md) |
| `connectorEvent.chat.message(binding?, options?)` | A message is posted in the connected chat | `retry` | [Connectors](../build/integrations/README.md) |
| `connectorEvent(binding, eventType, options?)` | The named connector receives an event of that type | `retry` | [Connectors](../build/integrations/README.md) |
| `subscriptionEvent.activated(plan, options?)`, `.renewed`, `.lapsed`, `.expired` | A subscription of the plan changes term | `tenant`, `retry` | [Subscriptions](../build/monetization/subscriptions.md) |
| `userTaskEvent.completed(options?)`, `userTaskEvent.cancelled(options?)` | A user task of the project ends | `retry` | [Ask a person: user tasks](../build/user-tasks.md) |

`binding` is the name of a connector parameter of the manifest. Leave it out when the project
declares one connector of that kind.

`retry`, `{ attempts, interval }`, is how many times the runtime tries to deliver a start or a
signal to its run, at most 21.

`events<E>()` declares the events of a process, for its `events` key: `E` maps each event
name to the type of its payload.

`defineRoom({ name, presence?, client?, server? })` declares a type of room, for `room()`,
`ctx.room` and the `cn.room` of an app. `presence` is `'none'` (the default), `'count'`,
`'connection'` or `'full'`. `messages<M>()` declares the messages of `client`, which the pages
send, and of `server`, which processes send: `M` maps the name of each message to the type of
its content. See [Exchange live messages in a room](../build/apps/rooms.md).

## ctx: the run and its caller

| Member | What it is | See |
| --- | --- | --- |
| `ctx.user` | Who started the run: `kind` (`'user'`, `'serviceAccount'` or `'system'`), `id`, `email`, `name`, `roles`, `group` (`'internal'` or `'external'`), `language`. `id` is the user's id on the runtime, a lowercase UUID; `roles` are the caller's roles on this project, without the portal's roles. A visitor who is not signed in, like the platform, is the system user, whose `id` is `'system'` | [What a process is](../build/processes/README.md#runs) |
| `ctx.params` | The project's parameters, as they were when the run started | [Parameters](../build/integrations/parameters.md) |
| `ctx.project` | `name`, the name the project is installed under; `uri`, the first segment of its addresses; `baseUrl`, its absolute address without a trailing slash, such as `https://codenotch.example.com/expenses` or `http://127.0.0.1:5005/expenses`, the start of every link that leaves the runtime | [How Codenotch works](../introduction/how-it-works.md#projects) |
| `ctx.instanceId` | The id of the run | [What a process is](../build/processes/README.md#runs) |
| `ctx.request` | The HTTP request of a run started by an HTTP route: `method`, `path`, `headers`, `rawBody`. `null` for any other start. In a process whose every trigger is an HTTP route, never `null`, and typed so | [Requests, responses and errors](../build/project-api/requests-and-responses.md) |

## ctx: time, randomness and logs

| Member | What it is | See |
| --- | --- | --- |
| `ctx.now()` | The current `Instant`, the same at every replay | [Durable execution](../build/processes/durable-execution.md#the-replay-rule) |
| `ctx.random()` | A random number from 0 to 1, the same at every replay | [Durable execution](../build/processes/durable-execution.md#the-replay-rule) |
| `ctx.uuid()` | A new UUID, the same at every replay | [Durable execution](../build/processes/durable-execution.md#the-replay-rule) |
| `ctx.run(fn)` | Runs `fn` once, live, and records its result | [Durable execution](../build/processes/durable-execution.md#record-a-value-from-the-real-world-ctxrun) |
| `ctx.log.debug(message, data?)`, `.info`, `.warn`, `.error` | Writes a line to the runtime's console, once, at the level of the method: a `debug` line shows only at the `debug` [log level](../operate/telemetry.md#change-the-log-level) | [Durable execution](../build/processes/durable-execution.md#the-replay-rule) |

## ctx: waits, signals and composition

| Member | What it is | See |
| --- | --- | --- |
| `ctx.wait(duration)` | Waits for a duration | [Wait, signal and combine](../build/processes/waits-and-signals.md#wait-for-a-duration-or-until-a-date) |
| `ctx.waitUntil(instant)` | Waits until an instant | [Wait, signal and combine](../build/processes/waits-and-signals.md#wait-for-a-duration-or-until-a-date) |
| `ctx.sendSignal(ref, payload?)` | Broadcasts a signal | [Wait, signal and combine](../build/processes/waits-and-signals.md#signals) |
| `ctx.waitSignal(ref, options?)` | Waits for a signal and returns its payload | [Wait, signal and combine](../build/processes/waits-and-signals.md#signals) |
| `ctx.waitConnectorEvent(binding, eventType, options?)` | Waits for an event of a connector | [Connectors](../build/integrations/README.md) |
| `ctx.race(waits)` | Waits for the first of several named waits | [Wait, signal and combine](../build/processes/waits-and-signals.md#wait-for-the-first-of-several-things-ctxrace) |
| `ctx.map(items, { concurrency }, fn)` | Runs `fn` for each item, a few at a time | [Wait, signal and combine](../build/processes/waits-and-signals.md#run-steps-in-parallel-ctxmap) |
| `ctx.withTimeout(duration, promise)` | Throws a `TimeoutError` when the promise does not end in time | [Wait, signal and combine](../build/processes/waits-and-signals.md#give-up-after-a-while-ctxwithtimeout) |
| `ctx.sendEvent(name, payload)` | Sends a declared event to whoever follows the run | [Wait, signal and combine](../build/processes/waits-and-signals.md#send-events-to-whoever-follows-the-run) |
| `ctx.room(type, id).send(name, content)` | Sends a message the type declares under `server` to every page in the room. Any other message fails with `room.message.refused` | [Exchange live messages in a room](../build/apps/rooms.md#send-from-a-process) |

## ctx: data

| Member | What it is | See |
| --- | --- | --- |
| `ctx.tables.<Table>` | The handle of one of the project's tables, typed from its declaration | [Read and write records](../build/data/read-and-write.md) |
| `ctx.table(table, { project }?)` | The handle of a table, by its declaration or its name, of this project or another | [Read and write records](../build/data/read-and-write.md) |
| `ctx.docs.<store>`, `ctx.doc(store, { project }?)` | The handle of a document store, by its declaration or its name | [Document stores](../build/data/document-stores.md) |
| `ctx.query(cnql, args?)` | Runs a CNQL query, from a file or inline | [Query your data](../build/data/queries.md), [Query an external database](../build/integrations/external-databases.md) |
| `ctx.data` | Writes with the query language: batches, transactions, mass writes, rollback | [Write in transactions and in bulk](../build/data/transactions-and-bulk-writes.md) |

A table or document store handle has `read`, `require`, `write`, `patch` and `delete`,
`waitChange` and `streamChanges` (see [React to data changes](../build/data/change-signals.md)),
and a table handle the query methods (see [Query your data](../build/data/queries.md)), with
`addColumn`, `columns`, `changeColumn` and `dropColumn` on an extensible table (see [Let users
add columns to a table](../build/data/custom-columns.md)). A write
stays when the run fails later: `write`, `patch`, `delete` and `dropColumn` take `{ undoOnFailure: true }`,
and a `ctx.data` write `.run({ undoOnFailure: true })`, to have it undone (see [Handle errors and
compensate](../build/processes/errors.md#undo-a-write-when-the-run-fails)).

## ctx: the outside world

| Member | What it is | See |
| --- | --- | --- |
| `ctx.fetch(url, options?)` | Calls an HTTP API. On a production runtime, an address that is not public fails with `fetch.blockedUrl` | [Call an HTTP API](../build/processes/http-calls.md) |
| `ctx.activity(activity, args, options?)` | Runs an activity | [Run Node.js code in activities](../build/processes/activities.md) |
| `ctx.call(process, input, options?)` | Starts another process, one that lists `call()`, and returns a handle on its run | [Call other processes](../build/processes/calling-processes.md) |
| `ctx.email(binding?)`, `ctx.sms`, `ctx.chat`, `ctx.objectStorage`, `ctx.fileTransfer` | A messaging connector, or files kept outside Codenotch: a bucket, an SFTP server | [Connectors](../build/integrations/README.md) |
| `ctx.llm(binding?)` | A language model connector | [Use an LLM](../build/integrations/llm.md) |
| `ctx.connectors.isBound(parameter)` | Whether a connector is bound to this connector parameter of the manifest: `false` exactly when a call would fail with `connector.notBound`. Another name fails with `connector.invalid` | [Connectors](../build/integrations/README.md#call-a-connector-from-a-process) |
| `ctx.signingKey(binding?)` | A signing key connector | [Sign with a private key](../build/integrations/signing-keys.md) |
| `ctx.payment(binding?)` | A payment connector | [Take payments](../build/monetization/payments.md) |
| `ctx.http(binding?)` | An `http` connector: `fetch(path, options?)` calls the API whose base URL and credential the operator set, with the options and the response of `ctx.fetch`. A path that leaves the base URL fails with `http.invalid` | [Call an HTTP API through a connector](../build/integrations/http-apis.md) |
| `ctx.git(binding?)` | A `git` connector: `read`, `list`, `log`, `diff` and `changes` read the files of a repository at a version, `commit` writes several as one commit and fails with `git.conflict` when a file changed since its `base` | [Read and write files in a Git repository](../build/integrations/git-repositories.md) |
| `ctx.command(binding?)` | A `command` connector: `run(args?, { stdin? })` runs the program the operator set, on the runtime's machine, and answers `exitCode`, `ok`, `stdout`, `stderr` and `json()`. Arguments are refused with `command.invalid` unless the operator allowed them. A run is tried once | [Run a program of the runtime's machine through a connector](../build/integrations/commands.md) |
| `ctx.decision(binding?)` | A `decision` connector: `ask({ state, questions, assets?, model? })` answers typed questions (`noul`, `choice`, `score`, `box`) about a state, each answer with its confidence | [Ask a decision model](../build/integrations/decision-models.md) |
| `ctx.credits(name)` | A balance of credits | [Credits](../build/monetization/credits.md) |
| `ctx.meter(name)` | A usage meter | [Usage meters](../build/monetization/meters.md) |
| `ctx.subscription(plan, { tenant }?)` | The subscriptions of a plan | [Subscriptions](../build/monetization/subscriptions.md) |
| `ctx.webPush` | Push notifications to the browsers a user subscribed for an app: `send({ user, app, title, body, url?, icon?, tag?, ttl?, data? })`, `devices({ user, app })`, `remove({ user, app, device? })`. A `url` outside the app, a `ttl` over 28 days or a `data` that is not an object fails with `webPush.invalid` | [Send push notifications](../build/apps/push-notifications.md) |
| `ctx.render` | Renders an email or a PDF from a template. A PDF is stored: `ctx.render.pdf` returns a `StoredFile` | [Render emails and PDFs](../build/renderings.md) |
| `ctx.files` | The stored files of the project, uploads and PDFs: `keep(file, { user?, tags? })` keeps an upload after its run, `update(file, { user?, tags? })` sets its labels, `read(file)` returns its bytes up to 8 MB (`files.tooLarge` beyond), `delete(file)`, `share(file, { validity, user? })` returns a link to a kept file, valid at most 365 days. Each takes a `StoredFile` or its `fileId`; a file another project owns fails with `files.notFound` | [Receive files](../build/project-api/uploads.md) |
| `ctx.userTask(definition, { detached }?)` | Gives a person a task and returns its handle | [Ask a person: user tasks](../build/user-tasks.md) |

## ctx: the tenant's users

These calls reach beyond the project's own data. Each needs a permission the project declares
in its [manifest](manifest.md) and an administrator accepts when it is installed; without it,
the call fails with a `ProcessError` of code `permission.denied`. See [Manage users from a
process](../build/processes/users.md).

| Member | What it is | Needs |
| --- | --- | --- |
| `ctx.users.get(id)` | The user, or `null` | `users.read` |
| `ctx.users.search({ search?, skip?, limit? })` | `{ items }`: the users whose name or email holds the search, 50 by default, 200 at most | `users.read` |
| `ctx.users.create(user)` | Creates a user without an account, with roles of this project if `roles` lists some | `users.write` |
| `ctx.users.update(id, changes)` | Changes a user's names, email, phone, language or group | `users.write` |
| `ctx.users.invite(id, { expiresInDays?, redirectUrl? })` | Issues an invitation and answers `{ link, expiresAt }`. Sends nothing | `users.write` |
| `ctx.users.suspend(id, { reason? }?)` | Suspends the user, with the reason they are shown, and answers the user | `users.write` |
| `ctx.users.unsuspend(id)` | Lifts the user's suspension and answers the user | `users.write` |
| `ctx.users.delete(id)` | Deletes the user with their roles | `users.delete` |
| `ctx.users.getRoles(id, { project }?)` | The roles the user holds on this project, another one, or `'portal'` | Nothing on this project. Elsewhere `users.read`, or the permission that gives roles there |
| `ctx.users.setRoles(id, roles, { project }?)` | Replaces the roles the user holds on this project, another one, or `'portal'` | Nothing on this project. `roles.projects` on another project, `roles.portal` on the portal |
| `ctx.permissions.has(name)` | Whether the project holds the permission now | Nothing |

## ctx: the HTTP answer and the run's life

| Member | What it is | See |
| --- | --- | --- |
| `ctx.respond(status, body?, headers?)` | Answers the HTTP request that started the run, once: JSON, text, bytes, a stored file or an object of a bucket. `{ bytes }` above 1 MB throws `respond.tooLarge` | [Requests, responses and errors](../build/project-api/requests-and-responses.md#choose-the-format-of-the-answer) |
| `ctx.streamSignals(refs)` | Answers the HTTP request with a live stream of signals | [Stream live updates](../build/project-api/streaming.md) |
| `ctx.room(type, id).accept()` | Lets the page that asked into the room, in a process started by `room(type).join()`. It is the answer of the run, in place of `ctx.respond` | [Exchange live messages in a room](../build/apps/rooms.md#declare-the-room-and-decide-who-joins) |
| `ctx.onCompensate(fn)` | Registers how to undo the step that has succeeded | [Handle errors and compensate](../build/processes/errors.md#undo-something-that-is-not-a-write) |
| `ctx.compensate()` | Runs at once, newest first, the handlers of `ctx.onCompensate` and the undo of the writes made with `undoOnFailure`, without failing the run | [Handle errors and compensate](../build/processes/errors.md#undo-and-carry-on-ctxcompensate) |
| `ctx.continueAsNew(input)` | Starts the run again from the top, with a fresh journal and this input. 1,000 times in a row without waiting fails the run with `generations.limit` | [Durable execution](../build/processes/durable-execution.md#keep-the-journal-small) |
| `ctx.patched(name)` | Tells a run that passed this spot on older code from one that did not. Names starting with `concurrency.` are reserved | [Deploy new code to running processes](../build/processes/versioning.md#bring-the-other-runs-along-ctxpatched) |

## Errors

| Class | Thrown when | Properties |
| --- | --- | --- |
| `ProcessError` | Your code ends a run with a code, or a platform step fails | `code`, `message`, `details`, `status` |
| `NotFoundError` | `require()` finds no record | `message` |
| `TimeoutError` | `ctx.withTimeout` gives up | `message` |
| `CancelledError` | The run is stopped while it waits | `message` |
| `CallFailedError` | A called process failed with an error that is not a `ProcessError`, or the called process is ephemeral | `message`, `errorName`, `processId` |
| `CallCompletedError` | A called process ended before sending the awaited event | `message` |

See [Handle errors and compensate](../build/processes/errors.md).

## Standard library

| Export | What it is | See |
| --- | --- | --- |
| `Instant`, `Duration` | Instants and lengths of time | [Dates and durations](../build/processes/standard-library.md#dates-and-durations) |
| `Decimal` | Exact decimal numbers, for money | [Money and exact numbers](../build/processes/standard-library.md#money-and-exact-numbers) |
| `utf8`, `base64`, `hex` | Text and bytes | [Text and bytes](../build/processes/standard-library.md#text-and-bytes) |
| `url` | `build`, `parse`, `encodeQuery`, `parseQuery` | [URLs](../build/processes/standard-library.md#urls) |
| `hash` | `sha256`, `hmacSha256`, `timingSafeEqual` | [Hashes and signatures](../build/processes/standard-library.md#hashes-and-signatures) |
| `canonicalJson` | JSON with sorted keys | [Stable JSON for keys](../build/processes/standard-library.md#stable-json-for-keys) |
| `chunk`, `uniqueBy` | List helpers | [Lists](../build/processes/standard-library.md#lists) |
| `is` | Text validators | [Check text](../build/processes/standard-library.md#check-text-is) |

## Types

The package exports the types of every value above. The ones a process meets most:

| Type | What it is |
| --- | --- |
| `Context` | The type of `ctx` |
| `Process`, `UncallableProcess` | What `process()` returns: the first for a process `ctx.call` takes, the second for the others |
| `TimerOccurrence` | The input of a timer run: `dueAt`, `firedAt`, `missed` |
| `RecordChange` | The input of a record-change run: `project`, `datastore`, `kind`, `recordId`, `op`, `fields`, `by`, `at` |
| `CallerIdentity` | The type of `ctx.user` |
| `ApiRequest` | The type of `ctx.request` |
| `ResponseBody` | What `ctx.respond` takes: a JSON value, a `Uint8Array`, or one of the forms `TextResponse`, `BytesResponse`, `FileResponse`, `ObjectResponse` and `JsonResponse` |
| `StoredFile` | A stored file of the project: `fileId`, `filename`, `contentType`, `sizeBytes`. What `ctx.render.pdf` returns, and what an upload fills in the input: a property of the input typed `StoredFile` or `StoredFile[]` takes files. See [Receive files](../build/project-api/uploads.md) |
| `FileRef`, `FileLabels`, `FileShareOptions` | A `StoredFile` or its `fileId`; the `{ user?, tags? }` of `ctx.files`; the `{ validity, user? }` of `ctx.files.share` |
| `FetchOptions`, `FetchResponse` | The options and the response of `ctx.fetch` |
| `CallHandle` | What `ctx.call` returns |
| `DurationLike` | Every form a duration may take: ISO-8601 text, milliseconds, an object, a `Duration` |
| `RetryPolicy` | `{ attempts, interval?, backoff? }` |
| `Json`, `Serializable` | The values a payload can hold, interfaces included |
| `Serialized<T>` | Checks a type member by member: the compiler refuses a member that JSON does not keep, such as a `Map`, a `Set`, a function, a `bigint`, a `Promise` or binary data, and names it |
| `AddedColumn`, `AddedColumnInput`, `AddedColumnType` | A column added to an extensible table, what `addColumn` takes, and its types: `'text'`, `'number'`, `'date'`, `'datetime'`, `'boolean'`, `'enum'` |
| `AddedColumnChange`, `DroppedColumn` | What `changeColumn` takes, and what `dropColumn` resolves with |
| `ExtensibleTableHandle` | The handle of an extensible table reached by name, as the generated `ctx.tables` types it: `custom` in its writes and `custom(name)` in its queries |
| `TenantUser`, `PermissionName` | A user of `ctx.users`, and the name of a permission |
| `ProjectTables`, `ProjectParams` | The interfaces the CLI's generated files extend, so that `ctx.tables` and `ctx.params` are typed |
