# ADR-0018: Store companion progression on the party record and derive stats at spawn

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.6.0 |
| **Deciders** | Jeremy, Claude |

## Context

0.6 "Kinship" gives allies gear, loyalty, a second skill, a stance and a personal quest, and gives mounts upgrades. Companion entities are short-lived: `syncParty()` creates and removes them whenever you bring someone along, send them to rest, enter a dungeon or reload. Anything stored on the entity would be lost.

The release order also changed again. First Light (sprites) was next, but it is still waiting on the art-direction decision ([ADR-0017](0017-story-before-sprites.md)). Under the roadmap's rule (*blocked means swap*), Kinship ships as **0.6.0** and First Light moves to 0.7.

## Decision

All progression lives on **`G.party`**, which is already saved whole:

| Field | Shape | Read by |
| --- | --- | --- |
| `loyalty` | `{ bran: xp, … }` | `scaleComp`, `sideReq`, Party panel |
| `allyGear` | `{ bran: { weapon, armor }, … }` (full item objects) | `scaleComp`, Party panel |
| `stance` | `{ bran: 'balanced' \| 'focus' \| 'guard' }` | `updateCompanion` |
| `mountUp` | `{ horse: { saddle: 0–3, barding: 0–3 } }` | `mountSpd`, `mountMaxHp` |

Entities hold only **derived** values. `scaleComp(e)` recomputes an ally's attack, defence and health from level, gear and loyalty every time it spawns or something changes (`rescaleAlly`). Mount speed and health always come from `mountSpd(key)` and `mountMaxHp(key)`, never from `MOUNTS[key]` directly.

```mermaid
flowchart LR
  subgraph Saved["G.party (saved)"]
    L[loyalty]
    AG[allyGear]
    S[stance]
    MU[mountUp]
  end
  L & AG --> SC["scaleComp()"] --> E[ally entity:<br/>atk, def, maxHp, loyal]
  S --> UC["updateCompanion()"]
  MU --> MS["mountSpd() / mountMaxHp()"] --> P[player speed,<br/>mount entity, companions]
  E --> UC
```

Ally quests reuse the quest engine ([ADR-0016](0016-data-driven-side-quests.md)) with `ally:<key>` as the giver and talk target, a `loyalty` requirement, and two new reward types (`loyalty` and `allyItem`). A choice option can `skip` the next steps, which is enough for Thorne's "pay or fight" branch without a branching engine.

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **Progression on `G.party`, stats derived at spawn** | **Chosen:** survives every spawn and despawn; old saves just get empty objects |
| Store stats on the entity and save entities | Rejected: entities churn; saving them couples the save to the AI's internals |
| A separate `G.allies` save block | Rejected: `G.party` already holds who is recruited and active; splitting it adds a second source of truth |

## Consequences

**Good:** gear and loyalty apply the moment they change (`rescaleAlly`). A 0.5 save loads with `{}` defaults and loses nothing. Every mount-speed read goes through one function, so the next speed effect has one place to go.

**Bad:** an item given to an ally leaves the pack and lives in `allyGear`. Reforging only works on your own gear, so to reforge an ally's item you take it back first.

**Follow-ups:** if pets ever get gear, store it on `G.party.pets[i]` the same way.
