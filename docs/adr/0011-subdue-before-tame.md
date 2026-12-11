# ADR-0011: Wild beasts are subdued, never killed outright, before taming

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Claude |

## Context

Taming asks the player to weaken a beast, then use a Treat. With crits, Whirlwind and two companions joining in, a beast at 40% routinely died in one frame, and taming felt like luck.

## Decision

- Any hit that would take an unsubdued wild beast to ≤30% health instead sets it to 25% and marks it **subdued** for 15 s: it stops fighting, a heart pulses over it, and E with a Treat tames it.
- Companions only attack wild beasts that are **provoked and not subdued**, so they never kill a subdued beast.
- A subdued beast can still be killed by the player, on purpose.
- Keyboard and touch auto-aim **ignore unprovoked** wild beasts, so you never start a fight by accident.

```mermaid
stateDiagram-v2
  [*] --> Wandering
  Wandering --> Provoked: a hero hits it
  Provoked --> Subdued: health would fall to 30% or less
  Subdued --> Tamed: E with a Treat
  Subdued --> Fleeing: 15 s pass
  Subdued --> Dead: the player keeps attacking
  Fleeing --> [*]
  Tamed --> [*]: joins as a pet
```

## Consequences

**Good:** taming is reliable and readable, and companions help rather than sabotage.

**Bad:** with keyboard-only aim you must face the beast to start (this is the one known quirk; see the [roadmap](../../ROADMAP.md#known-issues)).
