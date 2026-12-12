# Contributing to Sigilward

Thanks for helping. This guide covers how the code is organised, the rules that keep saves and worlds stable, step-by-step recipes for common additions, and the checklist every pull request should pass.

## Ground rules

| Rule | Why |
| --- | --- |
| **No build step, no runtime dependencies** | The repo serves as-is from GitHub Pages or any static host ([ADR-0001](docs/adr/0001-vanilla-es-modules-no-build.md)); `package.json` only pins the tools CI runs ([ADR-0023](docs/adr/0023-settings-offline-and-ci.md)) |
| **A new file the game loads goes in `sw.js`** | Offline play caches only what `SHELL` lists; CI fails if a module is missing |
| **Nothing from another origin** | Fonts and everything else are self-hosted so the game works offline |
| **Tunables live in `src/data.js`** | One place to balance; `docs/DATA-TABLES.md` is generated from it |
| **Never change an existing world RNG stream** | Old saves must open on the same world ([ADR-0006](docs/adr/0006-separate-rng-streams.md)) |
| **Saves only grow** | Add fields with defaults, never rename or drop them without a migration ([docs/SAVE-FORMAT.md](docs/SAVE-FORMAT.md)) |
| **Every drawable has a sprite key** | New art goes through `drawSprite` with a vector fallback ([ADR-0004](docs/adr/0004-vector-placeholders-sprite-override.md)) |
| **Big decisions get an ADR** | See [docs/adr/README.md](docs/adr/README.md) |

## Workflow

```mermaid
gitGraph
  commit id: "main"
  branch feature/dungeons
  checkout feature/dungeons
  commit id: "generator"
  commit id: "scene switch"
  commit id: "docs + changelog"
  checkout main
  merge feature/dungeons id: "PR merged"
  commit id: "tag v0.4.0" type: HIGHLIGHT
```

1. Branch from `main`: `feature/…`, `fix/…`, `docs/…` or `balance/…`.
2. Make the change, keeping commits focused.
3. Update `CHANGELOG.md` under **[Unreleased]**.
4. If you touched `src/data.js`, run `node tools/gen-data-tables.mjs` and commit the regenerated `docs/DATA-TABLES.md`.
5. Run the [playtest checklist](docs/TESTING.md#playtest-checklist).
6. Open a PR into `main`. GitHub Pages deploys from `main` once it merges.

## Code conventions

| Topic | Convention |
| --- | --- |
| Modules | ES modules, named exports; `main.js` is the only entry point |
| Shared state | Mutate the `G` object from `state.js`; don't add module-level game state ([ADR-0003](docs/adr/0003-shared-state-object.md)) |
| Circular imports | Allowed only for functions called at runtime, never at module top level |
| Units | World units (1 tile = 32). Screen maths only in `render.js` and `art.js` |
| Time | Seconds as floats; every update takes `dt` |
| Randomness | `Math.random` for moment-to-moment play; `rng(seed)` for anything that must repeat (world, shops, bounties) |
| Text in the DOM | Escape with `esc()` before it goes into `innerHTML` |
| Formatting | 2-space indent, single quotes, semicolons, lines kept to a reasonable width |
| Comments | Explain *why*, not what; mark new systems with a version banner (`// v0.3 systems`) |

## Recipes

### Add a foe

```mermaid
flowchart LR
  A[ENEMIES entry<br/>data.js] --> B[Add key to SPAWN<br/>and/or DEN_TYPES]
  B --> C[Art: case in drawEntity<br/>or HUM/QUAD style]
  C --> D[ENTITY_H height<br/>art.js]
  D --> E[gen-data-tables]
  E --> F[Playtest]
```

1. Add the stats to `ENEMIES` in `src/data.js`. `kind` is `melee`, `ranged` (needs `proj`) or `charger`.
2. List the key in `SPAWN[biome]` (wild spawns) and/or a `DEN_TYPES[*].spawn`.
3. Art: humanoids add a style to `HUM` in `art.js`; four-legged creatures add to `QUAD`; anything else gets a drawing function and a `case` in `drawEntity`.
4. Set its height in `ENTITY_H` so health bars sit right.
5. Regenerate the data tables and playtest.

### Add an ally

1. Add the stats to `ALLIES` and a skill to `ALLY_SKILLS` in `data.js`.
2. Add a humanoid style to `HUM` in `art.js` and a horse colour to `ALLY_HORSE`.
3. Add the skill's trigger and effect as a branch in `companionSkill()` in `game.js`.
4. Since 0.6: a loyalty-3 skill in `ALLY_SKILLS2` with a branch in `companionSkill2()`; talk lines in `ALLY_TALK` and a personal quest with giver `ally:<key>` in `story.js`; and a few `BANTER` entries with the other allies.
5. The Inn and Party panels pick the ally up automatically, and switching and co-op can drive them with no extra code (a player pressing their skill calls `companionSkill(c, 0, true)`: make sure the branch works with `force`).

### Add a pet

1. Add the beast to `BEASTS` (with the `biomes` it spawns in) and a bond-3 skill to `PET_SKILLS` in `data.js`.
2. Draw it: a `QUAD` entry in `art.js` for four-legged animals (the Crag Ram is one), or a function plus a `case` in `drawEntity` (the Mire Toad and Tidecrab), and a height in `ENTITY_H`.
3. Add the skill as a branch in the pet part of `companionSkill()`.
4. Spawning, taming, bonds and the Party panel need nothing else.

### Add a Warden

1. **Append** to `WARDENS` in `data.js`, never insert. Placement walks this list with one RNG stream, so appending leaves existing Wardens where they are.
2. Write the art function and add a `case` in `drawEntity`, and set its height in `ENTITY_H`.
3. Patterns are chosen from `slam`, `roots`, `rain`, `summon`, `spit`, `nova`, `charge` and `burrow`. A new pattern needs a case in `startPattern()` and, if it has a wind-up, in `bossStrike()` and `drawTelegraph()`.
4. Update `STORY` and the "of 5" counts if the total changes.

### Add a side quest or villager

Everything is in `src/story.js`; no engine code needed for the existing step types. Follow the recipe in [docs/STORY.md](docs/STORY.md#adding-a-quest), then play it through once with the headless pattern in [TESTING](docs/TESTING.md#story-and-quests). A new step type means a case in `enterStep`, `sideProgress` and, for events, a hook, plus a row in ADR-0016's table in a new ADR.

### Add a dungeon theme

1. Add a den type to `DEN_TYPES` and `DEN_BY_BIOME`, a name to `DUNGEON_NAMES`, and a Den Lord to `DEN_LORDS` (same fields as a Warden plus `size`, `proj`, `fx`).
2. Give it clutter in `DECOR` in `world.js` (any prop ids, including the dungeon props 11–15).
3. Give it a floor tint in `TINT`, and add it to `DEEP_DENS` if it should have two floors.
4. Dungeon layout is seeded per den, so changing the 0.4 steps of `genDungeon` changes *every* dungeon. Dungeons aren't saved, so that's allowed, but prefer adding to `underStone()`, which has its own stream, and note any change in the changelog.

### Add a world feature (nodes, ruins, camps…)

Write a new `placeX(W, seed)` that uses **its own** `rng(seed * K + C)` and call it **after** every existing placement step in `genWorld`. Check that `dens`, `chests` and `shrines` are byte-identical for a few seeds before and after (see [docs/TESTING.md](docs/TESTING.md#world-fingerprint-check)).

### Add a sprite sheet

1. Generate frames on a flat #FF00FF background ([prompts](docs/art/SLICE.md)). Check the tool's licence allows commercial use and a public repo.
2. Open `tools/sprite-studio.html`, load the frames, set the kind and frame size, and export.
3. Put the PNG in `assets/sprites/` and paste the manifest entry into `manifest.json`.
4. Run `node tools/lint-sprites.mjs`, reload the game and press V until it says Sprites.

### Add a setting

1. Add it with its default to `DEFAULTS` in `src/settings.js`.
2. Read `S.yourSetting` where it applies; if something must react when it changes, use `onSetting`.
3. Add a row to the right tab in `settingsBody()` in `ui.js` (`opt(key, value, label)` makes the buttons).
4. Document it in [SAVE-FORMAT](docs/SAVE-FORMAT.md) (the settings key) and the changelog.

### Add a dungeon hazard

1. Add the den type and hazard name to `DEN_HAZARD` in `world.js`, and a number in `HAZ` if it's a new kind.
2. Paint it in `underStone()`, using `free(i)` so it never covers bars, levers, plates, chests, traps or room centres.
3. Give it a rule in `underStoneTick()` (game.js) and a look in `drawHazardTile()` (art.js). If it blocks movement, add it to `blockedAt`.
4. Check the generator test still finds a path from the entrance to the deepest room on every floor ([TESTING](docs/TESTING.md#dungeons-09)).

### Add a biome

This is the largest change: there are biome indices in `data.js` (`B`, `BIOME`, `SPAWN`, `DEN_BY_BIOME`, `WEATHER_BY_BIOME`, `MATS.biomes`, `BEASTS.biomes`), in `world.js` (classification) and in `render.js` (colour tables). New biomes must take a **new index at the end**; never renumber. Classification changes shift the world, so they need a save-format bump. Write an ADR first.

## Pull request checklist

- [ ] Branch is up to date with `main`
- [ ] `npm test` passes (CI runs it too)
- [ ] `CHANGELOG.md` updated under [Unreleased]
- [ ] `docs/DATA-TABLES.md` regenerated if `data.js` changed
- [ ] No new world RNG consumption in existing steps
- [ ] Old save (from the previous release) still loads
- [ ] No console errors in the playtest checklist
- [ ] New drawables have a sprite key, listed in `assets/sprites/SPRITES.md`, and look right in all three art styles (press V)
- [ ] `node tools/lint-sprites.mjs` passes if any sheet or the manifest changed
- [ ] ADR added or updated if the change is architectural
