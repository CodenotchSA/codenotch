# Automate with CI

A pipeline can run your project's tests on every change, build its package, and install the
package on your organisation's runtime with an API token, or publish it to a package store.
This page shows the commands a pipeline runs, then a GitHub Actions workflow that tests, builds
and installs.

## Before you begin

- A project with tests: see [Test your processes](testing.md).
- To install the package: a runtime run by your organisation, and an API token that acts as an
  administrator, with the scope `tenant:projects:read,write`. See [Deploy your
  project](deploy.md#from-a-script).

## What the pipeline needs

- **Node.js 22.13 or later**, and the CLI: `npm install -g @codenotch/cli`.
- **The project's npm packages**: run `npm install` in the project folder. It installs
  `vitest` and `@codenotch/sdk`, which run the tests, among the `devDependencies` of the
  project. The `.gitignore` of a new project leaves `package-lock.json` out of git, so `npm ci`
  works only once you commit that file.
- **A runtime to run the tests**: `cn runtime install` installs the latest runtime release,
  without asking in a pipeline. `cn project test` does not install it: without a runtime, no
  test runs. It starts the runtime itself, in test mode: the runtime does not need to be
  started, and the tests need no license. The runtime goes in `~/.codenotch`, or in the folder
  `CODENOTCH_PATH` names.

The installed runtime must be of the same version as the `@codenotch/process` package of your
project, or no test runs. When a new release comes out, install the Codenotch packages of that
version in your project, or keep in the folder the runtime of your project's version. See [The
version check](deploy.md#the-version-check).

## Run the tests

```bash
cn project test
```

The command runs the tests with vitest, on the machine of the pipeline, against the project
deployed in the runtime started in test mode. It exits with code 1 when a test fails, a test
file does not load, or no test runs, which stops the pipeline. When the project does not
compile or does not install, no test runs. The full report is in `tests/test-report.json`:
keep it as an artifact of the pipeline, it holds the journal of the latest runs behind each
failed test. `--json` prints a summary of the results on the standard output, and the output of
vitest on the standard error.

## Build the package

```bash
cn project package
```

The command exits with code 1 when the compilation reports an error, and writes the package
to `.codenotch/build.zip`.

## Install the package

Keep the address of your runtime and the API token as secrets of the pipeline, never in the
repository. Here they are the variables `CODENOTCH_URL`, such as `https://codenotch.example.com`,
and `CODENOTCH_TOKEN`. The project installs under the name `expenses`:

```bash
curl --fail-with-body -X POST "$CODENOTCH_URL/project/upload" \
  -H "Authorization: Bearer $CODENOTCH_TOKEN" \
  -F "file=@.codenotch/build.zip" \
  -F "serviceName=expenses"
```

The runtime answers `202 Accepted` and installs the package in the background. To fail the
pipeline when the installation fails, read the state of the project until its last operation
ends:

```bash
for attempt in $(seq 1 60); do
    sleep 5
    state=$(curl -s -H "Authorization: Bearer $CODENOTCH_TOKEN" "$CODENOTCH_URL/expenses/project")
    status=$(echo "$state" | jq -r '.operation.status')
    echo "Installation: $status"
    if [ "$status" = "SUCCEEDED" ]; then exit 0; fi
    if [ "$status" = "FAILED" ]; then echo "$state" | jq '.operation.errors'; exit 1; fi
done
exit 1
```

A package that drops or narrows a table or a column installs on a production runtime only
with the form field `allowDestructiveChanges=true`. See [Changes that remove
data](deploy.md#changes-that-remove-data).

## Publish the package to a package store

Instead of installing the package on one runtime, a pipeline can publish it to a package store,
where every runtime that reads the store finds it. Publish the package the tests ran with:

```bash
cn project publish --package .codenotch/build.zip --to s3://acme-releases/stable
```

Give the store's credentials as secrets of the pipeline, in the variables
`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` for S3, or `AZURE_STORAGE_SAS_TOKEN` for Azure
Blob. A version already published with other content is refused with exit code 1: raise the
version with `cn project bump` for each release. See [Publish to a package
store](deploy.md#publish-to-a-package-store).

## A GitHub Actions workflow

This workflow tests every push and every pull request, and installs the package on the
runtime for each push to `main`. Save it in your repository as
`.github/workflows/codenotch.yml`, and add the secrets `CODENOTCH_URL` and `CODENOTCH_TOKEN`
in the repository's settings.

```yaml
# .github/workflows/codenotch.yml
name: Codenotch
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install -g @codenotch/cli
      - run: cn runtime install
      - run: npm install
      - run: cn project test
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: test-report
          path: tests/test-report.json
      - run: cn project package
      - name: Install on the runtime
        if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        env:
          CODENOTCH_URL: ${{ secrets.CODENOTCH_URL }}
          CODENOTCH_TOKEN: ${{ secrets.CODENOTCH_TOKEN }}
        run: |
          curl --fail-with-body -X POST "$CODENOTCH_URL/project/upload" \
            -H "Authorization: Bearer $CODENOTCH_TOKEN" \
            -F "file=@.codenotch/build.zip" \
            -F "serviceName=expenses"
          for attempt in $(seq 1 60); do
            sleep 5
            state=$(curl -s -H "Authorization: Bearer $CODENOTCH_TOKEN" "$CODENOTCH_URL/expenses/project")
            status=$(echo "$state" | jq -r '.operation.status')
            echo "Installation: $status"
            if [ "$status" = "SUCCEEDED" ]; then exit 0; fi
            if [ "$status" = "FAILED" ]; then echo "$state" | jq '.operation.errors'; exit 1; fi
          done
          exit 1
```

The workflow installs the runtime at each run. To save the download, cache the folder
`~/.codenotch` between runs: `cn runtime install` then downloads only a newer release.

## Next steps

- [Deploy your project](deploy.md): the other ways to install a package, and the uri.
- [API tokens](../platform-api/api-tokens.md): create the pipeline's token and limit it.
- [Install and manage projects](../portal/projects.md): follow the installation in the portal.
