# Run tests

The tests of your project appear in the Testing view of VS Code. This page shows how to run all
of them, a file or a single test, how to read the results and the history of your runs, and how
the extension writes a new test for you.

## Before you begin

- [Install the extension and open a project](README.md).
- How to write a test: [Test your processes](../build/testing.md).

## Find your tests

Open the **Testing** view: the beaker icon of the activity bar. It lists every `*.test.ts` file
of the project that imports `@codenotch/sdk/testing`, and each `test()` the file declares.
The list follows your files as you save them.

## Run tests

| To run… | Do this |
| --- | --- |
| Every test | The run button at the top of the Testing view, **Run Tests** in the **…** menu of the Project view, or **Codenotch: Run Tests** |
| One file | The run button of its row in the Testing view, **Run all tests in file** above its import, or **Codenotch: Run Test File** |
| One test | The run icon next to it in the gutter, **Run test** above it, or **Codenotch: Run Test** with the cursor in the test |

The extension runs `cn project test` on the file or the test you chose. When you select several
tests of one file in the Testing view, the whole file runs. When you select tests of several
files, every test runs.

Before a run, the extension saves your open files, because the CLI compiles the project from
disk. It also checks that the local runtime is installed: `cn project test` starts it in test
mode, so it does not need to be running. When it is missing, the extension says "The Codenotch
runtime is not installed." Click **Install**, then run the tests again.

Only one run goes at a time. To stop it, click the stop button of the Test Results panel, or
**Running…** above the test, or run **Codenotch: Stop Test Run**.

## Read the results

The Testing view and the gutter show the result of each test. A failure also shows in the
editor, at the line that failed, with its message. The Test Results panel shows what the CLI
and vitest printed during the run. What fails outside any test shows in a message: "The test
environment did not come up: …" when the project does not compile or install, so that no test
ran, and "The run failed outside the tests: …" for a test file that does not load.

Above each test, next to **Run test**, you get:

- its last result and its history, such as `Passed in 26 ms · 10 runs · 9 passed · 1 failed`,
  or the message of its last failure. Click it to see the history of your runs;
- the process the test starts first, such as `CreateNote`. Click it to open the process.

## Look back at past runs

Each test remembers its past runs, on your machine only: VS Code keeps them with the workspace,
not in a file of the project, so there is nothing to commit. The Testing view shows the counts
next to each test.

**Codenotch: Show Test Run History** opens a page with your latest runs, each with its outcome
(`Passed`, `Failed`, `Stopped` or `No result`), what ran, the counts, the duration and when it
ran, and the recent results of each test. **Codenotch: Clear Test History…** forgets them all,
once you confirm.

## Write a test

**Create Unit Test...**, above a process such as `export const createNote = process({ … })`,
writes a test that starts the process by its id and checks that the run succeeds. The test goes
in the `tests/` folder, in a file named after the process file: `tests/create-note.test.ts` for
`processes/create-note.process.ts`. When that file exists already, the test is added to it. The
`id` of the process must be written as a plain text, such as `id: 'CreateNote'`.

Once the process has its test, the link reads **Go to Unit Test** and opens it.

**New Test…** creates `tests/<name>.test.ts`, with one test that starts the process of
`processes/<name>.process.ts` and checks that the run succeeds. When a process file is open,
the extension proposes its name. **New Test…** is also the **Test file** choice of the **+** of
**Back End** in the Sources view.

Each new test starts the process with an empty input, `{ input: {} }`: give it the input the
process needs. See [Testing API](../reference/testing-api.md).

### Activities

**Create Unit Test...**, above an exported activity such as `export const fingerprint =
activity(…)`, writes a Jest spec next to it: `fingerprint.activity.spec.ts` for
`fingerprint.activity.ts`. The spec calls the activity as a plain function, with a fake `io`,
without the runtime.

Jest runs these specs, not `cn project test`, so they do not appear in the Testing view. A
project created from the `default` template has no Jest. The extension says so when it writes
the spec: install `jest`, `@jest/globals` and `ts-jest` as development dependencies, with a
`jest.config.mjs` that matches `**/*.spec.ts`. A project created from the `playground` template
has both: copy its `jest.config.mjs` and its `test:unit` script, which runs Jest in ESM mode.

## Next steps

- [Test your processes](../build/testing.md): what a test can check, and how.
- [Testing API](../reference/testing-api.md): every function of `@codenotch/sdk/testing`.
- [Automate with CI](../build/ci.md): run the same tests on every change.
