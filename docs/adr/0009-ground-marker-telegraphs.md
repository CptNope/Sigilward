# ADR-0009: Telegraph area attacks with timed ground markers

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.2.0 |
| **Deciders** | Claude |

## Context

Wardens needed attacks that hit areas, land in sequence (root lines), rain down around several targets, or erupt after a burrow. Players need to *see* these early enough to roll out. The existing wind-up telegraph is attached to an actor, so it can't express "this spot, in 1.1 s".

## Decision

A **marker** is a pure data record in `G.marks`:

```
{ x, y, lv, r, t, max, dmg, owner, team, kb, poison, stun, fx, hero }
```

Each frame `t` counts down. The renderer draws a ring with an inner disc that fills as `t → 0` (red for foes, gold for heroes). At 0 the marker damages every valid target inside `r` and spawns effects. Companions step out of foe markers when `t < 0.7`.

```mermaid
stateDiagram-v2
  [*] --> Pending: mark(x, y, r, delay, dmg, owner)
  Pending --> Pending: t -= dt (ring fills)
  Pending --> Resolved: t ≤ 0
  Resolved --> [*]: damage all hostile inside r,<br/>ring + burst + shake
```

The same tool serves Warden slams, roots, rain and burrow eruptions, Isla's Volley, and the Cleave talent's shockwave.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Data markers | Reusable by every attack, fair, simple to render | Static positions only | **Chosen** |
| Projectiles for everything | Already exist | Can't express "delayed area" | Rejected |
| Animation-driven hitboxes | Precise | Tied to art we don't have | Rejected |

## Consequences

**Good:** any new area attack is one `mark()` call, and markers draw above the ground pass so they're never hidden.

**Bad:** moving hazards (sweeping beams) need another tool.

**Follow-ups:** a colour-blind palette for markers (0.8).
