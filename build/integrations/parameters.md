# Parameters

A parameter is a value your project needs but does not contain: a text, a number, a switch, a
secret such as an API key, or a connector to an external service. You declare each parameter
in `manifest.json` and read it in your processes with `ctx.params`; whoever deploys the
project gives the values on each runtime. This page shows how to declare parameters, read them,
and provide their values.

## Before you begin

- A project, such as the one of the [Quickstart](../../get-started/quickstart.md).
- [Tour of a project](../../get-started/project-tour.md#the-manifest): where the manifest is
  and what it holds.

## Declare parameters

List the parameters in the `parameters` array of `manifest.json`:

```json
    "parameters": [
        { "name": "welcomeMessage", "type": "string", "default": "Welcome!", "clientVisible": true },
        { "name": "approvalLimit", "type": "number", "default": 500, "description": "Expenses above this amount need a second approval." },
        { "name": "auditMode", "type": "boolean", "default": false },
        { "name": "erpApiKey", "type": "secret", "required": true, "description": "The API key of the ERP." },
        { "name": "mailer", "type": "connector", "kind": "email", "description": "Sends the notification emails." }
    ],
```

| Key | What it says |
| --- | --- |
| `name` | The name your code reads the parameter by. Unique in the project. Use camelCase: a name with a dash needs brackets in code (`ctx.params['my-name']`) |
| `type` | `string`, `number`, `boolean`, `secret` or `connector` (see below) |
| `required` | `true`: the project cannot be deployed while the parameter has neither a value nor a `default`. Default `false` |
| `default` | The value used while none is set, required or not. Not allowed on `secret` and `connector` |
| `description` | Shown in the portal next to the value to set. Say what the value is for |
| `clientVisible` | `true`: the value is also given to the project's apps. Not allowed on `secret` and `connector`. Default `false` |
| `kind` | For a `connector` only, and required there: the kind of service, such as `email` or `payment` |
| `requires` | For a `connector` only: the capabilities the bound service must offer. See [Connectors](README.md#declare-a-connector-parameter) |

The five types:

| Type | Holds | Read in a process |
| --- | --- | --- |
| `string` | A text | `ctx.params.<name>`, a `string` |
| `number` | A number | `ctx.params.<name>`, a `number` |
| `boolean` | `true` or `false` | `ctx.params.<name>`, a `boolean` |
| `secret` | A credential, such as an API key or a password. It is never shown again once set, and never exported | `ctx.params.<name>`, a `string` |
| `connector` | A connection to an external service: an email server, a payment provider, an LLM… | Not in `ctx.params`: through its handle, such as `ctx.email()`. See [Connectors](README.md) |

A required parameter with neither a value nor a default stops the deployment, and so does a
required parameter whose binding cannot be resolved, such as one to a tenant parameter that
does not exist, with every such parameter listed:

```text
Project 'expenses' cannot be deployed: 1 required parameter(s) are not bound or cannot be resolved:
  - erpApiKey
```

## Read parameters in a process

`ctx.params` holds every parameter of the project but the connectors:

```ts
// processes/check-expense.process.ts
import { process } from '@codenotch/process';

export const checkExpense = process({
    id: 'CheckExpense',
    auth: { scope: 'internal' },
    run: async (ctx, input: { amount: number }): Promise<{ needsSecondApproval: boolean }> => {
        if (ctx.params.auditMode) {
            ctx.log.info('checking expense', { amount: input.amount });
        }
        return { needsSecondApproval: input.amount > ctx.params.approvalLimit };
    },
});
```

- The values are read once, when the run starts. A value changed later reaches the runs that
  start after the change, never a run already started.
- An optional parameter without a value and without a default is `undefined`.
- A secret is readable in your code. Wherever its value appears in the runtime's logs, its
  telemetry and the portal's run timeline, it shows as `<redacted>`. A value shorter than 8
  characters is not masked. The run's journal keeps the value, because a replay reads it.

### The generated types

The CLI types `ctx.params` for you. At each compile, and while `cn watch` runs, it writes
`generated/process-params.d.ts` from the parameters of the manifest:

| Declared | Typed |
| --- | --- |
| `string`, `secret` | `string` |
| `number` | `number` |
| `boolean` | `boolean` |
| Not `required` and without a `default` | Optional: the type or `undefined` |
| `connector` | Left out |

With the file in place, a parameter name the manifest does not declare is a compile error.
`cn generate processParams` writes the file on demand.

## Read parameters in an app

A parameter declared `clientVisible` reaches the project's React apps too. Read it with
`cn.params`:

```tsx
// apps/index.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';

const index: React.FC<{}> = () => {
    const cn = useCodenotch();
    return <h1>{cn.params.welcomeMessage.getValue()}</h1>;
};

export default index;
```

`getValue()` reads the value the runtime put in the page, at each call. The CLI types it from
the manifest in `generated/client-params.d.ts`. Anyone who may open the app can read these
values: never make a value client-visible if it must stay private. A secret can never be.

## Provide the values

The project declares; each runtime provides. The same package runs on your machine, in a test
environment and in production, with different values. A value is given to a project in one of
two ways:

- **A value of its own.** On the project's page in the portal, the **Parameters** tab lists the
  declared parameters and the ones still missing; a parameter without a value shows its default,
  marked `(default)`. When you install or update a project in the portal, it asks first for the
  required parameters that have no default.
- **A tenant parameter.** An administrator registers a value once for the whole runtime, on the
  portal's **Configuration** page, **Parameters** tab, and binds the parameters of several
  projects to it: one SMTP password, one API key, shared by every project that needs it.
  Connectors are registered the same way, on the **Connectors** page.

A deployment can also provide tenant parameters as environment variables:
`CODENOTCH_PARAM_<name>` for a value, `CODENOTCH_SECRET_<name>` for a secret and
`CODENOTCH_CONNECTOR_<name>` for a connector. The portal shows them marked **environment**,
read-only. See [Configuration variables](../../reference/configuration.md).

On your machine, set the values from the terminal:

```bash
cn project params set approvalLimit 1000
cn project params set erpApiKey - < erp-key.txt
cn project params set mailer --ref maildev
cn project params
```

The first command binds a value of its own, converted to the declared type. The second reads a
secret from a file, so that it stays out of your shell history. The third binds the parameter
to the tenant parameter `maildev`, here a connector registered with `cn runtime params set`, as
in [Step 6 of the tutorial](../../tutorials/send-an-email.md).
The last one lists the parameters and their values, `500 (default)` for one that takes its
default and `(not bound)` for one without a value, then the required parameters still missing.
You can bind a parameter before the project is deployed: add `--secret` for a secret then.

## Next steps

- [Connectors](README.md): declare and use a connection to an external service.
- [Connectors, parameters and hosted files](../../portal/connectors.md): how an administrator
  sets the values in the portal.
- [Project manifest and app manifest](../../reference/manifest.md): every key of
  `manifest.json`.
