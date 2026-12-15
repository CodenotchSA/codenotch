# Read and write files in a Git repository

A `git` connector reads the files of a Git repository at any version and writes them as
commits: pages, templates, contracts, any content that people and other tools also work on. The
administrator of each runtime gives the repository's address and its credential; your process
names files. This page shows how to declare the connector, register the repository, read and
commit files, and handle a file someone else changed in the meantime.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- The runtime needs `git`, and `ssh` for an SSH address. The container image has both. A
  runtime started from the `codenotch` executable uses the ones on the `PATH` of its machine.

## Step 1: Declare the connector

In `manifest.json`, add a `git` connector parameter:

```json
    "parameters": [
        { "name": "content", "type": "connector", "kind": "git", "description": "The pages of the public website." }
    ],
```

## Step 2: Register the repository

An administrator registers the repository on the portal's **Connectors** page, with the
provider **Git repository**, and binds the project's parameter to it. The entry takes these
settings:

| Setting | What it says |
| --- | --- |
| **Repository** (`url`) | `https://…`, `ssh://…`, `user@host:path`, or the full path of a bare repository on the runtime's machine. Required |
| **Branch** (`branch`) | The branch your code reads and commits to. Empty: the repository's default branch |
| **Authentication** (`auth`) | `none`, `token` (an access token and its **User name**, over HTTPS) or `sshKey` (a **Private key** in OpenSSH form, without a passphrase, over SSH) |
| **Committer name**, **Committer email** (`committerName`, `committerEmail`) | The identity every commit made through the connector carries as its committer. Required |
| **Hide author emails** (`hideAuthorEmail`) | Under **Advanced options**: commits record the committer's email in place of the author's |

On your machine, you can register and bind from the terminal:

```bash
cn runtime params set website-repo --type connector --connector '{"kind":"git","provider":"generic","settings":{"url":"https://git.example.com/team/website.git","branch":"main","auth":"token","committerName":"Codenotch","committerEmail":"codenotch@example.com"}}' --secrets '{"token":"<token>"}'
cn project params set content --ref website-repo
cn runtime params test website-repo
```

`<token>` is an access token of the Git server. The test reaches the repository and reads the
tip of the branch: it does not prove that the credential may write.

To try the process without a Git server, a development runtime offers the provider **Mock Git
repository (dev only)**, which takes no setting. Each entry gets a bare repository of its own in
the runtime's data folder, made by the first call, on the branch `main`; every commit carries
the committer `Codenotch <codenotch@localhost>`. The commits survive a restart, and **Test**
gives the repository's path: clone it to look at the files. Production runtimes do not have this
provider.

What the administrator must know:

- **One credential pushes every commit.** Give it write access to this repository and nothing
  else, such as a deploy key or a token limited to the repository. The rights of the author of
  a commit on the Git server are not checked.
- **An author's email stays in the history of the repository**, which cannot be rewritten
  afterwards. Turn on **Hide author emails** when the repository is public or the emails must
  not leave the organisation.
- **A repository on the runtime's machine must be bare** (`git init --bare`). Creating it is
  yours to do.
- **Each runtime keeps a copy of the repository** in its data folder, made by the first call
  that needs it. A copy that no call used for 30 days is deleted, and made again by the next
  call.
- **Over SSH**, the server's host key is recorded at the first contact, and a different one is
  refused afterwards.

## Step 3: Read files

```ts
// processes/read-page.process.ts
import { api, process } from '@codenotch/process';

export const readPage = process({
    id: 'ReadPage',
    auth: { scope: 'internal' },
    trigger: api.get('/pages/{name}'),
    run: async (ctx, input: { name: string }) => {
        const repo = ctx.git('content');
        const path = `pages/${input.name}.md`;
        const page = await repo.read(path);
        const history = await repo.log(path, { limit: 10 });
        return {
            body: page.body,
            version: page.commit,
            history: history.map(entry => ({ author: entry.author.name, date: entry.date.toISOString(), message: entry.message })),
        };
    },
});
```

`ctx.git()` without a name uses the project's only `git` connector. The calls of the handle:

| Call | Answers |
| --- | --- |
| `read(path, { ref?, binary? })` | `{ body, commit }`: the file's content, and the commit it was read at |
| `list(folder?, { ref? })` | `{ commit, items }`: the entries of a folder, the root by default, each with `name`, `path`, `isDirectory` and `size`. Not recursive |
| `log(path?, { limit?, ref? })` | The commits that touched the path, or the whole branch, newest first: `commit`, `author`, `date` and `message`. 20 by default, 200 at most |
| `diff(from, to)` | The files that differ between two versions: `{ path, status }`, the status being `added`, `modified` or `deleted` |
| `changes({ since, paths })` | The commits that touched these paths after `since`, newest first, each with its `path`. Empty when nothing changed |
| `commit({ message, files, author?, base? })` | `{ commit }`: writes files as one commit on the branch. See [Step 4](#step-4-commit-files) |

- **A version is a commit id**, a plain string. `read` and `list` answer the one they read,
  `commit` the one it made. `ref` takes a commit id, a branch or a tag; without it, a call reads
  the tip of the connector's branch.
- **A file is text or bytes.** `read` answers UTF-8 text; pass `{ binary: true }` to read
  bytes, as a `Uint8Array`. Reading a binary file as text fails with `git.binaryContent`.
- **Every call is recorded in the run's journal**, its answer included. A file read, and the
  files of one commit together, are limited to 8 MB.

## Step 4: Commit files

A commit writes one or more files, `{ path, body }` with a body of text or bytes, and removes
others, `{ path, delete: true }`. Give it the version the person read as `base`: when one of the
commit's files changed since, the commit fails with `git.conflict` and writes nothing.

```ts
// processes/save-page.process.ts
import { api, process, ProcessError } from '@codenotch/process';

export const savePage = process({
    id: 'SavePage',
    auth: { scope: 'internal', roles: ['Manager'] },
    trigger: api.put('/pages/{name}'),
    run: async (ctx, input: { name: string; body: string; version: string }) => {
        const repo = ctx.git('content');
        const path = `pages/${input.name}.md`;
        try {
            const { commit } = await repo.commit({
                message: `Update the page ${input.name}`,
                files: [{ path, body: input.body }],
                base: input.version,
            });
            return { saved: true, version: commit };
        } catch (error) {
            if (!(error instanceof ProcessError) || error.code !== 'git.conflict') {
                throw error;
            }
            const changes = await repo.changes({ since: input.version, paths: [path] });
            return { saved: false, changedBy: changes[0]?.author.name ?? null };
        }
    },
});
```

- **Without `base`, a commit overwrites**: the last writer wins.
- **`base` looks at the files of the commit only**, and compares their content: a change to
  another file never refuses the commit, and neither does a file that already holds what you
  write.
- **Only `base` is safe** against a change that lands between your check and your commit, and
  against several runs that commit at the same time. `changes` alone tells the person early.
- **After a conflict**, merge, ask the person, or commit again with the newest commit of
  `changes` as the new `base`.
- **A commit that changes nothing makes no commit**: it answers the branch's current commit.
- **The author is the user who started the run**, with their name and email. A run that no
  person started, such as one started by a signal or a timer, names its author with
  `author: { name, email }`; without one, the commit carries the connector's identity. The
  committer is always the connector's identity.

## When a call fails

| Code | Means |
| --- | --- |
| `git.invalid` | The call is wrong: a path that leaves the repository, an unknown `base`, a commit without a file |
| `git.notFound` | The file or the version does not exist |
| `git.conflict` | A file of the commit changed since its `base` |
| `git.binaryContent` | A binary file read as text |
| `git.tooLarge` | A file, or the files of a commit, over 8 MB |
| `git.failed` | Git reported an error: an unreachable repository, a refused credential, a push the server rejected |

A call that gets no answer in time is tried again under its retry policy; an error that Git
reports is not.

## Test the process

In a process test, the connector is bound to a repository kept in memory, with the same rules:
commits, versions, `base` and `changes` work without a mock. To decide the answers yourself,
mock the handle, such as
`env.git('content').mock({ read: () => ({ body: '# Home', commit: 'a'.repeat(40) }) })`. See
[Test your processes](../testing.md).

## Next steps

- [Connectors](README.md): the other kinds of connector.
- [Routes](../project-api/routes.md): give your apps the routes that read and save the files.
- [Connectors, parameters and hosted files](../../portal/connectors.md): how an administrator
  registers and binds connectors.
