# Translate your project

The texts of your apps live in translation files, `*.i18n.csv`, with one row per text and one
column per language. The CLI turns each file into a TypeScript class with one method per text,
which answers in the app's current language. This page shows how to write a translation file,
use its texts in an app, choose the language, and check the files.

## Before you begin

- An app: see [Web apps in a project](README.md).
- The languages of the project, in the `languages` key of `manifest.json`, such as
  `["en", "fr", "de"]`. An app starts in the first one.

## Write a translation file

Create a file whose name ends with `.i18n.csv`, in any folder of the project. For example,
`localization/expenses.i18n.csv`:

```csv
key,en,fr,de
title,My expenses,Mes notes de frais,Meine Spesen
submittedOn,Submitted on {0},Soumise le {0},Eingereicht am {0}
amountLine,"{0}, paid by {1}","{0}, payé par {1}","{0}, bezahlt von {1}"
```

- **The first column is `key`**, then one column per language, named as in `languages`.
- **Each row is one text.** Its key becomes the name of a method: write it as a TypeScript
  identifier, such as `submittedOn`. Any other character becomes `_`.
- **`{0}`, `{1}`… are placeholders.** The method takes one argument per placeholder, as a
  string, and puts it in their place.
- **A value that holds a comma** is written between double quotes, as in any CSV file.
- **An empty cell** falls back to the first language of the row that has a value.

The VS Code extension opens these files as a table, with a column per language: see
[Editors](../../vscode/editors.md).

## Use the texts in an app

The CLI writes one class per file in the `generated/` folder, named after the file:
`localization/expenses.i18n.csv` gives `generated/expenses.i18n.ts` and its class `expenses`.
`cn watch` writes it again each time you save the CSV file, and every compile does too.

```tsx
// apps/components/title.tsx
import React from 'react';
import { useCodenotch } from '@codenotch/react';
import expenses from '../../generated/expenses.i18n';

export function Title({ submittedAt }: { submittedAt: string }) {
    useCodenotch();

    return <header>
        <h1>{expenses.title()}</h1>
        <p>{expenses.submittedOn(submittedAt)}</p>
    </header>;
}
```

Each method returns the text in the app's current language. A component renders again when
the language changes only if it calls `useCodenotch()`, or a component above it does: that is
why `Title` calls it without using the result.

Give each translation file its own name. Two files of the same name in different folders give
`expenses.i18n.ts` and `expenses-2.i18n.ts`, and the CLI warns about it.

## Choose the language

The app starts in the first language of the project, whatever the user's language.
`cn.setLanguage(language)` changes it for every translation class at once, and
`cn.getLanguages()` lists the project's languages: [Build a React
app](react.md#switch-language-and-theme) shows a language switcher.

To start in the language of the signed-in user, set it once the app starts:

```ts
// apps/components/use-user-language.ts
import { useEffect } from 'react';
import { useCodenotch } from '@codenotch/react';

export function useUserLanguage() {
    const cn = useCodenotch();

    useEffect(() => {
        const language = cn.getLoggedUser()?.lang;
        if (language && cn.getLanguages().includes(language)) {
            cn.setLanguage(language);
        }
    }, []);
}
```

Call `useUserLanguage()` at the top of the app's component.

## In processes and templates

A process and an [email or PDF template](../renderings.md) can import the same classes. There
they always answer in the first language of the file, whatever the language of the user.

## Check the translation files

`cn validate` checks each translation file against the project's languages:

| Code | Severity | What it reports |
| --- | --- | --- |
| `i18n/invalid-header` | error | The first column is not `key`: no text can be read |
| `i18n/duplicate-key` | error | A key declared twice |
| `i18n/missing-language` | warning | A language of the project has no column |
| `i18n/unexpected-language` | warning | A column is not a language of the project |
| `i18n/empty-value` | warning | A key has no text for a language |
| `i18n/todo-value` | warning | A text is still `todo` |
| `i18n/placeholder-mismatch` | warning | The languages of a key use different placeholders, so an argument would be lost in one of them |
| `i18n/empty-key` | warning | A row has no key: it is ignored |
| `i18n/extra-column` | warning | A row has more values than the header has columns: the extra ones are dropped |
| `i18n/empty-csv` | warning | The file declares no key |

> [!TIP]
> Write `todo` in a cell while a translation is missing: `cn validate` lists every one left.

## Next steps

- [Build a React app](react.md): the rest of what `@codenotch/react` offers.
- [Render emails and PDFs](../renderings.md): the templates of your processes.
- [`cn generate`](../../cli/generate.md): `cn generate i18n` writes the classes on demand.
