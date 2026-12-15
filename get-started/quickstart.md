# Quickstart: your first project

In this quickstart you create a Codenotch project, run it on your machine, write a process
and call it from your app. It takes about ten minutes, and you finish with a page that greets
you by name.

## Before you begin

- [Install the tools](install.md): the `cn` command and the local runtime, with your
  developer license installed.

## Step 1: Create a project

```bash
cn project new -t default -p hello
cd hello
```

`-t default` starts from the empty project template, and `-p hello` creates it in a new
folder named `hello`. The folder must not exist yet, or be empty: only the folders of your tools,
`.git`, `.claude`, `.vscode`, `.github` and `.idea`, may already be there. The CLI writes seven files
and installs the project's npm packages:

```text
✓ 7 file(s) written from the 'default' template

Installing dependencies...
...
✓ Dependencies installed

Your new Codenotch project is ready at:
/Users/ada/hello

You can now execute:
cd '/Users/ada/hello'
cn project start
```

The project is named after its folder: its name is `hello`, and its address on the runtime is
`/hello`. To choose them, give `--name`: the address derives from the name. `--uid` and
`--lang` give the uid and the languages of the project, and `-y` asks nothing: see
[Create and run](../cli/project.md#create-and-run).

## Step 2: Run it

```bash
cn project start
```

The CLI compiles the project, deploys it to the local runtime and opens it in your browser:

```text
Building project "hello"...
...
✓ Compilation complete
Deploying project "hello" to runtime...
hello is ready!
Project "hello" is now running.
```

Your browser shows the app at `http://127.0.0.1:5005/hello/`. It displays the environment
the runtime gave it: the runtime's address, the project's name, the app's manifest, the
languages and, when someone is signed in, the user.

## Step 3: Write a process

A process is the server-side logic of your project. Create the file
`processes/greet.process.ts`:

```ts
// processes/greet.process.ts
import { process } from '@codenotch/process';

export const greet = process({
    id: 'Greet',
    description: 'Greets someone by name',
    auth: { scope: 'public' },
    run: async (ctx, input: { name: string }): Promise<{ message: string }> => {
        ctx.log.info('greeting', { name: input.name });
        return { message: `Hello, ${input.name}!` };
    },
});
```

- `id` identifies the process in the project.
- The process lists no `trigger`: it is started by its id, the way your app and the terminal
  start it below. See [Start a process by its
  id](../build/processes/triggers.md#start-a-process-by-its-id).
- `auth` says who may start it: `public` means anyone, even without signing in.
- `run` receives `ctx`, the toolbox of the run, and the `input` the caller sends. What it
  returns is the output of the run.
- `ctx.log.info` writes a line to the runtime's console.

## Step 4: Call the process from your app

Replace the content of `apps/index.tsx`:

```tsx
// apps/index.tsx
import React, { useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { greet } from '../processes/greet.process';

const index: React.FC<{}> = () => {
    const cn = useCodenotch();
    const [name, setName] = useState('');
    const [message, setMessage] = useState('');

    const sayHello = async () => {
        const result = await cn.startProcess(greet, { name });
        setMessage(result.isError ? result.errorMessage : result.output.message);
    };

    return <main>
        <h1>Hello Codenotch</h1>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
        <button onClick={sayHello}>Say hello</button>
        <p>{message}</p>
    </main>;
};

export default index;
```

The app imports the process to get a typed handle on it: `startProcess` knows that `greet`
takes a `name` and returns a `message`. The code of the process never reaches the browser:
it runs on the runtime. `startProcess` starts a run and waits for its output.

## Step 5: Deploy your changes

```bash
cn project refresh
```

`refresh` compiles the project again and sends the changes to the runtime. Unlike `cn project
start`, it does not open the app in your browser: run `start` to deploy and open the app, and
`refresh` after each change, while the page is already open. Reload the page in your browser,
type your name and click **Say hello**: the page shows `Hello, Ada!`.

## Step 6: Run the process from the terminal

You can start a process by its id from the terminal too, with its input as JSON. In
PowerShell, the double quotes inside an argument do not always reach `cn`: pipe the JSON to
the command, and give `-` in its place. See [JSON arguments](../cli/README.md#json-arguments).

```bash
# bash, zsh
cn project run Greet '{"name":"Grace"}'
```

```powershell
# PowerShell
'{"name":"Grace"}' | cn project run Greet -
```

```text
→ 'Greet' started, instance 719a4974-bc5f-49da-bd74-2f65997d4d54
✓ 'Greet' ended in SUCCESS
{
  "message": "Hello, Grace!"
}
```

To see the line your process logged, read the runtime's console:

```bash
cn runtime logs
```

## Step 7: See your runs in the portal

Every runtime has an administration portal. Open it:

```bash
cn portal
```

The local runtime signs you in without a password: on the sign-in page, choose
**admin@example.com** to sign in as the administrator. Open **Monitoring**: each run of `Greet` is
there, with its input, its output and each step it took.

## Keep working: the edit loop

`cn project start` deploys once and returns: nothing watches your files. While you change the
app, keep its development server running in a terminal:

```bash
npm run dev
```

It runs `cn react dev` and opens the app at `http://localhost:5173/`. Each time you save a file
of the app, the page reloads by itself.

The app still calls the processes and tables deployed on the runtime. After you change a
process, a table, an activity or `manifest.json`, deploy again with `cn project refresh`.

Under the development server, nobody is signed in: only `public` processes and tables answer,
such as `Greet`. To try the app as a signed-in user, open it from the runtime, at
`http://127.0.0.1:5005/hello/`, after `cn project refresh`.

To keep the types of `generated/` up to date in your editor, run `cn watch` in another
terminal. It deploys nothing. See [Work on an app with hot
reload](../build/apps/README.md#work-on-an-app-with-hot-reload) for the details.

## What you did

- You created a project and deployed it to your local runtime.
- You wrote a process, and started it from a React app and from the terminal.
- You saw the runs in the portal.

## Next steps

- [Tour of a project](project-tour.md): what each file of your project is for.
- [Explore the playground](playground.md): one working example for each feature.
- [Tutorial](../tutorials/README.md): build a complete expense approval app.
