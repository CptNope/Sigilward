# Architecture decision records

ADRs capture *why* the code is the way it is: the context at the time, the options weighed, and what we gave up. Write one whenever a change is hard to reverse, touches several modules, or affects saves, worlds or hosting.

## Index

| # | Decision | Status | Version |
| ---: | --- | --- | --- |
| [0001](0001-vanilla-es-modules-no-build.md) | Ship vanilla ES modules with no build step | Accepted | 0.1.0 |
| [0002](0002-canvas-oblique-row-renderer.md) | Draw the world with a Canvas 2D oblique renderer in row order | Accepted | 0.1.0 |
| [0003](0003-shared-state-object.md) | Keep runtime state in one shared `G` object | Accepted | 0.1.0 |
| [0004](0004-vector-placeholders-sprite-override.md) | Draw vector placeholders, overridable per key by a sprite manifest | Accepted | 0.1.0 |
| [0005](0005-seeded-world-percentile-thresholds.md) | Generate the world from a seed, using percentile thresholds | Accepted | 0.1.0 |
| [0006](0006-separate-rng-streams.md) | Place post-launch world features from their own RNG streams | Accepted | 0.2.0 |
| [0007](0007-localstorage-saves-and-migration.md) | Save to localStorage under a versioned key, with forward migration | Accepted | 0.1.0 / 0.3.1 |
| [0008](0008-shared-fight-brain.md) | One `fight()` brain for foes, beasts and companions | Accepted | 0.1.0 |
| [0009](0009-ground-marker-telegraphs.md) | Telegraph area attacks with timed ground markers | Accepted | 0.2.0 |
| [0010](0010-companions-copy-mount-capabilities.md) | Companions copy the player's mount capabilities and ride alongside | Accepted | 0.1.0 / 0.2.0 |
| [0011](0011-subdue-before-tame.md) | Wild beasts are subdued, never killed outright, before taming | Accepted | 0.1.0 |
| [0012](0012-procedural-webaudio.md) | Generate placeholder sound and music with WebAudio | Accepted (placeholder) | 0.1.0 / 0.3.0 |
| [0013](0013-rename-to-sigilward.md) | Rename the game from Kinbound to Sigilward | Accepted | 0.3.1 |
| [0014](0014-branch-pr-and-pages-from-main.md) | Work in branches and PRs; deploy GitHub Pages from `main` | Accepted | 0.3.1 |
| [0015](0015-dungeon-scene-swap.md) | Run dungeons as a swapped-in world, not a second engine | Accepted | 0.4.0 |
| [0016](0016-data-driven-side-quests.md) | Write side quests as data with a fixed set of step types | Accepted | 0.5.0 |
| [0017](0017-story-before-sprites.md) | Ship the story milestone before the sprite pass | Accepted | 0.5.0 |
| [0018](0018-companion-progression-on-the-party.md) | Store companion progression on the party record; derive stats at spawn | Accepted | 0.6.0 |
| [0019](0019-any-player-drives-any-body.md) | Let any player drive any party member, tracked by key | Accepted | 0.7.0 |
| [0020](0020-art-direction-slice.md) | Slice AI-assisted sprites against polished vector, with no paid art | Accepted | 0.7.0 |
| [0021](0021-art-styles-as-a-setting.md) | Make the art style a per-browser setting; render polished vector through caches | Accepted | 0.8.0 |
| [0022](0022-floors-puzzles-and-fallback-pathing.md) | Grow dungeons inside the swapped-world scene: cached floors, puzzles as dungeon data, A* only as a fallback | Accepted | 0.9.0 |
| [0023](0023-settings-offline-and-ci.md) | One settings module; offline play through a network-first service worker; CI with Node tooling but no build | Accepted | 0.10.0 |
| [0024](0024-pose-guides-and-sprite-forge.md) | Make sprites by repainting the game's own pose guides with ComfyUI; a Sprite Workshop in the game; a Wardrobe for players | Accepted | 0.11.0 |

## How the decisions connect

```mermaid
flowchart TD
  A1[0001 No build] --> A2[0002 Row renderer]
  A1 --> A3[0003 Shared G]
  A2 --> A4[0004 Sprite override]
  A5[0005 Seeded world] --> A6[0006 Separate RNG streams]
  A5 --> A7[0007 Save deltas]
  A6 --> A7
  A13[0013 Rename] --> A7
  A8[0008 Shared fight brain] --> A9[0009 Ground markers]
  A8 --> A11[0011 Subdue before tame]
  A10[0010 Ride alongside] --> A8
  A1 --> A14[0014 PRs + Pages]
  A1 --> A12[0012 WebAudio]
  A3 --> A15[0015 Dungeon scene swap]
  A6 --> A15
  A3 --> A16[0016 Data-driven quests]
  A7 --> A16
  A1 --> A16
  A4 --> A17[0017 Story before sprites]
  A10 --> A18[0018 Party progression]
  A16 --> A18
  A17 --> A18
  A8 --> A19[0019 Any player, any body]
  A18 --> A19
  A17 --> A20[0020 Art slice]
  A4 --> A20
  A20 --> A21[0021 Art styles setting]
  A2 --> A21
  A15 --> A22[0022 Floors, puzzles, A*]
  A6 --> A22
  A8 --> A22
  A21 --> A23[0023 Settings, offline, CI]
  A1 --> A23
  A6 --> A23
  A20 --> A24[0024 Pose guides, Workshop, Wardrobe]
  A4 --> A24
  A21 --> A24
```

## Proposed

Decisions we expect to need soon:

| Topic | Trigger |
| --- | --- |
| Generator versioning | If a world-shape change is ever unavoidable ([ADR-0006](0006-separate-rng-streams.md)) |
| Sprite sheet conventions | 0.12: once the [slice scorecard](../art/SLICE.md#scorecard) is filled in, record the winning style, frame size, anchor and palette ([ADR-0020](0020-art-direction-slice.md), [ADR-0024](0024-pose-guides-and-sprite-forge.md)) |
| Online sync model | Before any online co-op work ([ADR-0019](0019-any-player-drives-any-body.md)) |
| Save slots | 0.12: how slots share one localStorage budget and migrate the current save |
| A formal `Scene` interface | When a third scene type (interiors, sky) arrives ([ADR-0015](0015-dungeon-scene-swap.md)) |

## Writing a new ADR

1. Copy [template.md](template.md) to `NNNN-short-title.md` (next number, kebab-case).
2. Fill in the context, decision, alternatives and consequences. Add a diagram if the shape matters.
3. Add a row to the index above and link it from the PR.
4. ADRs are immutable once accepted: to change course, write a new one and mark the old one *Superseded by ADR-NNNN*.
