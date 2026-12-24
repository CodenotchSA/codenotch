# React API

Everything the `@codenotch/react` package exports, in tables: the hook and the functions, the
`cn` object, process results, record changes, rooms, live streams, web push, table queries,
document stores, the signed-in user, the environment, the components and the types. How to use
them is in [Build a React app](../build/apps/react.md). Your editor shows the same signatures
from the package typings.

## Functions

| Export | Signature | What it does |
| --- | --- | --- |
| `useCodenotch` | `useCodenotch()`, `useCodenotch(dbContext)` | The hook of a function component. Returns the `cn` object; with the generated `clientDbContext`, `cn.tables` too. The object stays the same until the language or the theme changes |
| `getCodenotch` | `getCodenotch()` | The same `cn` object, outside a component. Always current; renders nothing again |
| `withCodenotch` | `withCodenotch(Component)` | Wraps a class component: passes `cn` as a prop and renders it again when the language or the theme changes. A `ref` reaches the wrapped component |
| `onCodenotchChange` | `onCodenotchChange(listener: () => void): IDisposable` | Calls `listener` after each change of language or theme. `dispose()` on the result stops it |
| `init` | `init(envVariables, verbose?, isProd?)` | Sets the environment. The entry point the CLI generates calls it before the app renders: never call it yourself |
| `env` | `ICodenotchEnv` | The environment object. Read it as `cn.env` |

`CodeEditor`, a component, is described [below](#codeeditor).

## The `cn` object

`cn` is of type `ICodenotchApi`.

| Member | Signature | What it does |
| --- | --- | --- |
| `startProcess` | `startProcess(process, input?, options?): Promise<IProcessResult<Out>>` | Starts a run of an imported process and waits for its end, 30 seconds by default: `options.timeout`, in milliseconds, changes it. Input and output are typed by the process. A `StoredFile` of the input takes a `Blob` or a `File`, such as one from an `<input type="file">`, and a `StoredFile[]` an array of them: the files are uploaded with the start. The process must declare no `trigger`, or list `call()`. See [Process results](#process-results) and [Receive files](../build/project-api/uploads.md) |
| `startProcessFromId` | `startProcessFromId(id: string, input?, options?): Promise<IProcessResult>` | The same, by the id of the process. Untyped: a `Blob` at the top level of the input is uploaded as a file |
| `subscribe` | `subscribe(sources: SubscriptionSource[]): ISubscription` | Follows the changes of tables, document stores or single records, 1 to 20 of them. See [Record changes](#record-changes) |
| `room` | `room(type, id: string): IRoomHandle` | A room of a type declared with `defineRoom`, by its id. `join()` enters it. See [Rooms](#rooms) |
| `follow` | `follow(route: string, handlers: IFollowHandlers): IDisposable` | Follows the live stream a route of the project answers with, and calls a handler for each event until `dispose()`. See [Live streams](#live-streams) |
| `push` | `ICodenotchPush` | The web push of this browser: its subscription for the signed-in user, and the clicks on the notifications. See [Web push](#web-push) |
| `tables` | one query per table | `cn.tables.<name>` starts a [query](#table-queries) on the table of that `name`. Filled only by `useCodenotch(clientDbContext)` |
| `docs` | one store per name | `cn.docs.<name>` reads the [document store](#document-stores) of that name, typed by the generated `client-docs.d.ts` |
| `doc` | `doc(declaration)`, `doc(name: string)` | The [document store](#document-stores) of a `defineDocument` declaration, typed by it, or of a name |
| `params` | one entry per parameter | `cn.params.<name>.getValue()` reads a `clientVisible` [parameter](#parameters), typed by the generated `client-params.d.ts` |
| `getLoggedUser` | `getLoggedUser(): IUser \| undefined` | The [signed-in user](#the-signed-in-user), or `undefined` for a visitor who is not signed in |
| `isUserLogged` | `isUserLogged(): boolean` | `true` when a user is signed in, a suspended one included, `false` for a visitor who is not |
| `getLanguages` | `getLanguages(): string[]` | The `languages` of the project's manifest |
| `getLanguage` | `getLanguage(): string \| undefined` | The current language. It starts as the first language of the project |
| `setLanguage` | `setLanguage(lang: string): void` | Changes the current language of the app and of every translation class. Components that use `useCodenotch` render again |
| `getTheme` | `getTheme(): 'light' \| 'dark' \| undefined` | The current theme |
| `setTheme` | `setTheme(theme: 'light' \| 'dark'): void` | Changes the theme and puts the class `light` or `dark` on `<html>`. Components that use `useCodenotch` render again. Not kept between visits |
| `showDialog` | `showDialog(node: ReactNode, dialogId?: string): ICodenotchDialog` | Renders `node` in a modal overlay above the page. See [Dialogs](#dialogs) |
| `getAppManifest` | `getAppManifest(): IAppManifest \| undefined` | The app's [manifest](manifest.md#app-manifest) |
| `env` | `ICodenotchEnv` | The [environment](#the-environment-cnenv) of the app |
| `getProjectFile` | `getProjectFile(relativePath: string): Promise<string \| undefined>` | The text of a file of the deployed project. Answers only for a user holding the portal's Admin role |
| `getProjectFileUrl` | `getProjectFileUrl(relativePath: string): string` | The address of that file. Same restriction |

## Process results

`startProcess` and `startProcessFromId` resolve with an `IProcessResult<T>`:

| Field | Type | What it holds |
| --- | --- | --- |
| `isError` | `boolean` | `true` when the start was refused, the run failed, or the run still runs when the wait ends |
| `errorMessage` | `string` | Why, when `isError` is `true`; `''` otherwise |
| `errorCode` | `string \| undefined` | The code of the `ProcessError` the run threw, such as `expense.invalidAmount`, or the class of the failure when it threw none, such as `TypeError` |
| `status` | `number \| undefined` | The HTTP status of the failure: the one the runtime refused the start with, or the one the run's error maps to: the `status` of a `ProcessError`, `400` when it gives none, `404` for a `NotFoundError`, `500` for most other failures. A refused start is `401` for a visitor who is not signed in, `403` for one the process's `auth` refuses, `404` for a process whose triggers list no `call()`, and `503` when the runtime is overloaded: nothing started, try again a few seconds later |
| `details` | `unknown` | The `details` of the `ProcessError` the run threw |
| `state` | `string \| undefined` | The state of the run when the call returned: `SUCCESS` or `ERROR` once it ended, a running state such as `EXECUTING` or `WAITING` when the wait ended first. Absent when the run did not start |
| `output` | `T` | What the process returned, when `isError` is `false`, as it returned it: an object, a list, a text or a number. A process that returns nothing gives no `output` |
| `processInstanceId` | `string` | The id of the run; `''` when the start was refused |

The wait ends as soon as the run ends, whatever its end. An [ephemeral
process](../build/processes/ephemeral-processes.md) runs within the start: its result comes
without a wait. When the wait ends first, the run goes on.

Only a network failure while starting the process makes them throw. The messages of
`errorMessage`:

| Situation | `errorMessage` |
| --- | --- |
| The runtime refuses the start | `Failed to start process: <status> <status text>: <the runtime's answer>`, such as `Failed to start process: 403 Forbidden: The caller is not allowed to start this process`. For a `400`, the answer says why the input was refused. For a `404`, it says `Process '<process id>' of project '<project>' is not started by its id: its trigger lists no call()` |
| The run fails | The message of the run's error, such as `The amount must be a positive number.` |
| The run ends `STOPPED`, `TERMINATED` or `FAILED_RECOVERY` | `Process '<process id>' ended in <state>.` |
| The run has not ended when the wait ends | `Process '<process id>' still <state> after <timeout> ms: it goes on running.` |
| The runtime refuses to show the run | `Failed to read the process instance: <status> <status text>: <the runtime's answer>` |
| The network fails during the wait | `Failed to get process result: <error>` |

| Type | What it is |
| --- | --- |
| `Process<In, Out>` | What an app imports from a process file: the process's `id` and the types of its input and output |
| `ProcessInput<P>`, `ProcessOutput<P>` | The input and the output type of a process `P` |
| `IStartProcessOptions` | The `options` of `startProcess` and `startProcessFromId`: `timeout`, how long to wait for the end of the run, in milliseconds, `30000` by default |

## Record changes

`cn.subscribe(sources)` follows the changes of records and returns an `ISubscription` at once. A
source is `cn.tables.<name>`, `cn.docs.<name>` or `cn.doc(…)`, or one record of it,
`{ of: cn.tables.Expense, id }`. The table or the document store must declare `signals: true`,
and its access policy decides who may follow it. See [Follow the changes of a
table](../build/apps/react.md#follow-the-changes-of-a-table).

| Member | What it does |
| --- | --- |
| `on(name, handler)` | Calls `handler` at each event of that name. Returns the function that removes the handler |
| `leave()` | Stops following for good |

| Event | When | What the handler receives |
| --- | --- | --- |
| `ready` | The changes are followed: the first time, and after each reconnection. Load what the page shows | Nothing |
| `change` | A record changed | An `IRecordChange`: `table` or `document`, the name of the table or the store; `id`, the id of the record, in lower case; `op`, `'created'`, `'updated'` or `'deleted'`; `fields`, the fields the change wrote, never their values |
| `refused` | A source is refused. Nothing is followed, and the subscription is not tried again | An `ISubscriptionRefusal`: `status`, `code` and `message` |

| `code` of a refusal | `status` | Means |
| --- | --- | --- |
| `live.source.refused` | `403` | The access policy does not let the visitor read this source |
| `live.source.unknown` | `404` | The project has no such table or document store |
| `live.source.silent` | `409` | The table or the document store does not declare `signals: true` |
| `live.full` | `409` | The page would follow more than 20 sources and rooms |

## Rooms

`cn.room(type, id)` names a [room](../build/apps/rooms.md): `type` is a declaration made with
`defineRoom`, imported from its process file, and `id` has 1 to 128 letters, digits, `.`, `_`,
`:`, `~` and `-`. `join()` returns an `IJoinedRoom` at once:

| Member | What it does |
| --- | --- |
| `on(name, handler)` | Calls `handler` at each event of that name. Returns the function that removes the handler |
| `send(name, content, { to }?)` | Sends a message the type declares under `client` to every other member, or to the member whose id is `to`. A message sent before the page is in the room waits for it |
| `members` | The members of the room, this page included: an array of `IRoomMember`. Empty when the type's `presence` is `'none'` or `'count'` |
| `count` | How many members the room has. `undefined` when `presence` is `'none'` |
| `leave()` | Leaves the room for good. A message still waiting is dropped |

| Event | When | What the handler receives |
| --- | --- | --- |
| `ready` | The page is in the room: the first time, and after each reconnection | An `IRoomReady`: `member`, this page's own member, `members` and `count` |
| `members` | Someone joined or left | The members now in the room, then the change: `{ op: 'join', member }`, `{ op: 'leave', member }`, or `{ count }` when `presence` is `'count'` |
| `refused` | The page may not join. It is not tried again | An `IRoomRefusal`: the `status` and the `body` of the answer |
| The name of a message | A page or a process sent it | Its content, then who sent it: the id of a member, `null` for a process, `undefined` when `presence` is `'none'` or `'count'` |

An `IRoomMember` has an `id`, which changes when its page reconnects, and, when `presence` is
`'full'` and the member is signed in, `user`, with the user's `id` and `name`.

A join is refused with the status the join process answers, or with:

| `status` | Means |
| --- | --- |
| `401`, `403` | The `auth` of the join process does not admit the visitor, or the process ended without accepting |
| `404` | The project declares no such type of room |
| `409` | The room has 200 members, or the page would follow more than 20 rooms and sources |

## Live streams

`cn.follow(route, handlers)` opens the live stream that a [route of the
project](../build/project-api/streaming.md) answers with, and calls a handler for each event.
`route` is a route of the project's API, such as `'/updates'` for `api.get('/updates')`, or a
full address. The browser sends the person's session, and reconnects by itself. `follow`
returns an `IDisposable`: `dispose()` closes the stream.

`handlers` is an `IFollowHandlers<TPayload>`, every member optional:

| Handler | Called |
| --- | --- |
| `onReady(ready: IStreamReady)` | At each connection, the first one and every reconnection, once the stream follows what it streams. Reload what the page shows |
| `onSignal(signal: IStreamSignal<TPayload>)` | For each `signal` event of a signal stream, `ctx.streamSignals(refs)` |
| `onChange(change: IStreamChange)` | For each `change` event of a change stream, `streamChanges(id)` |
| `onError(event: Event, closed: boolean)` | When the connection fails or drops. With `closed` `false`, the browser reconnects and `onReady` comes again. With `closed` `true`, the browser gave up: the route refused the stream, because the person signed out, may not follow it, or the route does not exist |

| Type | Fields |
| --- | --- |
| `IStreamReady` | `signals`, the refs a signal stream follows; or `changes`, what a change stream follows: `project`, `datastore`, `kind` (`'table'` or `'document'`) and `id`, `null` for every record |
| `IStreamSignal<TPayload>` | `ref`, the ref the signal was sent under; `at`, when the stream forwarded it; `payload`, what the sender gave `ctx.sendSignal` |
| `IStreamChange` | `project`, `datastore`, `kind`; `recordId`, the record that changed; `op`, `'created'`, `'updated'` or `'deleted'`; `fields`, the fields the change wrote, never their values; `by`, `{ user, instance }`, who wrote; `at`, when the change was committed |

## Web push

`cn.push` is an `ICodenotchPush`. It subscribes this browser to the notifications that
processes send the signed-in user with `ctx.webPush.send`, and hands the page the clicks on
them. Only an app whose manifest has a `pwa` section receives them: its service worker shows
them. See [Send push notifications](../build/apps/push-notifications.md).

| Member | What it does |
| --- | --- |
| `state(): Promise<PushState>` | Whether this browser receives the notifications of the app for the signed-in user |
| `subscribe(): Promise<void>` | Asks the person for the permission to show notifications, then subscribes this browser for the signed-in user. Call it from a click: browsers ask only then. Throws when the browser cannot receive push or the person refuses |
| `unsubscribe(): Promise<void>` | Stops the notifications of the app in this browser |
| `onClick<TData>(handler: (click: IPushClick<TData>) => void): IDisposable` | Calls `handler` for each click on a notification of the app, in the window the click brought forward, the click that opened the page included. Register it when the app starts. `dispose()` on the result stops it |

| Type | What it is |
| --- | --- |
| `PushState` | `'unsupported'`: the browser cannot receive push, or the app has no service worker, as under `cn react dev`; `'denied'`: the person blocked the notifications of the site; `'signedOut'`: nobody is signed in; `'unsubscribed'`; `'subscribed'` |
| `IPushClick<TData>` | `url`, where the window is after the click: the `url` the process gave, in the app, or where the window was when it gave none; `data`, what the process gave `ctx.webPush.send({ data })` |

## Table queries

`cn.tables.<name>` is a `ClientTableQueryable`, a query on one table. Every step returns a new
query and leaves the one it is called on unchanged; nothing is sent before `run()`, `first()` or
`firstOrUndefined()`. The steps match those of a process; see [Query your
data](../build/data/queries.md) and [Tables and queries](orm.md).

| Method | What it does | In a process |
| --- | --- | --- |
| `filter(condition, params?)` | Keeps the rows that match. A condition in TypeScript style reads the values of `params` as its second argument, `$`. Several filters add up | `filter` |
| `map(row => ({ … }), params?)` | Chooses what comes back, under the names you give: columns, related rows, totals | `select` |
| `sort(key, 'ASC' \| 'DESC')` | Orders the rows, by a name chosen in `map` or by a column. Calls add up. Any other name rejects with a `ValidationError` before anything is sent | `orderBy` |
| `take(count)` | Keeps at most `count` rows | `limit` |
| `skip(count)` | Skips the first `count` rows | `offset` |
| `ref(alias)` | Gives the table an alias, for a path such as `'c.Id'` | `ref` |
| `groupBy(...keys)`, `addGroupBy(key)` | Chooses the groups of the totals | the same |
| `having(condition, params?)` | A condition on the groups | the same |
| `crossJoin(coSource)` | Repeats each row once per generated row. Before `map` | the same |
| `toStage(id)` | Names the query as a stage, to join it into another one | `db.stage` |
| `join(stage, build)` | Joins a stage; `build` must call `on(…)`. Before `map` | `join` |
| `run()` | Runs the query and resolves to the rows | `run` |
| `first()` | Runs it for one row and resolves to the row, `undefined` when none matches. Typed `Promise<R \| undefined>` | `first` |
| `firstOrUndefined()` | The same as `first()` | |
| `toSource()` | The query as you wrote it, as text, for a log | |
| `toString()` | The CNQL document the query sends | |

A query the runtime refuses or cannot answer rejects with a `CnqlQueryError`:

| Field | What it holds |
| --- | --- |
| `message` | The reason the runtime gave, then the query as you wrote it |
| `query` | The query as you wrote it |
| `cnql` | The CNQL document that was sent, for support |
| `sqlQuery` | The SQL of the query, when the runtime shares it |
| `requestId` | The id of the request in the runtime's logs, when there is one |
| `cause` | The runtime's answer, or the network error |

A mistake in the query itself, such as a variable read without `$`, rejects with a
`ValidationError` of `@codenotch/orm` before anything is sent.

## Document stores

`cn.docs.<name>` and `cn.doc(…)` are a `ClientDocumentStore<T>`. An app reads; a process
writes.

| Member | What it does |
| --- | --- |
| `store` | The name of the store |
| `read(id)` | The document stored under `id`, with its `Id`, or `null` |
| `require(id)` | The same, or throws a `ClientDocumentError` with status `404` |
| `list({ take, skip })` | A page of the documents, by id. `take` goes from 1 to 100, 100 by default |

A document is a `ClientDocument<T>`: the declared document plus its `Id`. A read the runtime
refuses throws a `ClientDocumentError`:

| Field | What it holds |
| --- | --- |
| `status` | `403` when the store's access policy refuses the visitor, `404` for an unknown store or a missing document |
| `store` | The name of the store |
| `id` | The id read, for `read` and `require` |
| `message` | The runtime's answer |

## The signed-in user

`getLoggedUser()` returns an `IUser`:

| Field | Type | What it holds |
| --- | --- | --- |
| `id` | `string` | The user's id, the one `ctx.user.id` gives processes |
| `firstName`, `lastName` | `string` | The user's names |
| `email` | `string` | The user's email |
| `lang` | `string` | The user's language |
| `roles` | `string[]` | The roles the user holds on this project |
| `groups` | `string[]` | `["Internal"]` or `["External"]` |
| `suspended` | `{ reason: string \| null } \| null` | Set while the user is suspended, with the reason they were given; `null` otherwise. A suspended user opens public pages only |

## The environment: `cn.env`

`cn.env` is an `ICodenotchEnv`. The runtime gives it to the app each time it serves the page;
`cn react dev` gives a stand-in.

| Field | Type | What it holds |
| --- | --- | --- |
| `clusterUrl` | `string` | The address of the runtime, such as `http://127.0.0.1:5005` |
| `uri` | `string` | The uri the project is installed under. Build the project's addresses from it: `${clusterUrl}/${uri}/api/…` |
| `serviceName` | `string` | The name the project is installed under |
| `appName` | `string` | The `app.name` of the app |
| `user` | `IUser` | The signed-in user. In a page the runtime serves, `null` for a visitor who is not signed in: read it with `getLoggedUser()` |
| `language`, `languages` | `string`, `string[]` | The current language and the project's languages |
| `theme` | `'light' \| 'dark'` | The current theme |
| `params` | object | The values of the `clientVisible` parameters, by name |
| `appManifest` | `IAppManifest` | The app's manifest |
| `isProd` | `boolean` | Whether the runtime serving the app is a production one: `false` on a development runtime and under `cn react dev` |
| `verbose` | `boolean` | Whether the package logs each request to the console: `false` |
| `tenantName` | `string` | Not set in an app |

The runtime also writes the page global `codenotch`, which the package reads. Two of its
entries have no counterpart in `cn.env`:

| Entry | What it holds |
| --- | --- |
| `codenotch.auth.loginUrl` | The sign-in page, with the way back to the current page. See [Control who opens an app](../build/apps/access-and-sign-in.md#offer-sign-in-from-a-public-app) |
| `codenotch.production` | `false` on a development runtime, `true` on a production one |

Neither exists under `cn react dev`.

## Parameters

`cn.params.<name>` is an `IProjectClientParamRef<T>`:

| Member | What it does |
| --- | --- |
| `name` | The name of the parameter |
| `getValue()` | Its value, a string, a number or a boolean as its type says, or `undefined` when it has none. Read at each call |

`IProjectClientParams` is the type of `cn.params`. The generated `client-params.d.ts` adds one
typed entry per `clientVisible` parameter; any other name compiles and reads `undefined`.

## Dialogs

`showDialog` returns an `ICodenotchDialog`:

| Member | What it does |
| --- | --- |
| `id` | The id of the dialog's element in the page |
| `close()` | Closes the dialog and removes it. The dialog never closes by itself |

## `CodeEditor`

A code editor with the highlighting of VS Code, whose theme follows the app's. It loads its
editor from the jsDelivr CDN, so the browser needs internet access.

| Prop | Type | What it does |
| --- | --- | --- |
| `value` | `string` | The text in the editor |
| `language` | `string` | The language of the text, such as `typescript`, `json`, `xml`, `tsx`. `plaintext` by default |
| `onChange` | `(value: string) => void` | Called with the text when the user edits it, 300 ms after the last change |
| `readOnly` | `boolean` | Forbids editing |
| `disableLineNumbers` | `boolean` | Hides the line numbers |
| `disableMinimap` | `boolean` | Hides the minimap |
| `disableBracketPairsColorization` | `boolean` | Colors matching brackets alike |
| `style`, `className` | | The style and the class of the editor's frame. Give it a height |

## Other types

| Type | What it is |
| --- | --- |
| `WithCodenotchProps` | The props `withCodenotch` adds: `cn`. Extend it in the props of a class component |
| `ICodenotchApi<T>` | The type of `cn` |
| `ClientTables` | The type of the `dbContext` that `useCodenotch` takes |
| `ClientRow<T>` | A row of a table, as `run()` returns it without `map` |
| `ClientStage<Id, R>` | A query named with `toStage` |
| `ClientDocs` | The type of `cn.docs`, which the generated `client-docs.d.ts` completes |
| `IDisposable` | What `onCodenotchChange`, `follow` and `push.onClick` return: `dispose()` |
| `ICodenotchPush`, `PushState`, `IPushClick<TData>` | `cn.push`, the states of this browser, a click on a notification. See [Web push](#web-push) |
| `ICodenotchGlobal` | The global `__codenotch`: the current language, for modules that cannot import the package, such as the translation classes |
| `ICodenotchProjectManifest`, `IProjectManifestRole`, `IProjectManifestParameter`, `IProjectManifestMcp` | The project manifest. See [Project manifest](manifest.md#project-manifest) |
| `IAppManifest`, `IAppManifestOptions`, `IAppManifestAuth`, `IAppWebPageManifest`, `IAppPwaManifest`, `IAppPwaManifestIcon`, `IAppPwaManifestRelatedApplications` | The app manifest and its sections. See [App manifest](manifest.md#app-manifest) |
| `Processes`, `Dialogs` | Used by the package itself. Call `cn.startProcess` and `cn.showDialog` instead |
