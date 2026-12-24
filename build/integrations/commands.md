# Run a program of the runtime's machine through a connector

A `command` connector runs a program installed on the machine of the runtime: a converter, a
command-line tool of your company, a script. The administrator of each runtime names the
program and the arguments it always gets; your process starts it with `ctx.command().run()` and
reads what it printed. This page shows how to declare the connector, register the program, run
it, and test the process.

> [!WARNING]
> The program is not sandboxed. It runs with the rights of the runtime's own user account: it
> reads and writes the files the runtime can, and reaches the network the runtime can. The
> connector decides which program a project starts and with which arguments, not what the
> program does afterwards. Register only programs you trust.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- The program must be installed on every machine or container that runs the runtime.

## Step 1: Declare the connector

In `manifest.json`, add a `command` connector parameter:

```json
    "parameters": [
        { "name": "converter", "type": "connector", "kind": "command", "description": "Converts Markdown to HTML: reads Markdown on its input, prints HTML." }
    ],
```

What the program expects and what it prints is an agreement between you and the
administrator: say it in the description.

## Step 2: Register the program

An administrator registers the program on the portal's **Connectors** page, with the provider
**Program on this host**, and binds the project's parameter to it. The entry takes these
settings:

| Setting | What it says |
| --- | --- |
| **Executable** (`executable`) | The full path of the program, such as `/usr/bin/pandoc` or `C:\Program Files\Pandoc\pandoc.exe`. Required. A bare name such as `pandoc` is refused |
| **Arguments** (`arguments`) | The arguments every run gets, one per line, sent first |
| **Allow additional arguments** (`allowArguments`) | Off by default. When on, the arguments your process passes are sent after the entry's own. See [Let the process add arguments](#let-the-process-add-arguments) |
| **Timeout (seconds)** (`timeoutSeconds`) | How long a run may last, from 1 to 3600. 60 by default. A program still running after it is stopped |
| **Environment variables** (`environment`) | Under **Advanced options**: the variables the program gets. See [What the program receives](#what-the-program-receives) |
| **Working directory** (`workingDirectory`) | Under **Advanced options**: the full path of the folder the program starts in. Empty: a new empty folder for each run, removed after it |

On your machine, you can register and bind from the terminal:

```bash
cn runtime params set pandoc --type connector --connector '{"kind":"command","provider":"local","settings":{"executable":"/usr/bin/pandoc","arguments":"--from=markdown\n--to=html"}}'
cn project params set converter --ref pandoc
cn runtime params test pandoc
```

In the JSON, `\n` separates two arguments. The test checks that the file exists. It does not
run the program.

## Step 3: Run the program

```ts
// processes/render-article.process.ts
import { api, process, ProcessError } from '@codenotch/process';

export const renderArticle = process({
    id: 'RenderArticle',
    auth: { scope: 'internal' },
    trigger: api.post('/articles/render'),
    run: async (ctx, input: { markdown: string }): Promise<{ html: string }> => {
        const converted = await ctx.command('converter').run([], { stdin: input.markdown });
        if (!converted.ok) {
            throw new ProcessError('converter.failed', { status: 502, message: converted.stderr.trim() });
        }
        return { html: converted.stdout };
    },
});
```

`ctx.command()` without a name uses the project's only `command` connector. The rules of a
run:

- **`run(args?, options?)` waits until the program ends.** `args` is an array of strings.
  `options.stdin` is a text the program reads on its standard input, sent as UTF-8.
- **The answer has `exitCode`, `ok`, `stdout`, `stderr` and `json()`.** `ok` is `true` for the
  exit code `0`. `stdout` and `stderr` are what the program printed, read as UTF-8 text.
  `json()` parses `stdout` as JSON.
- **An exit code other than `0` is returned, not thrown.** Check `ok` or `exitCode`.
- **A run is tried once.** A program stopped halfway may have written something already, so
  the runtime never starts it a second time by itself. When a second run does no harm, pass a
  retry policy: `run(args, { retry: { attempts: 3, backoff: 'PT10S' } })`.
- **The run is recorded in the run's journal**: the arguments and the input your process
  passed, and both outputs. Never pass a secret as an argument or as input: the administrator
  gives it to the program as an environment variable.

## Let the process add arguments

By default the program gets the entry's arguments and nothing else: a run that passes any
argument fails with `command.invalid`. With **Allow additional arguments** on, the arguments
of your process are sent after the entry's:

```ts
// The entry's arguments are "--from=markdown": the process chooses the output format.
const converted = await ctx.command('converter').run(['--to=' + input.format], { stdin: input.markdown });
```

- **Each argument reaches the program whole.** The runtime starts the program directly, not
  through a shell: a space, a quote, `;`, `*` or `$HOME` in an argument is text, never a
  command.
- **Every argument is a string.** Convert a number with `String()`.

> [!WARNING]
> With additional arguments, the project decides what the program does within what the program
> allows: an option that names an output file writes that file. When the executable is a shell
> or an interpreter, such as `bash`, `cmd.exe` or `python`, or a `.bat` or `.cmd` file, the
> project can run any command on the machine. The portal shows this warning beside the
> setting.

## What the program receives

- **Its environment variables** are the entry's **Environment variables** and the few the
  system needs to find and run programs: `PATH`, the temporary folder, the home folder, the
  locale and, on Windows, `SystemRoot`, `PATHEXT` and `ComSpec`. The runtime's other
  variables, such as its database password, are not passed.
- **A variable's value** is typed in, or taken from a tenant parameter with **Use a tenant
  parameter**. A value from a secret tenant parameter shows nowhere in the portal, and is
  masked in the logs and wherever the portal shows a run, also when the program prints it.
- **Its working directory** is the entry's, or a new empty folder that the runtime removes
  when the run ends, with the files the program left in it.
- **Its standard input** is `options.stdin`, or empty.

## Limits

| Limit | Value | Past it |
| --- | --- | --- |
| Duration of a run | The entry's timeout, 60 seconds by default | The program and the programs it started are stopped. The call fails with `command.timeout` |
| What the program prints, `stdout` and `stderr` together | 8 MB | The program is stopped. The call fails with `command.outputTooLarge` |

Keep large results out of the outputs: have the program write a file, and print its path.

## When a call fails

| Code | Means |
| --- | --- |
| `command.invalid` | The run passes arguments and the entry does not allow them, or `args` is not an array of strings, or `stdin` is not a string |
| `command.failed` | The program does not exist on the machine, or could not be started |
| `command.timeout` | The program ran longer than the entry's timeout |
| `command.outputTooLarge` | The program printed more than 8 MB |
| `connector.notBound`, `connector.misconfigured` | The connector is not bound, or its entry is wrong, such as an executable that is not a full path. See [Connectors](README.md#when-a-call-fails) |

## Test the process

In a process test, a `command` connector starts no program: it refuses every run until the
test mocks it. The mock's `run` receives the arguments and the input of the process, and
answers `{ exitCode, stdout, stderr }`. The exit code is `0` when left out, and an object as
`stdout` is printed as JSON:

```ts
// tests/render-article.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('the article is rendered by the converter', async ({ env }) => {
    env.command('converter').mock({
        run: (args, { stdin }) => ({ stdout: `<p>${stdin}</p>` }),
    });
    const editor = await env.user();

    const run = await env.start('RenderArticle', { input: { markdown: 'Hello' }, user: editor });

    expect(run.output).toEqual({ html: '<p>Hello</p>' });
});
```

See [Test your processes](../testing.md).

## Next steps

- [Connectors](README.md): the other kinds of connector.
- [Call an HTTP API through a connector](http-apis.md): when the tool is a service, not a
  program.
- [Connectors, parameters and hosted files](../../portal/connectors.md): how an administrator
  registers and binds connectors.
