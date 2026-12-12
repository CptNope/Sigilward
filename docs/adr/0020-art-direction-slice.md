# ADR-0020: Decide the art by slicing AI-assisted sprites against polished vector, with no paid art

| | |
| --- | --- |
| **Status** | Accepted (the slice decides the final style) |
| **Date** | 2026-12-11 |
| **Version** | 0.7.0 |
| **Deciders** | Jeremy |

## Context

First Light (the sprite pass) was held back twice ([ADR-0017](0017-story-before-sprites.md), [ADR-0018](0018-companion-progression-on-the-party.md)) waiting for an art direction. The roadmap offered five options: A commission, B AI-assisted and hand-cleaned, C licensed packs, D polish the vector style as final, E hybrid.

## Decision

Jeremy's answers:

| Question | Answer |
| --- | --- |
| Which options to slice | **B** (AI-assisted), and **E + D** |
| Budget | **No paid art** |
| Co-op look | **An engine-drawn outline ring and tag**, so sprites need no player-2 palettes |

"No paid art" rules out the commissioned half of E. With that taken out, the slice compares **two** styles:

| Slice | Characters and creatures | Tiles, props, buildings |
| --- | --- | --- |
| **B / free E** | AI-assisted, cleaned by hand to a fixed palette and grid | Free CC0 packs where they fit; AI-assisted otherwise |
| **D** | The current vector art, polished: outlines, shading, one palette | Polished vector tiles |

Both are judged on the same roughly 60 frames (hero in 4 directions × idle, walk, attack, hurt; a wolf; the grass tile set; the inn), in-game, on a laptop and a phone.

**What decides it:**

| Criterion | Why |
| --- | --- |
| Do the 4 directions and the walk cycle stay consistent? | AI-assisted art's usual weak spot |
| Does it read at phone zoom? | Most of the UI work assumes small screens too |
| Can Jeremy make one more character in an afternoon? | About 100 keys follow; the pipeline must be repeatable |
| Licences | Each tool's terms must allow commercial use; packs must be CC0 or allow redistribution in a public repo |

## Consequences

**Good:** 0.8 First Light is unblocked. Co-op markers are drawn by the engine, so they work with whichever style wins.

**Bad:** with no budget, option A is off the table for 1.0. If both slices disappoint, the fallback is **D**, because it's already consistent.

**Follow-ups:** after the slice, a new ADR records the winner and the sheet conventions (frame size, anchor, palette) that the sheet linter enforces.
