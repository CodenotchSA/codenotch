# Sign-in and identity providers

A production runtime signs people in through your identity provider, with OpenID Connect: any
OpenID Connect provider, Keycloak or FusionAuth. This page connects the runtime to one, makes
your first administrator, and explains how invited people get their account and how to serve
the runtime on several addresses.

## Before you begin

- A runtime configured for production, or about to be: see [Run in production with Docker
  Compose](docker-compose.md) or [Run on Kubernetes](kubernetes.md). A development runtime
  signs people in with the development login only.
- `CODENOTCH_PUBLIC_URL` set to the runtime's public `https://` address: the runtime builds
  the addresses the provider sends people back to from it. The Compose stack and the Helm
  chart set it for you.
- An identity provider, and the right to register a client in it.

## How sign-in works

`AUTH_PROVIDER` says who signs people in:

| `AUTH_PROVIDER` | Who signs people in | Where |
| --- | --- | --- |
| `dev` (default) | The development login: no password | Development runtimes only |
| `oidc` | Any OpenID Connect provider: Microsoft Entra ID, Okta, Auth0, your own Keycloak… You register the client | Production runtimes only |
| `keycloak` | A Keycloak realm. The runtime creates and maintains its own client in it | Production runtimes only |
| `fusionauth` | FusionAuth, hosted or your own. The runtime creates its own application in it, and the accounts of the people you invite | Production runtimes only |

The provider sends people back to two addresses of the runtime: `<address>/login/call-back`
after sign-in, and `<address>/logout/call-back` after sign-out, where `<address>` is the
public address, such as `https://codenotch.example.com`.

A person who signs in for the first time becomes a user of the runtime, external and without
any role. A user an administrator created in the portal beforehand is matched on that first
sign-in, through an email address the provider reports as verified. Roles are given in the
portal: see [Users, roles and invitations](../portal/users.md).

## Connect an OpenID Connect provider

1. At your provider, register a client for Codenotch that uses the authorization code flow,
   with the redirect address `https://<domain>/login/call-back` and the sign-out redirect
   address `https://<domain>/logout/call-back`, where `<domain>` is the runtime's public name.
   Note the client's id and its secret.
2. Set the runtime's variables:

   ```dotenv
   AUTH_PROVIDER=oidc
   OIDC_AUTHORITY=https://idp.example.com/realms/main
   OIDC_CLIENT_ID=codenotch
   OIDC_CLIENT_SECRET=<client-secret>
   ```

   `OIDC_AUTHORITY` is the issuer address of your provider: the address under which it serves
   `/.well-known/openid-configuration`. `<client-secret>` is the client's secret; leave
   `OIDC_CLIENT_SECRET` out for a client without one.
3. Restart the runtime.

The runtime asks for the scopes `openid profile email offline_access`; `OIDC_SCOPE` replaces
them. It refuses a provider served over plain HTTP unless `OIDC_REQUIRE_HTTPS=false`, which
is for a test setup only. When a required value is missing, the runtime does not start and
says which one:

```text
AUTH_PROVIDER is 'oidc' but OIDC_AUTHORITY is not set. Point it at your provider's base URL (e.g. https://keycloak.example.com/realms/main).
```

## Connect Keycloak

With `AUTH_PROVIDER=keycloak`, the runtime creates its sign-in client, `codenotch`, in your
realm and keeps its addresses up to date. For that, it needs a service-account client of the
realm allowed to manage clients. Create it once, here with Keycloak's `kcadm.sh` in the realm
`codenotch`:

```bash
kcadm.sh create clients -r codenotch -s clientId=codenotch-admin -s serviceAccountsEnabled=true \
  -s publicClient=false -s standardFlowEnabled=false -s directAccessGrantsEnabled=false \
  -s secret=<admin-client-secret>
kcadm.sh add-roles -r codenotch --uusername service-account-codenotch-admin \
  --cclientid realm-management --rolename manage-clients
```

Then set the runtime's variables:

```dotenv
AUTH_PROVIDER=keycloak
KEYCLOAK_URL=https://auth.example.com
KEYCLOAK_REALM=codenotch
KEYCLOAK_ADMIN_CLIENT_ID=codenotch-admin
KEYCLOAK_ADMIN_CLIENT_SECRET=<admin-client-secret>
```

`KEYCLOAK_URL` is Keycloak's public address, without `/realms`. When the runtime reaches
Keycloak at another address, such as an internal service name, set it in
`KEYCLOAK_INTERNAL_URL`. `KEYCLOAK_REALM` and `KEYCLOAK_ADMIN_CLIENT_ID` default to the values
above.

The runtime never changes the realm's own settings. For the people you invite to create their
account, allow user registration in the realm. The Compose stack can run a Keycloak with a
realm set up this way: see [Run the identity provider in the
stack](docker-compose.md#run-the-identity-provider-in-the-stack).

## Connect FusionAuth

With `AUTH_PROVIDER=fusionauth`, the runtime creates its application in FusionAuth at startup,
and creates the account of each person you invite. Create an API key in FusionAuth's admin
interface, then set:

```dotenv
AUTH_PROVIDER=fusionauth
FUSIONAUTH_URL=https://auth.example.com
FUSIONAUTH_API_KEY=<api-key>
```

`FUSIONAUTH_URL` is FusionAuth's public address. When the runtime reaches FusionAuth at
another address, set it in `FUSIONAUTH_INTERNAL_URL`. The Compose stack can run a FusionAuth
set up for you: see [Run the identity provider in the
stack](docker-compose.md#run-the-identity-provider-in-the-stack).

## The first administrator

People who sign in through your provider arrive without any role, so a new runtime has no
administrator. `CODENOTCH_ADMIN_EMAIL` makes one:

```dotenv
CODENOTCH_ADMIN_EMAIL=ada@example.com
```

While no user holds the portal's Admin role, a person who signs in with this email address
gets it: the runtime gives them the Admin role, makes them an internal user, and, on a
development runtime, gives them the Dev role too. Create the account at your provider before
or after you start the runtime: the roles come with the first sign-in either way.

Rules for this variable:

- **Use an account you own.** While no user holds the Admin role, whoever holds this address
  at the provider becomes an administrator.
- **It grants nothing once a user holds Admin.** Changing the variable to another address then
  makes no one an administrator: an administrator gives the role in the portal. An
  administrator can also take the role away from the first one; it does not come back at the
  next sign-in.
- **It applies again when no user holds Admin any more**: it is the way back in for an
  operator who lost every administrator.

## Invite people

To bring someone in, an administrator, or a user with the portal's Manager role, creates the
user in the portal and sends an invitation: see [Users, roles and
invitations](../portal/users.md). The invitation is a link to the
runtime's public address. What the person does with it depends on the provider:

| Provider | The person… |
| --- | --- |
| Keycloak | Creates their account on Keycloak's sign-up page. The realm must allow user registration |
| FusionAuth | Chooses a password: the runtime has created their account |
| Another OpenID Connect provider | Signs in with an account they have, or creates one if the provider offers a sign-up page |

A user created without an invitation is matched on their first sign-in through an email
address the provider reports as verified. Microsoft Entra ID never reports one: with Entra ID,
invite every user you create in the portal.

## Serve several addresses

A runtime can answer on more addresses than its public one: a LAN address, an internal name.
`CODENOTCH_PUBLIC_URL` stays the main address; for each other one:

1. Declare it in `CODENOTCH_ALLOWED_ORIGINS`, as a full origin, separated by `;`:

   ```dotenv
   CODENOTCH_ALLOWED_ORIGINS=https://codenotch.corp.local;https://192.168.1.50
   ```

2. Serve it with TLS. In the Compose stack, add it to the list of site addresses at the top
   of the site block in `caddy/Caddyfile`; an IP address needs `CADDY_TLS_ISSUER=internal`.
3. Register its `/login/call-back` and `/logout/call-back` addresses at your provider. With
   Keycloak or FusionAuth, the runtime registers the full origins of the list itself at its
   next start.
4. Restart the runtime: it reads the list at startup.

Sign-in on a declared address sends people back to that address. A request on an address not
declared is answered as if it came to the public address. Sessions are per address: signing
in on one does not sign you in on another.

The same list allows web pages on those origins to call the runtime from a browser: see
[Secure a deployment](security.md#cross-origin-calls).

### The identity provider keeps one address

Every token the provider issues names its address, and the runtime checks it, so the provider
cannot follow the runtime's addresses. Give it one name that resolves from every network your
users are on: public DNS outside, the same name pointing at the LAN address inside, through
split-horizon DNS or your router. The simplest setup does the same for the runtime: one name
everywhere, one session.

## Next steps

- [Users, roles and invitations](../portal/users.md): give roles and send invitations.
- [Secure a deployment](security.md): the production checks and what to add to them.
- [Configuration variables](../reference/configuration.md#authentication): every sign-in
  variable.
