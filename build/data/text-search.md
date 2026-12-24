# Search text by words and by meaning

A text column declared searchable is searched as a search box does: by the words it holds, with
`Matches`, `Rank` and `Highlight`, and, when you ask for it, by meaning with `Near`, which finds
the texts that say the same thing in other words. This page shows how to declare such a column,
how to write each search, and what each database does.

## Before you begin

- A table to search: see [Declare a table](tables.md).
- How a query is written: see [Query your data](queries.md).
- For the search by meaning, an administrator names an embedding model in the portal, under
  **Configuration → Search**: see [System and configuration](../../portal/configuration.md).

## Declare a searchable column

Add `.searchable()` to a `p.string()` or a `p.text()` column, with the language of its words:

```ts
// tables/article.table.ts
import { defineEntity, type InferEntity, p } from '@codenotch/orm';

export const Article = defineEntity({
    name: 'Article',
    properties: {
        Id: p.uuid().primary(),
        Title: p.string().maxLength(200),
        Body: p.text().searchable({ language: 'en' }),
    },
});

export type IArticle = InferEntity<typeof Article>;
```

- `language` is the ISO 639-1 code of the language, in lower case, without a region: `'en'`,
  `'fr'`, `'de'`, `'it'`, `'es'`… The codes are `ar`, `ca`, `da`, `de`, `el`, `en`, `es`, `eu`,
  `fi`, `fr`, `ga`, `hi`, `hu`, `hy`, `id`, `it`, `lt`, `ne`, `nl`, `no`, `pt`, `ro`, `ru`, `sr`,
  `sv`, `ta`, `tr` and `yi`.
- Without `language`, it is `'simple'`: the words are read as written.
- Only `p.string()` and `p.text()` take `.searchable()`.
- On PostgreSQL, the deployment creates a full-text index for the column. Never create one by
  hand: the next deployment would be refused, see [Change a table
  safely](schema-changes.md#an-index-added-by-hand).

## Search by words

```ts
// processes/search-articles.process.ts
import { process } from '@codenotch/process';
import { Article } from '../tables/article.table';

export const searchArticles = process({
    id: 'SearchArticles',
    auth: { scope: 'internal' },
    run: async (ctx, input: { search: string }) => {
        return await ctx.table(Article)
            .filter(a => a.Body.Matches(input.search))
            .select(a => ({
                title: a.Title,
                rank: a.Body.Rank(input.search),
                snippet: a.Body.Highlight(input.search),
            }))
            .orderBy('rank', 'DESC')
            .limit(10)
            .run();
    },
});
```

`Matches(search)` keeps the rows whose text holds the words of the search. The search is what
your user typed:

| The search | Keeps the rows holding |
| --- | --- |
| `terminate contract` | Every word |
| `"end the contract"` | The phrase, as written |
| `contract -fee` | `contract`, and not `fee` |
| `fee or office` | Either word |

A search that holds no word, only spaces or punctuation, keeps no row.

- `Rank(search)` scores the match, higher for a better one, `null` for a row without text.
  Compare the ranks of one search only, and sort by them, the best first.
- `Highlight(search)` gives the passage that holds the words, ready to show in a page: the text
  is escaped for HTML, and each word found is wrapped in `<mark>…</mark>`. A text of up to 35
  words comes back whole, a longer one as a passage of at most 35 words. Put it in `select`
  only, never in a condition or a sort.

How the words are read depends on the database:

| Database | How a search reads the words |
| --- | --- |
| PostgreSQL | In the column's language, with its full-text index: `terminate` finds `terminating`, and the most common words, such as `the`, are left out |
| SQL Server, MySQL, SQLite, DuckDB | As written, in any letter case: `contract` finds `contracts`, but `terminate` does not find `terminating` |

Your local runtime keeps its data in SQLite: test a search on the database you deploy to.

## Search rows in several languages

When the rows of a table are not all in one language, keep the language of each row in a column,
and name that column in `languageFrom`:

```ts
// tables/article.table.ts
Language: p.enum(['en', 'fr', 'de', 'it']).nullable(),
Body: p.text().searchable({ languageFrom: 'Language' }),
```

You search as before, with `Matches`, `Rank` and `Highlight`. On PostgreSQL, each row is read in
its own language: `stocker` finds a French article holding `stockées`.

- `languageFrom` replaces `language`: a column takes one or the other.
- The column it names is a `p.enum()` of the language codes above.
- **You say the language of each row** when you write it. The runtime does not detect it.
- A row without a language is searched as written.
- To search one language, filter on the column too:

  ```ts
  .filter(a => a.Language.Equal('fr'))
  .filter(a => a.Body.Matches(input.search))
  ```

## Search by meaning

A column declared with `meaning: true` is also searched by meaning: `ending an agreement` finds
`terminate the contract`, though they share no word. In the `Article` table above, declare
`Body` this way:

```ts
// tables/article.table.ts
Body: p.text().searchable({ language: 'en', meaning: true }),
```

Then, in a process:

```ts
const closest = await ctx.table(Article)
    .select(a => ({ title: a.Title, score: a.Body.Near(input.search) }))
    .orderBy('score', 'DESC')
    .limit(10)
    .run();
```

`Near(search)` scores how close the meaning of the row's text is to the search's, from -1 to 1,
higher for a closer one. Sort by it, the closest first, with a limit.

- **The runtime makes a vector of each text after the write**, in the background, with the
  embedding model named under **Configuration → Search**. A write never waits for the model, and
  never fails because of it. A row written a moment ago may not have its vector yet: its `Near`
  is `null`, and a query sorted by `Near` with a limit leaves it out. A row without text has no
  vector.
- **A vector is made of the first 8,000 characters of the text.** The rest of a longer text is
  not searched by meaning.
- **Each search asks the model for the vector of the search.** The vectors of the texts and of
  the searches count on the `llm.tokens.input` meter of the project whose table is searched, and
  a cap on that meter stops both. See [Usage meters](../monetization/meters.md#the-runtimes-meters).
- **The search by meaning runs on PostgreSQL and on SQLite.** PostgreSQL needs its pgvector
  extension, 0.8.0 or later, and finds the closest rows through an index; without it, the
  deployment is refused with `CNQL065`. On PostgreSQL, a model's vectors hold at most 2,000
  numbers: for a Gemini model that makes longer ones, an administrator sets the size, see
  [System and configuration](../../portal/configuration.md#the-search-tab). SQLite compares the
  search with every row: keep it for small tables. SQL Server, MySQL and DuckDB refuse a column
  searched by meaning when you deploy (`CNQL043`).
- **No model, no deployment.** Until a model is named, a deployment with a column searched by
  meaning is refused:

  ```text
  The column 'Article.Body' is searched by meaning, and the search by meaning is not set up on this server: name the model that makes its vectors in the portal, Configuration > Search, then deploy again.
  ```

- **A project keeps the model its vectors were made by.** When the setting names another model,
  the searches by meaning of the projects whose vectors the previous model made are refused, and
  **Configuration → Search** lists those projects. Rebuild their vectors there (**Rebuild**, or
  `cn runtime search rebuild <project>`), or name the previous model again to search them:

  ```text
  The vectors of '<project>' were made by <model>, and the server searches with <other-model>: they need a rebuild (Configuration > Search).
  ```

  `<project>` is the project, `<model>` the model its vectors were made by, and `<other-model>`
  the model the setting names.

## Rules of a search

- **Only a searchable column is searched.** `Matches`, `Rank` and `Highlight` on another column
  throw when you build the query, and so does `Near` on a column not searched by meaning:

  ```text
  Notes.Matches(): Notes is not searchable — declare it p.text().searchable() or p.string().searchable() to search its words.
  ```

- **A write never searches.** A bulk write that filters with `Matches` is refused: find the rows
  with a query, then write them.
- **An app searches too.** A query of an app takes the same conditions and functions, with the
  rights of its visitor. See [Build a React app](../apps/react.md).
- **In a process test**, the search by words runs for real. The search by meaning is simplified
  and uses no AI: a text is as close to a search as the words they share, and the rows a test
  writes are searchable at its next step. Test that a query runs and ranks the rows; judge the
  meaning on a real runtime.
- **In CNQL**, the same searches are written `Matches`, `<Rank>`, `<Highlight>` and `<Near>`: see
  [CNQL](../../reference/cnql.md#search).

## Next steps

- [Query your data](queries.md): combine a search with other conditions, sort and page.
- [Tables and queries](../../reference/orm.md): every condition and function.
- [Change a table safely](schema-changes.md): what a deployment does with a new searchable column.
