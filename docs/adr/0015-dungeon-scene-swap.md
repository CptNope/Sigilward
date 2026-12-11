# ADR-0015: Run dungeons as a swapped-in world, not a second engine

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.4.0 |
| **Deciders** | Jeremy, Claude |

## Context

0.4 adds a dungeon under every broken den. Every system (renderer, collision, AI, markers, minimap, fog) reads `G.world` and indexes tiles with the global `WW × WH` grid. A separate dungeon engine would duplicate most of that. Dungeons must not corrupt the overworld's fog, loot, mounts or save. They must also survive a reload or a death underground without stranding the player in coordinates that only make sense in the dungeon.

## Decision

A dungeon is a **world-shaped object** built by `genDungeon(seed, den, level)`. It has the same arrays (`biome`, `level`, `prop`…) at the full 320×320 size, but only a 56×56 corner is carved. Entering and leaving swaps it in and out:

```mermaid
sequenceDiagram
  participant P as Player
  participant G as game.js
  participant S as G (state)
  P->>G: E at a broken den → enterDungeon(den)
  G->>S: stash surface {world, fog, loot}
  G->>S: G.world = genDungeon(seed, den, lvl), G.fog = fresh, G.scene = 'dungeon'
  G->>S: keep only player and companions, spawn brood and warded Den Lord
  Note over S: renderer, collision, AI, markers, minimap run unchanged
  P->>G: E at a way up → exitDungeon()
  G->>S: restore surface world, fog and loot, G.scene = 'world'
  G->>S: player placed just outside the den
```

The rules that keep it safe:

| Concern | Rule |
| --- | --- |
| Tiles | Two new biomes, **appended** (`CAVE = 10`, `CAVEWALL = 11`). Walls sit at level 3, so they draw as raised blocks with faces and block on-foot movement |
| Fliers and climbers | `blockedAt` rejects `CAVEWALL` before checking `fly` or `climb` |
| Overworld systems | The spawner, weather and fast travel are skipped while `G.scene === 'dungeon'`; mounts wait outside |
| Determinism | The layout comes from `rng(seed·31 + den.id·101 + 5)`, so the same den always gives the same dungeon. The overworld is untouched (fingerprint identical to 0.3.1) |
| Saving underground | The save records the **surface position by the den** and the surface fog, so a reload puts you outside. Progress underground isn't saved until the Den Lord falls (`delved`) |
| Death underground | `respawn()` calls `exitDungeon(true)` before moving you to your last shrine or inn |
| Ids | Dungeon chest ids are strings (`d24-hoard`), so they can never collide with numeric overworld chest ids in `opened` |

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Swap a world-shaped object | Reuses every system; small diff | Allocates under 1 MB of typed arrays per entry | **Chosen** |
| Carve dungeons into the overworld grid | No swap | Would change the overworld and break saves ([ADR-0006](0006-separate-rng-streams.md)) | Rejected |
| A separate dungeon engine and renderer | Freedom for a different look | Duplicates the renderer, collision and AI | Rejected |
| Parameterise `WW`/`WH` per world | Smaller arrays | Touches every index expression in the codebase | Maybe later |

## Consequences

**Good:** one renderer and one AI. Dungeons get markers, telegraphs, companions and night lighting for free. A dungeon is about 100 lines of generator plus about 100 lines of scene code.

**Bad:** each entry allocates seven world-sized typed arrays (under 1 MB, freed on exit). Systems that read overworld-only lists must guard on `G.scene` (spawner, weather, travel, mount, map overlays).

**Follow-ups:** if more scene types arrive (interiors, the sky), formalise a `Scene` interface with `enter`, `tick` and `exit` hooks instead of `if (G.scene === …)` checks.
