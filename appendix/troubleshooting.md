# Troubleshooting

This page lists the problems people meet most often with Codenotch, with the message they
see and what to do. Search it for the message in front of you.

## Where to look first

| To see… | Run |
| --- | --- |
| The state of your project on the runtime, and the errors of its last deployment | `cn project status` |
| The runs that failed, with their error | `cn project instances --errors` |
| Every step of one run | `cn project instance <id> --history` |
| The runtime's console | `cn runtime logs -f` |
| What a deployment would refuse, before deploying | `cn validate` |

In the portal, **Monitoring** shows every run with its timeline, and on a development runtime
**Telemetry** shows the runtime's recent logs. Set `CODENOTCH_DEBUG=1` to
make the CLI print the technical details of its errors.

## Installing

**npm warns that it did not run install scripts.**

```text
npm warn install-scripts 1 package has install scripts not yet covered by allowScripts:
```

You can ignore it: Codenotch works without these scripts.

**A deployment fails with `503 - license.required`.**

```text
Error: Runtime api error: POST /project/upload -> 503 - license.required: This host has no license installed. Install one in the portal: Configuration → License (/portal/configuration/license). ('cn runtime license set <license|@file>' installs one from the terminal)
```

The runtime has no valid license, so it only lets you sign in and install one. Install your
license from the terminal with `cn runtime license set @<file>`, or open the portal with
`cn portal`, sign in, and install it on the **Configuration → License** page. The `License`
line of `cn runtime status` says whether the runtime has a valid one. See [Install your
license](../get-started/install.md#install-your-license).

## Creating and running a project

**`cn project new` answers that the path already exists.**

```text
Path '/Users/ada/expenses' already exists and is not an empty folder (only .git, .claude, .vscode, .github, .idea may already be there).
```

`-p` names a folder that does not exist yet, an empty folder, or a folder that holds only the
folders of your tools. Choose another folder, or empty this one.

**`cn` refuses to deploy because of the versions.**

```text
The runtime is version 1.2.2 but the project is written against @codenotch/process 0.1.13 (package.json): the two must match. Install the package of the runtime ('npm install -D @codenotch/process@1.2.2'), or the runtime of the package.
Nothing was deployed. Run with '--skip-version-check' to go on anyway.
```

A project deploys only to a runtime of the same version as its `@codenotch/process` package.
Install the Codenotch packages of the runtime's version in your project, `<version>` being the
version the message names, such as `1.2.2`:

```bash
npm install -D @codenotch/process@<version> @codenotch/sdk@<version>
npm install @codenotch/react@<version> @codenotch/orm@<version>
```

Or update the runtime to the project's version with `cn runtime update`.

**The build warns that icons are missing.**

```text
✓ PWA icon "logo512.png" not found in the project (looked next to the app manifest, then from the project root): the installed app will miss it.
```

The app manifest names icons the project does not have. Add the images to the project, or
remove the `pwa` section from the app manifest if the app does not need to be installable.

**An app cannot start a process: `Failed to start process: 404 Not Found`.** When the
message goes on with `is not started by its id: its trigger lists no call()`, the process
declares triggers and `call()` is not one of them: an app, the portal and `cn project run`
start a process by its id only when it lists `call()`. Add `call()` beside its other triggers,
as in `trigger: [api.post('/expenses'), call()]`, then deploy again. See [Start a process by
its id](../build/processes/triggers.md#start-a-process-by-its-id).

Otherwise, the project's name and uri differ, such as `my_app` and `my-app`, and its app uses
a `@codenotch/react` older than 1.2.2, which starts processes under the name instead of the
uri. Install the package of your runtime's version, such as
`npm install @codenotch/react@1.2.4`.

**`cn project run` answers that a process is not started by its id.**

```text
'ApproveExpense' is not started by its id: its trigger lists no call(). List call() beside its triggers to run it from here.
```

The process starts only through the triggers it lists. Start it the way its triggers say,
such as by sending its signal, or list `call()` beside them and deploy again.

**The `cn` commands do not see a runtime you started yourself.** They only see the runtime the
CLI started, with `cn runtime start` or `cn project start`, not one started in Docker or by
running the executable by hand.

**`cn runtime api` answers `415`.** The body of `-b` is not valid JSON, so it went as text,
which the endpoint does not take. The command says so, with the reason the JSON parser gives.
Fix the JSON: its keys and texts take double quotes. See [Call the API with `cn runtime
api`](../cli/runtime.md#call-the-api-with-cn-runtime-api).

**`cn runtime api` refuses a path from Git Bash.**

```text
Aborted: 'C:/Program Files/Git/projects' is a Windows path, not an endpoint: Git Bash rewrites an argument starting with '/'. Leave out the leading '/' ('cn runtime api projects'), or set MSYS_NO_PATHCONV=1.
```

Write the path without its leading `/`: `cn runtime api projects`.

## Deploying

**A deployment fails with `CNQL050`.**

```text
Failed to deploy crm. Errors: db-schema.xml: the schema could not be applied to the database: the schema change of 'crm' is refused:
- CNQL050: tables of 'crm' were changed outside Codenotch, and Codenotch changes them only once they are back as it left them. Undo each change below, then try again:
  - Contacts: index 'IX_contacts_name_by_hand' was added. Drop it.
```

Someone changed the project's tables in the database with another tool since the last
deployment: here, an index was added to the `Contacts` table. Codenotch refuses every
deployment until the change is undone. Undo each change the lines under `CNQL050` list, then
deploy again. See [When the database was changed by
hand](../build/data/schema-changes.md#when-the-database-was-changed-by-hand).

The same code in the log of a runtime that does not start, under
`the schema change of 'portal' is refused` or `the schema change of 'orleans' is refused`,
means that the runtime's own tables were changed by hand. Undo the changes listed in the same
way, then start the runtime again.

**A deployment warns that a property is not recognized.**

```text
Tickets [Title, Status]: IsSecret is not a recognized property, it is ignored
```

The deployment succeeded. The package describes the tables with a property this runtime does
not know, here `IsSecret` on the `Title` and `Status` columns of the `Tickets` table, and the
runtime installed the tables without it. This happens when another version of the Codenotch
CLI compiled the package. Bring the CLI and the runtime to the same version, as in [Keep your
tools up to date](../get-started/install.md#keep-your-tools-up-to-date), then compile and
deploy the project again.

## Writing processes

**A write fails with `table.missingFields`.**

```text
ProcessError [table.missingFields]: Creating a 'Expense' record requires values for: SubmittedAt, Status
```

A write that creates a row must give every column that is not `nullable` and has no default.
Give these columns a value, or declare a default for them. See [Read and write
records](../build/data/read-and-write.md).

**`ctx.render.pdf` fails with `render.pdfUnavailable`.** The runtime has nothing to print
PDFs with. On your machine, install Google Chrome or Microsoft Edge. On a server, set
`GOTENBERG_URL`. See [Render emails and PDFs](../build/renderings.md).

## Testing

**A test fails because an email is already in use.**

```text
TestEnvironmentError: Email 'ada@example.com' is already in use
```

The users a test creates stay for the next tests of the run. Give each test its own email.
See [Test your processes](../build/testing.md).

**`cn project test` runs no test: the environment did not come up.**

```text
The test environment did not come up, no test ran (report: /Users/ada/expenses/tests/test-report.json)
  The project did not compile:
```

The lines below the message say why. The project does not compile: fix the errors it lists,
`cn project compile` lists them alone. The installed runtime is not of the version of the
project's `@codenotch/process` package: align them, as in [`cn` refuses to deploy because of
the versions](#creating-and-running-a-project). Or the runtime is not installed: run
`cn runtime install`.

**`cn project test` answers that vitest is not installed.**

```text
vitest is not installed in /Users/ada/expenses: add vitest and @codenotch/sdk to the devDependencies of the project (npm install --save-dev vitest @codenotch/sdk).
```

The tests run with the project's own vitest. A project `cn project new` created has it. In
another project, install both, as in [Test your
processes](../tutorials/test-the-processes.md#before-you-begin).

**`cn project test` fails on a project without tests.**

```text
No test files found, exiting with code 1
```

vitest finds no `*.test.ts` or `*.test.js` file. Add a test, or leave `cn project test` out of
the project's scripts until it has one.

## Email on your machine

**MailDev cannot start because port 1025 is taken.**

```text
Error: listen EADDRINUSE: address already in use :::1025
```

Another program receives email on that port. Start MailDev on another one, such as
`npx maildev@2 --smtp 2525`, and use that port in your email connector.

## VS Code

See [Commands, settings and troubleshooting](../vscode/settings.md).
