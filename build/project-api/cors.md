# Call your API from another site

A browser lets a page call your project's API only from the runtime's own address, unless the
API allows the page's site. This page shows how a route, or a whole project, opens itself to
pages on other sites, and when the runtime's operator must allow a site instead.

## Before you begin

- [Expose an API](README.md): your project's routes and who may call them.
- The address of the site that calls you, such as `https://intranet.example.com`.

## When you need it

The apps of your project and the portal are served by the runtime: they call the API from the
same site and need nothing. A page served from another site, such as your intranet or a
front end on its own domain, gets an answer only when the API tells the browser that this
site may read it. This rule is called CORS (Cross-Origin Resource Sharing). Server-to-server
calls, from a script or a partner system, are never concerned.

There are two ways to allow a site:

| Declared by | In | Requests with the user's session |
| --- | --- | --- |
| The developer | The `cors` option of a route, or the `cors` key of the manifest | Never: the browser sends no cookie |
| The operator | `CODENOTCH_ALLOWED_ORIGINS`, for the whole runtime | Allowed |

## Open one route

Give the route a `cors` option:

```ts
// processes/expense-policy.process.ts
import { api, process } from '@codenotch/process';

export const expensePolicy = process({
    id: 'ExpensePolicy',
    description: 'The limits of the expense policy',
    kind: 'ephemeral',
    auth: { scope: 'public' },
    trigger: api.get('/policy', { cors: ['https://intranet.example.com'] }),
    run: async (): Promise<{ maxAmount: string; currency: string }> => {
        return { maxAmount: '500.00', currency: 'CHF' };
    },
});
```

Deploy it, then check the answer the runtime gives to a request from the intranet:

```bash
curl -i -H "Origin: https://intranet.example.com" https://<your-runtime>/expenses/api/policy
```

`<your-runtime>` is the address of the runtime. The answer carries the header
`Access-Control-Allow-Origin: https://intranet.example.com`, which tells the browser that the
page may read it.

`cors` takes one of three values:

| Value | Allows |
| --- | --- |
| `'any'` | Every site |
| A list of entries | The sites listed. An entry is a full origin (`https://intranet.example.com`: scheme, host and port must match), a bare host (`intranet.example.com`: any scheme or port) or a wildcard (`*.example.com`: the domain and all its subdomains) |
| `false` | Only the sites the operator allows, even when the manifest opens every route |

A route's `cors` replaces the operator's list for that route: a site the operator allows, but
the route does not list, cannot call that route from a browser.

An invalid entry fails the deployment, with the reason. For example, `'*'` is refused with
`'*' is not an origin entry — write 'any' to answer every origin`.

## Open every route of the project

The `cors` key of `manifest.json` takes the same values and applies to every route of the
project. A route's own `cors` wins over it:

```json
{
    "name": "expenses",
    "uri": "expenses",
    "cors": ["https://intranet.example.com", "*.example.com"]
}
```

The other keys of the manifest are left out here. See [Project manifest and app
manifest](../../reference/manifest.md).

## What the other site can call

What a project opens is never credentialed: the browser sends no cookie, so the person's
session does not travel. A page on another site therefore reaches:

- the routes whose `auth` scope is `public`;
- any route, when the page sends an API token in an `Authorization` header. A token in a web
  page is visible to everyone who opens it: use this for internal tools only, with a token
  limited to what the page needs. See [Authenticate with API
  tokens](../../platform-api/api-tokens.md).

For calls that carry the person's session, the operator declares the site in the runtime's
`CODENOTCH_ALLOWED_ORIGINS` variable. The session cookie then travels only when the two sites
share a domain, such as `intranet.example.com` calling `codenotch.example.com`. See [Secure a
deployment](../../operate/security.md) and [Configuration
variables](../../reference/configuration.md).

`Access-Control-*` headers that a process sets with `ctx.respond` are ignored: the `cors`
declaration is the only source.

> [!NOTE]
> A development runtime with no declared origins allows every site, so a route without `cors`
> works from another site on your machine, and fails in production unless the operator
> declares that site. To test like production,
> declare an origin on your local runtime with `cn runtime cors add <origin>`, then restart it
> with `cn runtime stop` and `cn runtime start`.

## Next steps

- [Requests, responses and errors](requests-and-responses.md): what your routes answer.
- [Stream live updates](streaming.md): push changes to a page.
