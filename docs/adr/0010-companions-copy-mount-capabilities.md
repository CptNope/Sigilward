# ADR-0010: Companions copy the player's mount capabilities and ride alongside

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 (fly added 2026-12-11) |
| **Version** | 0.1.0, 0.2.0 |
| **Deciders** | Jeremy, Claude |

## Context

Mounts are the gate to exploration: the goat climbs peaks, the turtle swims, the gryphon flies. On foot, allies can't follow, so the party is stranded and the "fight alongside you" fantasy breaks exactly when exploration gets exciting.

## Decision

While the player rides, **allies ride the same mount type** (drawn under them, in their own colours) and **allies and pets inherit the mount's movement capabilities** (`swim`, `climb`, `fly`) in `caps()`. Their speed scales by the mount's multiplier (×1.08 to keep up). Dismounting the player dismounts everyone. Anyone more than 640 units behind teleports in.

```mermaid
flowchart LR
  P[Player rides goat] --> C{caps for ally or pet}
  C --> S[climb: true]
  P --> D[Ally drawn on a goat]
  P --> V[Speed × 1.5 × 1.08]
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Copy caps and ride along | The party is always together; reads as "your crew rides out" | Not a strict simulation | **Chosen** |
| Allies wait behind | Realistic | Stranded party; boring | Rejected |
| Allies own and buy mounts | Deeper | Lots of UI and economy for little gain | Maybe in 0.7 (barding and upgrades) |

## Consequences

**Good:** the core fantasy holds everywhere, including the sea and the sky.

**Bad:** a wolf pet "swims" with a turtle rider. It's acceptable for the tone, but sprites may want a dedicated pose.

**Follow-ups:** a `ride` animation key for riders is already in the sprite spec.
