# Work on tasks

A process can stop and wait for a person: to approve an expense, review a document, fill in a
form. It does so with a user task, which appears on the **Tasks** page of the portal. This guide
shows how staff members find their tasks, claim them, fill them in and complete them, and how
administrators manage, create and delete tasks.

## Before you begin

- An internal user account on the runtime. Every internal user sees **Tasks**, whatever their
  roles. See [Users, roles and invitations](users.md).
- The tasks themselves come from the project's processes: see [Ask a person: user
  tasks](../build/user-tasks.md).

## Find your tasks

The bell in the top bar counts the open tasks assigned to you; click it to see the latest and
open one, or **All tasks**. **Waiting for you**, on **Home**, lists the latest too. **Tasks**
lists them all, in tabs:

| Tab | What it lists |
| --- | --- |
| **My tasks** | The tasks assigned to you |
| **Queue** | The tasks assigned to a role of a project that you hold, which nobody has claimed yet |
| **All tasks** | Every task of the runtime (administrators only) |

Filter the list by state (**Active**, **Completed**, **Cancelled**, **Any state**), by priority,
by tag, and with **Overdue only**; sort it **Newest first**, **By due date** or **By priority**.
Each task shows its **State** (**Open**, **In progress**, **Completed**, **Cancelled**, and
**Overdue** once past its due date), its **Priority**, its **Due** date, its **Tags** and its
**Project**. A due date within 24 hours shows in yellow, a past one in red.

## Claim a task from the queue

A task assigned to a role waits in the **Queue** of everyone who holds that role. To take it:

1. On **Tasks**, open **Queue** and click the task.
2. Click **Claim this task**.

The task moves to your **My tasks**, leaves the queue of the others, and is **In progress**. If
you cannot finish it, click **Release back to queue**: it is **Open** again.

## Fill in and complete a task

1. Open the task. Its page shows the title, the description, the due date, the project and who
   it is assigned to.
2. Read the **Context**: the data the process gave you to decide, such as the employee and the
   amount of an expense.
3. Fill in the form. The portal saves your answers as a draft a few seconds after you stop
   typing, and says **Draft saved**. **Save draft** saves at once. An **Open** task becomes
   **In progress** at its first draft; a claimed task is **In progress** already.
4. Click **Complete task**.

The portal checks each field before it sends the form: a missing value says "A value is
required.", a value out of its limits says why, such as "Cannot exceed 500 characters.". Once
completed, the task shows your answers, read-only, and the process that waited for it goes on.

A task assigned to someone else shows its form read-only, with "Assigned to someone else: the
form is read-only for you."

## Draft with the assistant

When the portal's assistant is set up, a **Draft with AI** button sits next to **Save draft**.
It fills the form for you, from the task's title, description and context and the values you
already entered:

1. Click **Draft with AI**.
2. Optionally, type **Instructions for the assistant**, such as "Decline politely: this
   invoice was already paid."
3. Click **Generate draft**.

The form shows the generated values as a draft: nothing is submitted. A value that breaks a
rule of its field is flagged on the field. Review every field, change what needs changing, then
click **Complete task**. The task's history records that the assistant drafted it.

The task's content is sent to the assistant's LLM provider, and the tokens count on the
project's usage meters. See [The assistant](assistant.md).

## Manage a task

An administrator sees a **Manage** section on every task. On an open one:

- Change the **Due date**, the **Priority** and the **Tags**, then click **Save properties**.
- **Reassign** it: search a user by name or email, then click **Assign**.
- **Cancel task**. A cancelled task cannot be reopened or completed, and the process that waited
  for it gets an error it can handle.

On an ended one, **Delete task**: see [Delete tasks](#delete-tasks).

A public task, one anyone with its link can fill in, has a **Share link** instead of
**Reassign**: click **Show share link**, then **Copy**, and send the link. Whoever opens it fills
in the task without signing in.

The **History** section of every task lists what happened to it, with the time: created,
claimed, opened (it became **In progress**), released, reassigned, a new due date, priority,
tags, title or description, drafted by the assistant, completed or cancelled. Saving a draft
yourself adds no entry.

## Delete tasks

A task that ended, completed or cancelled, stays on **Tasks** until an administrator deletes it,
with its answers and its history. Only an ended task whose result reached its process is
deleted: the deletion changes nothing for the process.

To delete one, open it: its **Manage** section shows **Delete task**. Confirm with **Delete
task**.

To delete several:

1. On **Tasks**, open **All tasks**. Optionally, filter by tag or priority: the deletion keeps
   to the tasks they match.
2. Click **Delete ended tasks**.
3. Keep **Completed**, **Cancelled** or both, and optionally pick an **Ended before** date.
4. Click **Delete**.

The page says how many tasks it deleted, such as "12 tasks deleted."

## Create a task by hand

Administrators can create a task without a process, for a one-off request:

1. On **Tasks**, click **Create task**.
2. Type the **Title** and, optionally, the **Description**.
3. Choose the **Assignment**: **Specific user** (then search the **Assignee**), **Project role
   (claimable)** (then the **Project** and the **Role**), or **Public (share link)**.
4. Set the **Priority**, and optionally the **Due date** and the **Tags**.
5. Write the **Form (JSON)**, or **Start from** a template: **A comment**, **Approve or
   reject**, **A confirmation**, **Details to fill in**. The **Preview** shows the form as people
   will see it.
6. Click **Create task**.

A public task shows its share link once, on the **Task created** page: copy it then. To have a
process react when a task created by hand is completed, see [Ask a person: user
tasks](../build/user-tasks.md).

## Next steps

- [Ask a person: user tasks](../build/user-tasks.md): how a process creates a task and waits
  for it.
- [Users, roles and invitations](users.md): give the roles that tasks are assigned to.
- [The assistant](assistant.md): set up the drafts.
