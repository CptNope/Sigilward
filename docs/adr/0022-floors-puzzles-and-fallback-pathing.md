# ADR-0022: Grow dungeons inside the swapped-world scene: cached floors, puzzles as dungeon data, A* only as a fallback

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Version** | 0.9.0 |
| **Deciders** | Jeremy, Claude |

## Context

Under Stone adds second floors, sealed vaults with levers and pressure plates, secret rooms, floor hazards and better companion pathing. Three questions came up:

1. **Is a second floor a new scene type?** The roadmap said to formalise a `Scene` interface "before adding a third scene type" ([ADR-0015](0015-dungeon-scene-swap.md)).
2. **Where do puzzle and hazard state live, and are they saved?** Saves don't record anything below ground until the Den Lord falls (`delved`).
3. **How do companions get around bars, holes and long corridors?** Steering (`step()` tries ±0.8 and ±1.5 rad) fails on L-shaped routes, and the 640-unit teleport hides it.

## Decision

**A floor is another dungeon world, not another scene.** `genDungeon(seed, den, lvl, depth, floors)` builds each floor; `goFloor(n)` swaps it into `G.world` exactly as entering a dungeon does. `G.scene` stays `dungeon`, so the `Scene` interface is still deferred: nothing new needs it.

**Floors are cached for the length of a visit.** Leaving a floor stores its world, fog, remaining foes and loot in `G.dungeon.cache[n]`, so going back up finds the bars you opened and the foes you killed. Leaving the dungeon drops the cache, as before.

```mermaid
stateDiagram-v2
  [*] --> Floor1: enterDungeon (generate + cache)
  Floor1 --> Floor2: stairs down (generate or restore)
  Floor2 --> Floor1: stairs up (restore from cache)
  Floor2 --> Surface: Den Lord falls → way up
  Floor1 --> Surface: way up at the entrance
  Surface --> [*]: cache dropped
```

**Puzzles, secrets and hazards are fields on the dungeon world** (`door`, `doorShut`, `levers`, `plates`, `vault`, `cracks`, `haz`, `crumble`, `rests`), generated from their own stream, `rng(seed·31 + den.id·101 + 9 + depth·13)` ([ADR-0006](0006-separate-rng-streams.md)). Floor 1 still uses the 0.4 stream for its rooms, traps and brood, so every first floor is identical to 0.8 (102 of 102 checked). Collision reads `door` and `haz` directly in `blockedAt`, so foes, companions and the hero all respect bars and holes with no special cases.

**The save format doesn't change.** Below-ground state stays unsaved ([ADR-0015](0015-dungeon-scene-swap.md)); vault and secret chests use ids (`d{den}-f{floor}-vault`, `-secret`) recorded in `opened`, so a looted chest stays looted. Cleared dungeons can now be re-entered (no Den Lord, a way out where it fell), so a vault or secret you missed isn't lost.

**A\* runs only when steering stops working.** `followTo()` steers straight at the goal. Every 0.7 s it checks progress; if the goal held still (moved < 40) and the follower got no closer (< 12 units), it asks `findPath()` for a route. The search is bounded: the dungeon rectangle, or a window 24 tiles around both ends on the surface; at most 2,500 nodes underground and 1,200 on the surface; passability is memoised per search. After three failed searches in a row (shut in a vault), the follower rejoins the party.

## Measured

| | Result |
| --- | --- |
| Floors with a vault (224 generated) | 91%: 109 lever, 94 plate |
| Floors with a secret room | 98% |
| Plate hold time (bars stay up after you step off) | 3.5–7 s, from the walking distance back to the bars |
| Path from entrance to the deepest room | 224 of 224 |
| Companion returns that needed A* (11 trials, 4 dungeons) | 6; all arrived (one took 12 s on a long route) |
| Searches during the quest regression on the surface | 0 |

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **Floors as cached dungeon worlds** | **Chosen:** no new scene code; every system already works |
| A `Scene` interface now | Deferred again: floors don't need it, and a refactor without new tests risks more than it saves |
| Save dungeon progress | Rejected for now: saves stay small and simple, and re-entry covers missed loot |
| Re-roll floor 1 on return | Rejected: undoes the lever you pulled |
| Always-on A* for followers | Rejected: costs every frame for a problem steering usually solves |
| Flow fields per dungeon | Rejected for now: worth it only if many foes need routing, which they don't |

## Consequences

**Good:** two-floor dungeons, vaults and secrets cost no save changes and no new scene. The hero AI and companions share `followTo()`. The first floor of every dungeon is unchanged.

**Bad:** a floor's state is lost if you leave the dungeon or reload. Plates need a party, a Hold order or a quick run; there is no crate to push. Foes don't use A*.

**Follow-ups:** foes chasing round corners (0.11 if playtests ask for it); the `Scene` interface when interiors or sky scenes arrive.
