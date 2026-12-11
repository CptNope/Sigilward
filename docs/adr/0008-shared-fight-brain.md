# ADR-0008: One `fight()` brain for foes, beasts and companions

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Claude |

## Context

Enemies, provoked wild beasts, allies and pets all do the same basic thing: close to range, wind up, strike, repeat. Writing separate AI for each would multiply bugs and make balance inconsistent.

## Decision

A single `fight(e, target, dt, speed)` handles approach, kiting, strafing, wind-up and strike for any actor. Role differences come from data and a few flags:

| Flag or field | Effect |
| --- | --- |
| `ai: melee / ranged / charger` | Approach-and-swing, keep distance and shoot, or wind up and dash |
| `team` | Foes wind up for 0.38–0.42 s (readable); heroes for 0.10–0.12 s (responsive) |
| `flank` | The Rogue circles to the far side of the target |
| `proj` | Which projectile a ranged attacker fires |

Target *selection* stays role-specific: foes pick the nearest hero or respect a taunt, companions follow party orders, beasts fight only their attacker. Wardens use their own pattern-based brain ([AI](../AI.md#wardens)).

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Shared `fight()` + flags | Consistent feel; one place to tune | Flags accumulate | **Chosen** |
| Behaviour trees | Very flexible | Heavy for this scope | Rejected |
| Per-type AI files | Clear ownership | Duplicated movement and timing code | Rejected |

## Consequences

**Good:** a new foe or ally is mostly data. Telegraph timing is guaranteed for every foe, because the wind-up is part of the shared loop.

**Bad:** truly unique behaviour (burrowing, flying swoops) needs a dedicated path. Wardens already have one.

**Follow-ups:** if more than about 5 flags pile up, split into small strategy objects.
