# ADR-0023: One settings module; offline play through a network-first service worker; CI with Node tooling but no build

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Version** | 0.10.0 |
| **Deciders** | Jeremy, Claude |

## Context

Steady Hands adds a settings panel (accessibility, rebinding, co-op), offline play and automated checks. Three questions came up:

1. **Where do settings live?** 0.8 put the art style in `sigilward.settings.v1`, written directly by `art.js` ([ADR-0021](0021-art-styles-as-a-setting.md)). A second writer would overwrite the first.
2. **How does the game work offline?** It loaded fonts from Google Fonts and had no service worker. It's served from GitHub Pages, and also as a claude.ai artifact, where service workers are blocked.
3. **How do checks run on every PR without breaking "no build step"** ([ADR-0001](0001-vanilla-es-modules-no-build.md))?

## Decision

**`src/settings.js` owns the settings key.** It loads once, validates each field against its default, and exposes `S` (live values), `setSetting(k, v)` (save and notify) and `onSetting(fn)`. `art.js`, `input.js`, `render.js` and `ui.js` read `S`; nothing else touches the key. Settings never go in a save or a save code.

```mermaid
flowchart LR
  LS[(sigilward.settings.v1)] --> SET[settings.js<br/>S · setSetting · onSetting]
  SET --> ART[art.js<br/>art style]
  SET --> IN[input.js<br/>keymap rebuilt from defaults + overrides]
  SET --> R[render.js<br/>shake · flashes · danger colour]
  SET --> UI[ui.js<br/>text size · captions · panel]
  UI -- setSetting --> SET
```

**Bindings are overrides, not a copy.** `input.js` keeps the defaults and rebuilds the live keymap whenever a binding setting changes: an action's keyboard codes or controller buttons are replaced only if the player rebound them. A new binding is taken away from any other action that had it. Mouse buttons, touch buttons, Esc, N and B can't be rebound, so you can't lock yourself out of the menu.

**Offline play is network-first.** `sw.js` precaches the app shell (every module, the stylesheets, fonts, icons and manifests) and then serves every same-origin request from the network, falling back to the cache. A deploy is picked up on the next online visit; there's no "new version available" dance. Fonts are self-hosted (Alegreya SC and Sans, OFL, Latin subset, 157 KB). The worker registers only on `*.github.io` and localhost; `?nosw` skips it.

**CI uses Node for tools only.** `package.json` exists to pin Playwright for the smoke test; the game still loads straight from the files, and Pages still serves the repo as is. Two scripts run on every PR:

| Script | Checks | Time |
| --- | --- | --- |
| `tools/check.mjs` | every file parses; world fingerprint against `tools/fingerprint.expected.txt`; `DATA-TABLES.md` current; sprite manifest valid; dungeon invariants (path to the deepest room, vault barred yet openable, floor 1 of 2 has stairs and no lord) over 144 floors; the service worker caches every module and font, and nothing loads from another origin | about 2 s |
| `tools/smoke.mjs` | headless Chromium: title, new game, walk and fight, every panel, the settings tabs, art styles, a two-floor dungeon, save and continue, a phone viewport; fails on any page or console error | about 12 s |

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **One settings module** | **Chosen:** one writer, validated fields, change notifications |
| Each module keeps its own key | Rejected: more keys to clear, no single place to reset |
| Cache-first service worker | Rejected: players would run stale code after a deploy until a second reload |
| A build step (bundler, hashed assets) for caching | Rejected: breaks ADR-0001 for little gain at this size |
| Running the old Python playtests in CI | Rejected: they assume a local Chrome and take minutes; the smoke test covers the same paths in seconds |
| CSS `transform: scale` for text size | Rejected: breaks fixed positioning; `zoom` keeps layout and hit areas right |

## Consequences

**Good:** accessibility options in one place; the game installs and plays offline from Pages; a PR that changes the world, breaks a module, forgets to cache a new file or loads an external resource fails CI.

**Bad:** a new module must be added to `sw.js` (CI catches it). CSS `zoom` needs a recent browser (Chrome, Edge, Safari, Firefox 126+); older ones just ignore the text size. The smoke test doesn't cover controllers or co-op; those still rely on the manual scripts in [TESTING](../TESTING.md).

**Follow-ups:** save slots and an auto-backup reminder; ground chunk caching and profiling on a budget phone; controller and co-op steps in the smoke test using a fake gamepad.
