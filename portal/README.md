# The portal

The portal is the web administration interface of a Codenotch runtime. Administrators install
projects, follow process runs, manage users, tokens and connectors, and configure the runtime
there; staff members find the apps they work with and the tasks that wait for them. This page
explains where the portal is, how you sign in, and what each kind of user sees.

## Where it is

Every runtime serves its portal at `/portal`: `https://<your-runtime>/portal` on a server. On
your machine, the local runtime serves it at `http://127.0.0.1:5005/portal`, and `cn portal`
opens it in your browser.

The portal uses the same [platform API](../platform-api/README.md) as scripts and partner
systems: what it shows is what the API answers to your session, and what you do there, a
script can do too.

## Signing in

How you sign in depends on the runtime:

- **A development runtime**, such as the local runtime, shows the page **Sign in to the
  development host**. Under **Sign in as**, choose **admin@example.com** to sign in as the
  administrator, or **user@example.com** to sign in as an external user. **Another user, by
  email** signs you in as the user of the email you type, and creates an external user when no
  user has it.
  There is no password: never use a development runtime for real data.
- **A production runtime** sends you to your organisation's identity provider. New users get
  their account through an invitation: see [Users, roles and invitations](users.md). The
  operator sets up the identity provider: see [Sign-in and identity
  providers](../operate/authentication.md).

To sign out, click your name at the right of the top bar, then **Log out**.

## Who sees what

The portal is for the internal users of your organisation. Every internal user lands on
**Home**. What else each one sees depends on their portal roles:

| User | What they see |
| --- | --- |
| An internal user with the **Admin** role | Every page of the portal, and **Dev tools**, under **Development**, on a development runtime |
| An internal user with the **Manager** role | **Home**, **Tasks**, **Users** and **My API tokens** |
| Any other internal user | **Home**, **Tasks** and **My API tokens** |
| An external user | No portal. The page says: "This portal is for internal users. If you received a task link, open it exactly as it was sent to you." |
| Anyone with a task's share link | That one task, without signing in |

A page a user may not open sends them back to **Home**.

The **Admin** role administers the runtime, not the projects: what an administrator may do with
a project's data and processes depends on the roles they hold on that project. The **Manager**
role manages the users and their roles on projects. See [Users, roles and
invitations](users.md).

The portal role **Admin** is not the role `Admin` that every project gets when it compiles: a portal role opens pages of the portal, a project role opens what the
project's processes, apps and tables allow, and neither gives the other.

## The sidebar

The sidebar lists the pages in sections. An administrator sees all of them:

| Section | Pages | Guide |
| --- | --- | --- |
| (top) | **Home**, **Tasks**, **Projects** | This page, [Work on tasks](tasks.md), [Install and manage projects](projects.md) |
| **Observe** | **Overview**, **Monitoring**, **Telemetry** when the runtime keeps its telemetry, **Audit trail**, **System** | This page, [Monitor process runs](monitoring.md), [Logs, metrics and traces](../operate/telemetry.md#read-the-logs-and-metrics-in-the-portal), [Audit trail](audit-trail.md), [System and configuration](configuration.md) |
| **Data** | **Data explorer**, **Files** | [Data explorer and files](data.md) |
| **Access** | **Users**, **API tokens** | [Users, roles and invitations](users.md), [API tokens](api-tokens.md) |
| **Integrations** | **Connectors**, **Webhooks** | [Connectors, parameters and hosted files](connectors.md), [Webhooks](webhooks.md) |
| [**Tenant**](../appendix/glossary.md#tenant) | **Monetization**, **Configuration** | [Monetization](monetization.md), [System and configuration](configuration.md) |
| **Development** | **Dev tools**, on a development runtime only | This page |
| (bottom) | **Documentation**, **API reference** | This page |

On a narrow screen, the menu button at the left of the top bar opens the sidebar.

## The top bar

The top bar keeps the essentials in view:

- **Production** or **Development**: the mode of the runtime (administrators only).
- A count of nodes, such as `2/3 nodes`, when the runtime runs on several nodes. It turns red
  when nodes are missing, and opens **System**.
- A red count of problems, such as `3 problems`, when runs ended in error, deliveries failed
  or start triggers failed in the last 24 hours (administrators only). It opens **Monitoring**.
- **Search**, and **Assistant** for administrators: see below and [The assistant](assistant.md).
  While no LLM connector is chosen for the assistant, the button reads **Set up the assistant**
  and opens **Configuration** → **Assistant**.
- **Telemetry UI ↗**, when the operator has set up a telemetry dashboard: see [Logs, metrics and
  traces](../operate/telemetry.md).
- The bell, **Tasks waiting for you**: your open tasks, newest first, with **All tasks**. Its
  badge counts them.
- Your name, which opens your account menu: the theme, **Light** or **Dark**, and **Log out**.

When the license needs attention, a strip above every page says why, with a **Manage license**
link: see [System and configuration](configuration.md).

## The search box

Press **Ctrl K** (**⌘K** on a Mac), or click **Search** in the top bar, then type. Use the arrow
keys and **Enter** to open a result, **Esc** to close.

An administrator finds pages and the tabs of **Monetization** and **Configuration**, projects,
processes, users (from two letters), and documentation pages. Paste the full id of a run, and
the first result is **Open the run**. A Manager finds pages and users. Other users find the
pages they may open.

## Home

Every internal user lands on **Home**. It lists the web apps of the installed projects that you
may open, and the tasks that wait for you. Each user sees their own list: an app is there when
the runtime would serve you its page, as the app's own access rules decide (see [Control who
opens an app](../build/apps/access-and-sign-in.md)). The **Admin** role adds no app: an
administrator sees the apps that their roles on the projects open, like anyone else.

- **Apps** holds the apps made for your organisation's users, of scope `internal`.
  **Public-facing** holds the others, of scope `public` or `external`, open to your customers
  or to everyone.
- **Pinned**, above them, holds the apps you pin, in the order you pinned them. The pin shows
  while the pointer rests on an app, and always on a touch screen. Your pins are kept with your
  user, the same in every browser.
- The apps of **Apps** show as tiles until you pin one. From then on the pinned apps are the
  tiles, and the others are lines.
- **Search apps** keeps the apps whose name, page title or project contains what you type,
  ignoring case and accents.
- Each app shows its name and, under it, the name of its project. The app a project's address
  opens is called by the project's name, unless its manifest gives it a `displayName`, and shows
  the project's uri under it. When two projects show the same name, their uri follows it, as in
  `Support · /support-eu`.
- An app whose manifest has a description carries an info mark: the description shows while the
  pointer rests on it. Its icon is the one its page links, or its initials.
- An app is listed while its project is installed and ready. Click it to open it in a new tab.

**Waiting for you**, when tasks wait for you, lists the five latest, with their project, their
due date, and a mark on the ones of **High** or **Critical** priority. **All tasks** opens
**Tasks**. See [Work on tasks](tasks.md).

Without any app, **Home** says "No apps yet", with **Install a project** for an administrator.

## Overview

**Overview**, under **Observe**, shows the runtime at a glance, for administrators. Under its
title, it names the tenant, the version of Codenotch the runtime runs and, on several nodes,
how many are active:

- Four counters: **Projects** that serve, **Runs, last 24h**, **Tasks waiting** for you, and the
  **License** state. Each opens its page.
- **Needs attention**: a failed deployment, runs in error, failed signal deliveries, failing
  start triggers, a license to look at, retention switched off on a production runtime ("Retention
  is off: expired records are kept"), parameter references that no longer resolve, and a newer
  release, such as "Codenotch v1.3.0 is out; this host runs v1.2.4", which opens **System**.
  Each line opens the page where you fix it. When all is well, it says "Nothing."
- **Recent activity**: the latest administrative changes, from the [audit trail](audit-trail.md).
- **What's new**: the latest release of Codenotch, with its date and its **Release notes**. Your
  browser reads it from the Codenotch release feed on the internet; without access, the card
  says "The release feed could not be reached from this network."
- **Shortcuts**: **Install a project**, **Documentation**, **API reference**, and
  **@codenotch/process on npm**, the page of the process package on npm.

## Documentation and API reference

**Documentation** shows this documentation, at the version of the runtime that serves it. Its
sidebar follows the table of contents. **API reference** shows the platform API, the API the
portal itself uses. Each project's own API is on the **API** tab of its page. Both pages are for
administrators.

## The Development section

On a development runtime, a portal Admin finds **Dev tools** under **Development**. Its resets put the runtime back to a clean state. Each one asks for
confirmation and cannot be undone:

| Reset | What it does |
| --- | --- |
| **Purge all projects** | Removes every project and purges its data, as **Remove** then **Purge data** would |
| **Reset users** | Goes back to the two users of a new development runtime, `admin@example.com` and `user@example.com`: deletes every other user, and every role, invitation and API token |
| **Reset all** | Both resets above, then everything the runtime recorded since: runs, signals, tasks, renderings, credits, meters, payments. The configuration and the audit trail stay |

A production runtime has no **Dev tools**.

## Next steps

- [Install and manage projects](projects.md): put a project on the runtime.
- [Users, roles and invitations](users.md): bring your team in.
- [Monitor process runs](monitoring.md): follow what your processes do.
