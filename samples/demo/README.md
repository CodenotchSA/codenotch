# Codenotch Demo

The features of the platform: a process for each, and a page of the app to try it and read its code.
The app opens at `/demo/`; `apps/catalog.ts` is the list of what it shows.

It installs on any development host with nothing to configure. The PDFs are printed by the Edge or the
Chrome of the host's machine.

What needs a connector fails when it runs, until a connector is added in the portal and bound to its
parameter. Until then the menu marks its page, and the page says what to bind. On a development
host, **Set up mock providers**, in the parameters of the project or when installing it, binds a
mock to `payments`, `recipes`, `bucket` and `passKey`, one of each kind shared by every project:

| Parameter | Kind | What to bind |
| --- | --- | --- |
| `payments` | Payment | A mock, which takes no money, or an account at Stripe or PayPal |
| `rates` | HTTP API | The base URL `https://api.frankfurter.dev/v1`, without an account |
| `recipes` | Git repository | A mock, or a repository and its branch `main` |
| `bucket` | Object storage | A mock, which is a folder of the host, or an S3 bucket or an Azure Blob container |
| `passKey` | Signing key | A mock, or what `openssl ecparam -name prime256v1 -genkey -noout` writes |
| `sorter` | Command | The full path of the system's `sort`: `/usr/bin/sort`, or `C:\Windows\System32\sort.exe` |
| `mail` | Email | An SMTP server; Mailpit only catches the emails, on `localhost`, port `1025` |
| `reader` | LLM | The key of a provider, or the address of a model on your machine |
| `reviews` | Decision model | The key of a TypeSafe account |
| `supplier` | File transfer | An SFTP server |
| `texts` | SMS | A Twilio account |
| `team` | Chat | A channel of Slack, Microsoft Teams or Telegram; only Slack starts `AnswerTeam` |
| `crm` | Database | A database with the tables of `external/crm.db-schema.xml` |

It asks for one permission, `users.read`, which is optional: the Users page says so when it was not
granted. The pages that ask who you are have a link to sign in: on a development host,
`admin@example.com` holds the roles, and `user@example.com` is a customer without any.

The pages on data share the rows of a small coffee shop, in `data/coffee-shop.ts`: the
`SeedCoffeeShop` process puts them back each time the project is installed.

## Run it

It needs Node, the `cn` command of `@codenotch/cli` at the version of the `@codenotch` packages in
`package.json`, and a local runtime: `cn runtime install` downloads one and `cn runtime start` runs
it. The runtime answers a deployed project once a license is installed, in the portal under
Configuration > License. Then, in this folder:

```bash
npm install
cn project start
```

`cn project start` compiles the project, deploys it to the running runtime and opens its app.

## Test it

```bash
cn project test
```

`tests/` drives the processes in a throwaway environment: the waits are crossed by moving the clock.

The pages are tested in a browser with Playwright, on the deployed project (`playwright.config.ts`:
the `*.spec.ts` files of `playwright/`, against the address in `CODENOTCH_PROJECT_URL`). They sign
in through the dev login of the runtime, as `admin@example.com`. Before them, a setup binds
`payments`, `bucket`, `recipes` and `passKey` to the mocks of the runtime with the `cn` of the PATH,
as **Set up mock providers** does. The pages of the other connectors are tested while their
parameter is bound to none, and skipped once it is bound: they would reach a real provider. Once the project is deployed, with
the address of the runtime (`cn runtime info` gives it):

```bash
npx playwright install chromium
CODENOTCH_PROJECT_URL=http://localhost:5105/demo/ npm run test:playwright
```

## Add a feature

1. `processes/<feature>.process.ts`: one feature, short, commented where a reader would wonder, with
   lines of 110 characters at most, the width the page shows. What needs an npm package goes to an
   `activities/<name>.activity.ts` the process calls.
2. `apps/pages/<Feature>.tsx`: what there is to try.
3. An entry in `apps/catalog.ts`: one line on the feature, the process and the files to show, and the
   tags the search of the menu finds it by. A section of a JSON file is shown from
   `apps/lib/excerpts.ts`, since the build of an app leaves the JSON files out.
4. A test when the process does more than one thing.
