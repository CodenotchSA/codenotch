# Make an app installable

An app whose manifest has a `pwa` section can be installed on a phone or a computer: it opens
from its own icon, in its own window, and its page opens even without a network. This page
shows how to describe the installed app, what the build adds to it, and what works offline.

## Before you begin

- An app: see [Web apps in a project](README.md).
- Two square PNG icons, of 192×192 and 512×512 pixels, or one SVG icon.

## Describe the installed app

The app of a new project already has a `pwa` section, with one icon: `assets/logo.svg`, the
Codenotch mark, of sizes `any`. Complete the section in the app's manifest,
`apps/index.manifest.json`, and give the app your own icons:

```json
{
    "app": { "name": "index" },
    "html": { "title": "Expenses" },
    "pwa": {
        "name": "Expenses",
        "short_name": "Expenses",
        "start_url": "./",
        "display": "standalone",
        "theme_color": "#2563eb",
        "background_color": "#ffffff",
        "icons": [
            { "src": "assets/logo192.png", "sizes": "192x192", "type": "image/png" },
            { "src": "assets/logo512.png", "sizes": "512x512", "type": "image/png" }
        ]
    }
}
```

The `pwa` section is the app's [web app
manifest](https://developer.mozilla.org/en-US/docs/Web/Manifest): the build writes it into the
app, and the runtime serves it to the browser. The keys you need most:

| Key | What it is |
| --- | --- |
| `name` | The name of the installed app |
| `short_name` | The name under its icon, where space is short |
| `start_url` | Where it opens. `./` is the app's own address |
| `display` | `standalone` for a window of its own, `fullscreen`, `minimal-ui`, or `browser` for a normal tab |
| `theme_color` | The color of the window's title bar |
| `background_color` | The color shown while the app starts |
| `icons` | The icons of the installed app, each with its `src`, `sizes` and `type` |

Every key the section accepts is in the [manifest reference](../../reference/manifest.md#pwa).

- **A key you leave out gets a default from the build**: `name` and `short_name` are the app's
  `displayName`, else its name, `start_url` and `scope` are `./`, and `display` is
  `standalone`. A `display` of `browser` opens the app in a normal tab, and Chrome and Edge do
  not offer to install it.
- **Give a 192×192 and a 512×512 icon**, or one icon whose `sizes` is `any`, such as an SVG.
  Browsers offer to install an app only then.
- **Each `src` is a file of the project**, written from the folder of the app manifest or from
  the project's root, without `..`: `assets/logo192.png` is the file `assets/logo192.png` of the
  project. An `https:` address works too.

## Deploy and install

```bash
cn project refresh
```

The build says that the app is installable:

```text
✓ App 'index' made installable: web manifest and service worker (5 file(s) cached for offline use)
```

Open the app from the runtime, such as `http://127.0.0.1:5005/expenses/`. The browser offers to
install it, from its address bar or its menu depending on the browser. An app that requires
sign-in installs too: only its page asks the user to sign in.

`cn react dev` serves no service worker: try installation on the app the runtime serves.

## What the build adds

For an app with a `pwa` section, the build writes the web manifest, `manifest.webmanifest`,
links it from the page, sets the page's theme color from `theme_color`, and adds a service
worker, which the page registers.
The service worker:

- keeps every file of the app, its scripts, styles and images, in the browser's cache, and
  serves them from there;
- fetches the page from the runtime each time, and keeps its last copy for when there is no
  network;
- shows the notifications your processes send, and on a click takes the app to the address of
  the notification: see [Send push notifications](push-notifications.md).

Each build gives the cache a new name. A user gets a new version of the app as soon as they
open it again with a network.

The icon of the browser tab is `app.logoURL` of the manifest, or else the smallest of the
`pwa` icons.

## What works offline

Without a network, the installed app opens with the page and the files of the last visit.
Everything that reaches the runtime fails: `startProcess` throws, and the reads of tables and
document stores reject. Catch these errors and tell the user that the app is offline.

## Warnings

The build warns about what keeps a browser from installing the app, without failing:

```text
✓ PWA icon "logo512.png" not found in the project (looked next to the app manifest, then from the project root): the installed app will miss it.
```

`cn validate` checks the `pwa` section before you deploy: the icons, their sizes and types,
the `display` values, the colors, and `lang`, which must be one of the project's languages. The
[manifest reference](../../reference/manifest.md#what-cn-validate-reports) lists each message.

An app that does not need to be installed loses nothing without its `pwa` section: remove it,
and the build adds neither web manifest nor service worker.

## Next steps

- [Send push notifications](push-notifications.md): reach the users of the app, even when it
  is closed.
- [Manifest reference](../../reference/manifest.md#app-manifest): every key of an app manifest.
