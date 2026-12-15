# Editors: manifests, translations, CNQL

The extension gives three kinds of files an editor of their own: a form for `manifest.json` and
the app manifests, a grid for the translation files, and a CNQL editor that completes, checks
and runs your queries. This page shows how to use each one.

## Before you begin

- [Install the extension and open a project](README.md).
- What the manifests declare: [Project manifest and app manifest](../reference/manifest.md).

## Edit a manifest in a form

The form shows `manifest.json`, or the manifest of an app (`<app>.manifest.json`), the way the
Settings editor of VS Code shows settings: sections on the left, one described field after the
other. Open it from any of these:

- the **Edit Manifest (Form)** button at the top right of a manifest opened as text;
- **Edit Manifest (Form)** in the context menu of the file explorer;
- the project row of the [Project view](panel.md#the-project-view), or **Edit App Manifest**
  on an app of the Sources view;
- **Open With…** on the file, then **Codenotch Project Manifest** or **Codenotch App Manifest**.

**Open Manifest as JSON**, at the top right of the form, goes back to the text.

The form edits the JSON file itself: undo, save and a text editor open on the same file behave
as usual, and the properties the form does not know are left untouched. As you type, the form
checks each value. When you pause, it also asks `cn validate` what a deployment would refuse,
and shows each message under its field. A message that matches no field shows above the form.

### The project manifest

| Section | What you set |
| --- | --- |
| **Project** | **Title**, **Name**, **URI**, **Unique Id**, **Version**, **Index** (the app served at the root address of the project) and **Dependencies** |
| **API** | **CORS**: which pages of other sites may call the API of the project. See [Call your API from another site](../build/project-api/cors.md) |
| **Localization** | The **Languages** of the project |
| **Roles** | The roles that apps and processes can be restricted to, each with a name and a description |
| **Parameters** | One card per [parameter](../build/integrations/parameters.md): **Name**, **Type** (string, number, boolean, secret or connector), **Required** and **Description**. A string, a number or a boolean also has a **Default value** and **Visible to the apps**. A connector has its **Kind of service** and what it **Requires** |

The **+** next to **Version** raises its last number, in `manifest.json` and `package.json`, with
`cn project bump patch`. **Browse…** next to **Index** lists the apps of the project to pick
from.

### An app manifest

| Section | What you set |
| --- | --- |
| **App** | The **Name**, the **Description** and the **Logo** of the app |
| **Access** | **Scope**, who may open the app: `public`, `external` or `internal`; and the **Roles** that narrow it. See [Control who opens an app](../build/apps/access-and-sign-in.md) |
| **HTML Page** | The **Title**, **Description**, **Author**, **Keywords** and **Charset** of the page |
| **Progressive Web App** | What makes the app installable: its names, colors, icons and display. See [Make an app installable](../build/apps/installable-apps.md) |

The logo and the icons are images of the project's `assets/` folder: PNG, SVG, JPEG, WebP, GIF
or ICO. **Browse** picks one. An image you pick elsewhere is copied into `assets/` for you, and
the form shows its thumbnail. For an icon, the form fills its type and sizes from the image.

Declare who may open an app in its **Access** section, never with `app.scope` or `app.roles`:
the runtime does not read those, so such an app is open to anyone. The form flags them. In the
JSON, the light bulb offers **Move 'app.scope' to 'auth.scope'**.

To open the app manifests in the form by default, add this to your VS Code settings:

```json
"workbench.editorAssociations": {
    "*.manifest.json": "codenotch.appManifest"
}
```

## Edit translations in a grid

A translation file, `*.i18n.csv`, opens in a grid: the keys down the left, one column per
language, one translation per cell. See [Translate your
project](../build/apps/translations.md) for what these files are for.

- **Add Key** adds a row, and so does Enter in the last key. Enter moves down a column;
  Shift+Enter breaks a line inside a translation.
- **Add Language** adds a column: type a language code, such as `fr`, or pick one of the
  languages of `manifest.json`.
- The **×** of a column header removes a language, after a confirmation when it holds
  translations. The **×** of a row removes a key, and **Undo** brings it back.
- The filter matches keys and translations. **Missing translations only** keeps the rows with
  an empty cell.
- The **References** column tells how many times your scripts read each key: `3 references`,
  or `unused`. Click it to go there: a single use opens, several are listed to pick from.
- **Remove Unused Keys** deletes the keys no script reads, after it shows you which.

> [!IMPORTANT]
> The references count the keys your scripts read by name, such as `shop.home_title()`. A key
> read under a computed name counts as `unused`: check the list before you confirm **Remove
> Unused Keys**.

The grid warns about what would go wrong later: a duplicated key, a key that is not a valid
name, placeholders (`{0}`, `{1}`…) that differ from one language to another, an empty
translation.

**Open CSV** in the grid, or **Open Translations as CSV** in the title bar, shows the text.
**Edit Translations (Grid)** comes back. To open the text editor by default instead, set
`"*.i18n.csv": "default"` in `workbench.editorAssociations`.

To create a file, click the **+** of the **Shared** section of the Sources view, or run
**Codenotch: Create Translation File (i18n.csv)**. Type its name with its folder, such as
`apps/globals`: the extension writes `apps/globals.i18n.csv`, with one column per language of
`manifest.json`, and opens it. Its class, `generated/globals.i18n.ts`, follows when you save.

## Write a CNQL query

A `.cnql` file holds a query on the data of your project, in [CNQL](../reference/cnql.md). The
editor gives you:

- **completion** of tables, columns, relations, functions and attributes;
- **checks**: an unknown table or column is underlined, with a suggestion when its name is
  close to one that exists;
- **hover** on a column for its type, on a relation for its target, on a function for its
  documentation;
- **navigation**: Ctrl+click (Cmd+click on macOS) on a table or a column opens its
  `defineEntity` declaration. **Rename** and **Find All References** work on aliases;
- **snippets**: outside any element, one snippet per table inserts a whole query with all its
  columns. Inside a table, **All columns** inserts all its columns.

The quickest start is **New CNQL Query** on a table of the Codenotch Database view, or **New
Query** above a `defineEntity`. It opens a new query on all the columns of the table, such as:

```xml
<CNQL xmlns="expenses" Format="list">
    <Expense Ref="results">
        <Description />
        <Amount />
    </Expense>
</CNQL>
```

The `xmlns` names the project the query reads: its `name`. The editor knows the tables of your
project from `generated/db-schema.xml`, which the extension keeps up to date. When the project
has none yet, the extension offers to start `cn watch`: click **Start cn watch**.

To query the tables of another project, map its name to its schema file in the
`codenotch.cnql.schemas` setting. The path is absolute, or relative to the workspace folder:

```json
"codenotch.cnql.schemas": {
    "shop": "../shop/generated/db-schema.xml"
}
```

## Run a query

Run the query of the active editor with the play button at the top right, with **Run Query**
above the query, or with Ctrl+Enter (Cmd+Enter on macOS). It runs on the local runtime, as its
administrator, on the project its `xmlns` names, or on the open project when it names none.
When the runtime is stopped, the extension offers to start it first.

The result opens in the **CNQL** tab of the bottom panel, next to the terminal: the status, the
number of rows and the duration, then the result.

- **JSON** and **Table** switch between the raw result and a grid of its rows. The grid shows
  the first 10,000 rows. VS Code remembers your choice.
- **Copy** copies the result. In table mode, it copies tab-separated text that you can paste
  into a spreadsheet.
- **Open as JSON** opens the whole result in an editor, and **Run Again** runs the query again.

When the runtime refuses the query, the tab shows its answer. A query with a `{param}`
placeholder is sent as written: the extension does not fill in parameters.

## Next steps

- [CNQL](../reference/cnql.md): the language of the queries.
- [Help while you code](code-assistance.md): what the extension does in your scripts.
- [Commands, settings and troubleshooting](settings.md): the CNQL settings.
