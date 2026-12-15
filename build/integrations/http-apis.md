# Call an HTTP API through a connector

An `http` connector reaches an HTTP API whose address and credential the administrator of each
runtime keeps: a ticket tracker, an ERP, a partner's API. Your process calls paths under that
address with `ctx.http().fetch()`, and the credential never reaches your code. This page shows
how to declare the connector, register the API, call it, and test the process.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- [Call an HTTP API](../processes/http-calls.md): `ctx.http().fetch()` takes the options of
  `ctx.fetch` and gives the same answer.

## Step 1: Declare the connector

In `manifest.json`, add an `http` connector parameter:

```json
    "parameters": [
        { "name": "tracker", "type": "connector", "kind": "http", "description": "The issue tracker of the support team." }
    ],
```

## Step 2: Register the API

An administrator registers the API on the portal's **Connectors** page, with the provider
**HTTP API**, and binds the project's parameter to it. The entry takes these settings:

| Setting | What it says |
| --- | --- |
| **Base URL** (`baseUrl`) | The address every path is relative to, such as `https://tracker.example.com/api/v2`. Required |
| **Authentication** (`auth`) | `none`, `basic`, `bearer` or `oauth2`. See [Authentication](#authentication) |
| **Test path** (`testPath`) | A path the **Test** button reads with `GET`, expecting a `2xx` answer. Without it, the test only checks that the address answers |
| **Default headers** (`defaultHeaders`) | Under **Advanced options**: headers every call carries. See [Default headers](#default-headers) |

The base URL is the administrator's choice: it may be an address of a private network, which
`ctx.fetch` refuses on a production runtime.

On your machine, you can register and bind from the terminal:

```bash
cn runtime params set tracker-api --type connector --connector '{"kind":"http","provider":"generic","settings":{"baseUrl":"https://tracker.example.com/api/v2","auth":"bearer","testPath":"/me"}}' --secrets '{"token":"<token>"}'
cn project params set tracker --ref tracker-api
cn runtime params test tracker-api
```

`<token>` is the API's access token. Give a test path that needs the credential, so that the
test proves the credential too.

## Step 3: Call the API

```ts
// processes/create-issue.process.ts
import { api, process, ProcessError } from '@codenotch/process';

export const createIssue = process({
    id: 'CreateIssue',
    auth: { scope: 'internal' },
    trigger: api.post('/issues'),
    run: async (ctx, input: { title: string; description: string }): Promise<{ issueId: string; status: string }> => {
        const tracker = ctx.http('tracker');
        const created = await tracker.fetch<{ id: string }>('/issues', {
            method: 'POST',
            body: { title: input.title, description: input.description },
            idempotencyKey: true,
        });
        if (!created.ok) {
            throw new ProcessError('tracker.refused', { status: 502, message: `The tracker answered ${created.status}.` });
        }
        const issueId = created.json().id;
        const issue = await tracker.fetch<{ status: string }>(`/issues/${issueId}?fields=status`);
        return { issueId, status: issue.json().status };
    },
});
```

`ctx.http()` without a name uses the project's only `http` connector. The rules of a call:

- **The path is relative to the base URL**, with or without a leading `/`, with its query
  string. With the base URL `https://tracker.example.com/api/v2`, `/issues` calls
  `https://tracker.example.com/api/v2/issues`. An absolute URL, or a path that climbs above the
  base URL, such as `/../admin`, fails with `http.invalid`: for another address, use
  `ctx.fetch` or declare another connector.
- **The options are those of `ctx.fetch`**: `method`, `headers`, `body`, `idempotencyKey`,
  `retry` and `timeout`. The answer too: `status`, `ok`, `headers`, `body` and `json()`.
- **A non-`2xx` answer is returned, not thrown.** Check `ok` or `status`.
- **The credential never reaches your code.** The connector adds it where the request leaves,
  and the run's journal shows it as `<redacted>`. The credential and the default headers go to
  the base URL's address only: a redirect to another address gets neither.

## Authentication

The administrator chooses how the API is signed in to:

| `auth` | What the administrator gives | What each call sends |
| --- | --- | --- |
| `none` | Nothing | The request as your code wrote it |
| `basic` | A **User name** and a **Password** | `Authorization: Basic …` |
| `bearer` | A **Token** | `Authorization: Bearer <token>` |
| `oauth2` | A **Token URL**, a **Client ID**, a **Client secret** and, when the API asks for one, a **Scope** | `Authorization: Bearer <access token>` |

`oauth2` is the OAuth 2.0 client credentials grant. The runtime asks the token URL for an
access token, with the client ID and secret in a `Basic` header, keeps it until a minute before
it expires, and asks for a new one when the API answers `401`. A token endpoint that takes the
client's credentials only in the form body is not supported.

With `basic`, `bearer` or `oauth2`, the `Authorization` header is always the connector's: one
your code sets is replaced. An API that takes its key in a header of its own, such as
`X-Api-Key`, gets it as a default header.

## Default headers

The administrator can list headers that every call carries, such as an API version, an
`Accept` type or a key. Each value is typed in, or taken from a tenant parameter with **Use a
tenant parameter**:

| The value is | Where it shows |
| --- | --- |
| Typed in, or a plain tenant parameter | In the portal and in the run's journal |
| A secret tenant parameter | Nowhere: `<redacted>` in the run's journal, masked in the logs |

- A header your code sets replaces a default header of the same name, plain or secret.
- `Host`, `Content-Length`, `Transfer-Encoding` and `Connection` cannot be default headers,
  nor `Authorization` beside an authentication that sends it.
- A value taken from a tenant parameter is read at each call: a changed parameter changes the
  header of the next call.

## When a call fails

| Code | Means |
| --- | --- |
| `http.invalid` | The path leaves the base URL, or the method is not one `ctx.fetch` takes |
| `http.failed` | The runtime could not get the credential, such as a token endpoint that refused the client |
| `connector.notBound`, `connector.misconfigured`, `connector.credentialsMissing` | The connector is not bound, or its entry is incomplete. See [Connectors](README.md#when-a-call-fails) |

A call that gets no answer, such as a timeout, is tried again under its retry policy, as with
`ctx.fetch`.

## Test the process

In a process test, an `http` connector refuses every call until the test mocks it. The mock's
`fetch` receives the request as it leaves, with its `path`, `method`, `headers` and `body`, and
answers `{ status, headers, body }`:

```ts
// tests/create-issue.test.ts
import { expect, test } from '@codenotch/sdk/testing';

test('the issue is created in the tracker', async ({ env }) => {
    env.http('tracker').mock({
        fetch: (request) => request.method === 'POST'
            ? { status: 201, body: { id: 'ISSUE-1' } }
            : { status: 200, body: { status: 'open' } },
    });
    const agent = await env.user();

    const run = await env.start('CreateIssue', { input: { title: 'Login fails', description: 'Since this morning.' }, user: agent });

    expect(run.output).toEqual({ issueId: 'ISSUE-1', status: 'open' });
});
```

See [Test your processes](../testing.md).

## Next steps

- [Call an HTTP API](../processes/http-calls.md): `ctx.fetch`, its options and its retries.
- [Connectors](README.md): the other kinds of connector.
- [Connectors, parameters and hosted files](../../portal/connectors.md): how an administrator
  registers and binds connectors.
