# Sign with a private key

A `signingKey` connector holds a private key and signs on your project's behalf: access tokens
for a partner, signed links, signatures over the files you export. The key is entered once on
the runtime and never reaches your code: a process sends what to sign and gets the signature
back. This page shows how to create the key, register it, sign a token, publish the public key
and rotate the key.

## Before you begin

- [Connectors](README.md): how a project declares a connector and an administrator binds it.
- OpenSSL, or another tool that creates EC keys.

## Step 1: Create a key

The runtime signs with ES256: an elliptic-curve key on the P-256 curve, in PEM form, not
encrypted. Create one with OpenSSL:

```bash
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out signing-key.pem
```

The file starts with `-----BEGIN PRIVATE KEY-----`. A key in SEC1 form, which starts with
`-----BEGIN EC PRIVATE KEY-----`, works too. Keep the file out of your project and out of git.

## Step 2: Declare and register the connector

In `manifest.json`, add a `signingKey` connector parameter:

```json
    "parameters": [
        { "name": "tokenKey", "type": "connector", "kind": "signingKey", "description": "Signs the access tokens of the partner API." }
    ],
```

An administrator registers the key on the portal's **Connectors** page: a new connector of kind
**Signing key**, provider **Private key (PEM)**, with the content of `signing-key.pem` in the
**Private key** field. **Test** loads the key and checks a signature. Then the administrator
binds the project's `tokenKey` parameter to the entry, on the project's **Parameters** tab.

To try the process before you have a key, a development runtime offers the provider **Mock
signing key (dev only)**, which takes no setting. The runtime makes a P-256 key for each entry
at its first use and keeps it in its data folder, so the key and its key id survive a restart.
It signs, and `publicKey()` describes it, as a key in PEM form does. Production runtimes do not
have this provider.

A deployment can provide the key from the environment instead: a secret tenant parameter read
from the file, `CODENOTCH_SECRET_<name>_FILE`, which the connector's **Private key** field
references with **Use a tenant parameter**. See [Configuration
variables](../../reference/configuration.md).

## Step 3: Sign a token

`signJws` returns a compact JWS: with a JSON payload and `typ: 'JWT'`, a JSON Web Token.

```ts
// processes/issue-access-token.process.ts
import { api, process } from '@codenotch/process';

export const issueAccessToken = process({
    id: 'IssueAccessToken',
    auth: { scope: 'external' },
    trigger: api.post('/tokens'),
    run: async (ctx): Promise<{ token: string }> => {
        const issuedAt = Math.floor(ctx.now().epochMillis() / 1000);
        const token = await ctx.signingKey().signJws({
            header: { typ: 'JWT' },
            payload: {
                iss: ctx.project.baseUrl,
                sub: ctx.user.id,
                iat: issuedAt,
                exp: issuedAt + 3600,
            },
        });
        return { token };
    },
});
```

The protected header starts with the key's `alg` (`ES256`) and `kid`, then the fields you give.
A header that names another `alg` or `kid` fails with `signingKey.invalid`: a token can never
claim a key that did not sign it. The payload is an object, written as JSON, or a string,
signed as it is.

The token is the result of a step, so it is recorded in the run's journal like every result.
The key never is.

## Publish the public key

Whoever checks your tokens needs the public key. `publicKey()` returns it with its id:

```ts
// processes/publish-jwks.process.ts
import { api, process } from '@codenotch/process';

export const publishJwks = process({
    id: 'PublishJwks',
    auth: { scope: 'public' },
    trigger: api.get('/jwks'),
    run: async (ctx) => {
        const key = await ctx.signingKey().publicKey();
        return { keys: [key.jwk] };
    },
});
```

The answer has `algorithm` (`ES256`), `keyId` and `jwk`, the public key as a JSON Web Key with
its `kid`. The key id is the RFC 7638 thumbprint of the public key: it is the same wherever the
key is registered. This route answers a JWKS document at `/<uri>/api/jwks`, which most JWT
libraries read.

## Sign data

`sign` signs a text, as UTF-8, or bytes, and returns the raw signature: 64 bytes, in the JOSE
form of ES256.

```ts
// processes/sign-export.process.ts
import { base64, process } from '@codenotch/process';

export const signExport = process({
    id: 'SignExport',
    auth: { scope: 'internal' },
    run: async (ctx, input: { content: string }): Promise<{ signature: string; keyId: string }> => {
        const signature = await ctx.signingKey().sign(input.content);
        const { keyId } = await ctx.signingKey().publicKey();
        return { signature: base64.encode(signature), keyId };
    },
});
```

What you sign is limited to 1 MB.

## Rotate the key

To rotate, create a new key and replace the PEM in the connector entry, or in the secret it
references. The next call signs with the new key, and `publicKey()` returns the new id.
Tokens signed before keep the old `kid`. If they must stay valid, save the old public key
(the `jwk` of `publicKey()`) before the rotation, and publish it beside the new one until those
tokens expire.

## Next steps

- [Routes](../project-api/routes.md): serve your tokens and your keys from your project's API.
- [Connectors](README.md): the other kinds of connector.
- [Test your processes](../testing.md): a test signs with a key of its own, or decides the
  answers with `env.signingKey().mock()`.
