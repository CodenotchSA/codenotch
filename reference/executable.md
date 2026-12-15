# The `codenotch` executable

The command line of the Codenotch runtime's executable: running the runtime and its options,
the `license inspect` and `test-host` commands, and the exit codes. The executable is
`codenotch`, or `codenotch.exe` on Windows; in the container image it is the entry point, so
the arguments of `docker run` go to it.

## Synopsis

```text
codenotch [--config <path>] [--data <path>]
codenotch license inspect <file|token> [--installation <id>] [--trust-keys <jwks>]
codenotch test-host [--project <path>] [--skip-version-check]
codenotch --version
codenotch --help
```

| Command | What it does |
| --- | --- |
| `codenotch` | Runs the runtime |
| `codenotch license inspect` | Checks a license and prints what it states |
| `codenotch test-host` | Serves a project's test environment to `cn project test` |
| `codenotch --version` | Prints the version, such as `1.2.2+e09cb971b91f262f104d64b920a14d08b1fed79a`, and exits |
| `codenotch --help` | Prints the commands and their options, and exits. Also `-h` and `codenotch help` |

## Run the runtime

Without a command, `codenotch` runs the runtime, configured by environment variables: see
[Configuration variables](configuration.md). It runs until it receives a stop signal, such as
Ctrl+C, then stops gracefully: see [Start, stop and
update](../operate/maintenance.md#start-and-stop).

| Option | What it does |
| --- | --- |
| `-c`, `--config <path>` | The configuration file to read, instead of `.env` next to the executable. The file must exist. Without the option, a missing `.env` is not an error |
| `-d`, `--data <path>` | The folder that holds the runtime's `data` folder, for the SQLite database and the local files. Wins over `DATA_PATH`. Default: the executable's folder |

```bash
./codenotch --config /etc/codenotch/runtime.env --data /var/lib/codenotch
```

## `license inspect`

```bash
codenotch license inspect <file|token>
```

Checks a license against the keys built into this executable, and prints its status and what
it states. `<file|token>` is the path of a license file, or the license's text. A license
pinned to a version is checked against the version of this executable: run the command from
the executable of a new version to know whether your license covers it.

| Option | What it does |
| --- | --- |
| `--installation <id>` | Also checks that the license is bound to this installation id, the one the portal's License page shows |
| `--trust-keys <jwks>` | Also trusts the public keys of this JWK set file, to check a license signed with a key the executable does not carry yet. For license issuers: a running runtime only trusts the keys built into it |

The output has one line per fact:

| Line | Content |
| --- | --- |
| `Status` | `valid`, `expiringSoon` (within 30 days), `inGrace`, `expired` or `invalid`, with the reason |
| `License id`, `Licensee`, `Kind` | The license's identity and kind: `production` or `developer` |
| `Issued`, `Valid from`, `Expires` | Its dates, the grace period in days and its end |
| `Installation` | The installation it is bound to, or `any` |
| `Version` | The version it covers, such as `1.2.x`, or `any` |
| `Requires` | For a developer license: the development runtime it needs |
| `Partner`, `Vendor` | Who sold it, when it is not Codenotch |
| `Key id`, `Online`, `Schema`, `Entitlements` | The signing key, whether the license is checked online, its format and what it grants |
| `Rejected` | Instead of the lines above, for a text that is not a valid license: the reason |

| `Rejected` | Means |
| --- | --- |
| `malformed` | The text is not a license |
| `unknownKey` | The license was signed with a key this executable does not trust; a newer version may |
| `unsupportedAlgorithm` | The license uses a signature algorithm the runtime does not accept |
| `badSignature` | The signature does not verify: the text was altered or cut |
| `wrongIssuer`, `wrongAudience` | The license was not issued by Codenotch, or not for a Codenotch runtime |
| `missingClaim` | The license lacks a required field |
| `unsupportedSchema` | The license is newer than this executable understands: update the runtime |
| `notYetValid` | The license is not valid yet |
| `installationMismatch` | The license is bound to another installation than `--installation` |
| `versionMismatch` | The license covers another version of the runtime |
| `onlineRequired`, `onlineUnsupported` | The license and its signing key disagree on online checking |

See [License](../operate/license.md).

## `test-host`

```bash
codenotch test-host --project <path>
```

Starts a temporary runtime in test mode, installs a compiled project into it, and serves it on
a local port to the tests that drive it. It prints one JSON line with its address once ready,
and stops, removing the environment, when its standard input closes. `cn project test`
compiles your project, runs this command and runs your tests against it: run your tests with
`cn project test`, never with this command alone. See [Test your
processes](../build/testing.md).

| Option | What it does |
| --- | --- |
| `-p`, `--project <path>` | The compiled project to install. Default: the current folder |
| `--skip-version-check` | Accepts a test client of another version than the executable's |

## Exit codes

| Command | `0` | `1` |
| --- | --- | --- |
| `codenotch` | The runtime stopped normally | — |
| `codenotch license inspect` | The license is valid, or expires within 30 days | Any other status, the grace period included; a missing argument; a file that cannot be read |
| `codenotch test-host` | The environment stopped normally | The project could not be installed, such as `No manifest.json in <path>` |
| `codenotch --version`, `--help` | Always | — |
| An unknown command | — | Always: it prints `Unknown command '<name>'.` and the usage |

A runtime that cannot start, because of a configuration problem or a production check, prints
the reason and exits with a code other than `0`.
