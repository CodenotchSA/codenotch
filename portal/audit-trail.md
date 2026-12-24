# Audit trail

The runtime keeps a record of who did what: every sign-in, every administrative change and
every refused request. The **Audit trail** page of the portal searches that record, exports it,
and verifies that nobody altered it. This guide explains what is recorded and how to use the
page.

## Before you begin

- The **Admin** role on the portal.

## What is recorded

Each event has a family and an action, written `family.action`:

| Family | Events |
| --- | --- |
| `auth` | Sign-ins, successful or failed, and sign-outs: `login`, `login.refresh`, `logout` |
| `admin` | Administrative changes: users and their roles (`user.create`, `user.roles.set`…), suspensions (`user.suspend`, `user.unsuspend`), invitations (`user.invite`, `invitation.delete`), API tokens (`token.create`, `token.rotate`, `token.revoke`…), tenant parameters and connectors, project deployments, removals, purges, uri changes, display names (`project.displayname.set`) and parameter bindings, project permissions (`project.permission.grant`, `project.permission.revoke`), webhooks, task share links, links to files (`file.share`), deleted tasks and files (`task.delete`, `file.delete`), the retention switch (`system.retention.set`), data exports and imports (`data.export`, `data.import`), configuration restores, audit exports, dev tools resets |
| `data` | The writes and deletes of a document store declared with `audit: true` (`record.write`, `record.delete`), and the records each daily retention sweep deleted, one `retention.sweep` per project |
| `security` | Refused requests: `authorization.denied`, `ratelimit.exceeded`, a revoked or invalid API token, a process start or a data access that was refused, a process call that needs a permission its project does not hold (`permission.denied`) |
| `audit` | `anchor`: the checkpoints of the record itself, see below |

The family filter also lists `rights`, which holds no events.

What a process does to a user through its project's permissions is recorded like a change made
in the portal, under the `user.*` actions, with the run that did it. An invitation is recorded
without its link.

An event carries identifiers and an outcome, never data: who acted, on what, in which project,
with what result. Successful uses of API tokens are not in the trail: they are in the token's
usage log, see [API tokens](api-tokens.md#see-how-a-token-is-used).

## Search the trail

**Audit trail** lists the events, newest first:

| Column | What it shows |
| --- | --- |
| **When** | The time of the event |
| **Event** | Its family and action, such as `admin.user.roles.set` |
| **Outcome** | `success`, `failure` or `denied` |
| **Actor** | Who acted: `user`, `token`, `process`, `system` or `anonymous`, with an id and a name |
| **Target** | What the event is about, and its project |
| **#** | Its number in the record |

Click an event to see all of it, with its details. Narrow the list with the filters: the
family, the outcome, the **Action** (`user.*` finds every action that starts with `user.`), the
**Actor id**, the **Project**, and a time range with **from** and **to**.

For example, to find who changed a user's roles:

1. Choose the family `admin`.
2. Type `user.roles.set` as the **Action**.
3. Click the event: its details say which roles, on which project.

The **Recent activity** of **Overview**, and the last sign-in on a user's page, come from the
trail too.

## Export events

**Export CSV** and **Export JSON** download the events that match the current filters, for a
spreadsheet, an auditor or a security tool. Each export is itself recorded, as `audit.export`.

## Verify the chain

Each event is chained to the one before it with a hash: changing or deleting an event inside the
record breaks the chain. Click **Verify chain** to check every event:

- "✓ Chain intact: 1204 events verified", with the first and last numbers checked;
- or "✗ Chain broken at #812", with the problem, and how many events were verified before it.

Verification cannot see events removed from the end of the record. That is why, every 1000
events, the runtime writes a checkpoint, an `audit.anchor` event, and logs its hash. Keep the
runtime's logs outside the machine, as [Logs, metrics and traces](../operate/telemetry.md)
explains: the hashes there prove what the record held.

## Retention

The runtime keeps events for 365 days by default, and deletes older ones only up to a checkpoint,
so that the chain stays verifiable. The operator changes the retention with `AUDIT_TTL_DAYS`,
and can send every event to the logs with `AUDIT_TELEMETRY_MIRROR=true`, for a security tool
that reads them. See [Configuration variables](../reference/configuration.md).

## Next steps

- [Secure a deployment](../operate/security.md): what else protects a production runtime.
- [Users, roles and invitations](users.md): the changes the trail records most.
- [Logs, metrics and traces](../operate/telemetry.md): keep the logs where they prove something.
