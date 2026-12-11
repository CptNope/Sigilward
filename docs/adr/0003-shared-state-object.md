# ADR-0003: Keep runtime state in one shared `G` object

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Claude |

## Context

The renderer, rules, UI and input all read the same live data: the player, entities, camera, clock, party, quests. Passing it through every call is noisy, and a class hierarchy with getters adds ceremony without benefit for a single-player browser game.

## Decision

`src/state.js` exports one mutable object, `G`. Modules import it and read or write fields directly. Modules export **functions**; they keep almost no state of their own beyond caches (sprite images, weather drops, music timers).

```mermaid
flowchart LR
  game.js -- writes --> G[(G)]
  ui.js -- reads, some writes --> G
  render.js -- reads --> G
  input.js -- writes mouse --> G
  main.js -- mode, panel, dt --> G
```

Circular imports (`game` ↔ `ui`, `game` ↔ `render`) are allowed because every cross-module call happens at runtime, after all modules have been evaluated.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| One shared `G` | Trivial access; easy to inspect (`window.__G`) | Any module can change anything | **Chosen** |
| ECS (entity-component-system) | Scales to huge entity counts | Overkill for about 60 active entities | Rejected |
| Classes per entity type | Encapsulation | Behaviour spread across many files; serialising is harder | Rejected |
| Redux-style store | Predictable updates | Allocation every frame; verbose | Rejected |

## Consequences

**Good:** saving is easy (pick fields off `G`), tests can drive the game through `window.__G` and `window.__Game`, and features slot in fast.

**Bad:** no compile-time guard on who changes what, so conventions carry the weight (see [CONTRIBUTING](../../CONTRIBUTING.md#code-conventions)).

**Follow-ups:** if bugs from cross-module writes show up, wrap the hot fields (`G.ents`, `G.party`) in small helper functions first.
