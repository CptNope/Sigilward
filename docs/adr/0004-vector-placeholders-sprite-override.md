# ADR-0004: Draw vector placeholders, overridable per key by a sprite manifest

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 (tiles added in 0.3.0) |
| **Deciders** | Jeremy, Claude |

## Context

Final art will be sprite sheets, probably AI-generated, arriving piece by piece. The game has to look coherent and fully playable before any sprite exists, and every new sprite should drop in without touching game code.

## Decision

Every drawable has a **string key** (`hero`, `horse`, `treant`, `prop_1`, `bld_inn`, `tile_grass`, `node_ironore`, `proj_fire`…). `art.js` checks `assets/sprites/manifest.json` at boot. If a key has a loaded sprite, `drawSprite()` uses it; otherwise the vector function draws.

```mermaid
flowchart TD
  Boot[Boot] --> Load[fetch manifest.json<br/>decode each PNG]
  Load --> SPR[(SPR map: key → image + meta)]
  Draw[drawEntity / drawProp / drawBuilding / tile] --> Q{SPR has key?}
  Q -- yes --> S[drawSprite:<br/>anim by state, row by facing,<br/>frame by animClock]
  Q -- no --> V[Vector function]
```

Game code only sets `e.anim` (`idle`, `walk`, `attack`, `hurt`, `roll`, `ride`, `down`) and `e.animClock`. It never knows which path drew the actor.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Vector + per-key override | Playable now; gradual art swap; one spec | Two code paths per drawable | **Chosen** |
| Placeholder PNG boxes | One code path | Ugly; hard to judge gameplay | Rejected |
| Wait for art | No throwaway work | Blocks everything | Rejected |

## Consequences

**Good:** art and code stay separate. Missing or broken sprites fall back gracefully (a console warning, not a crash).

**Bad:** vector art is about 750 lines that will eventually be dead weight, and visual parity between the two paths isn't checked automatically.

**Follow-ups:** a sheet linter in `tools/` (0.5). The full spec is in [assets/sprites/SPRITES.md](../../assets/sprites/SPRITES.md).
