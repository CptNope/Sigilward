# ADR-0017: Ship the story milestone before the sprite pass

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.5.0 |
| **Deciders** | Jeremy, Claude |

## Context

The roadmap after 0.4 put **0.5 First Light (sprite pass)** before **0.6 Voices (story and NPCs)**. Two things argued for swapping them:

1. **The sprite pass is blocked on a decision, not on code.** The override system is already in place ([ADR-0004](0004-vector-placeholders-sprite-override.md)): any key can take a sprite. What's missing is the art itself, and that depends on a choice only Jeremy can make (commission, licensed pack, AI-assisted, or a polished vector style). A full set is large:

   | Group | Keys | Frames, roughly |
   | --- | ---: | ---: |
   | Hero, 4 allies, 12 named villagers, 4 generic villagers, the Elder | 22 | 22 × 4 directions × 4 animations ≈ 350 |
   | Enemies and beasts | 14 | ≈ 220 |
   | Mounts | 4 | ≈ 100 |
   | Wardens, Hollowmaw, Den Lords | 13 | ≈ 150 |
   | Tiles, props, buildings, projectiles | ≈ 50 | ≈ 120 |
   | **Total** | **≈ 100** | **≈ 950** |

2. **Story was the thinnest system.** The roadmap's status table rated it "🟡 Thin": one NPC, about 15 lines, one ending. Story work is all code and writing, so it can ship now.

## Decision

- **0.5 is Voices** (named villagers, side quests, choices, Warden echoes, the post-game).
- **0.6 is First Light**, and it starts with an **art-direction decision** and a **vertical slice**: the hero, one enemy, one tile set and one building, made with the chosen method and judged in-game before committing to about 950 frames.
- The sprite *pipeline* work (sheet linter, manifest checks) moves into 0.6 too, because it should be tested against real sheets.

## Alternatives considered

| Option | Verdict |
| --- | --- |
| Keep the order; produce placeholder sprites now | Rejected: throwaway art is worse than the current consistent vectors |
| Keep the order; wait for art | Rejected: stalls the project on a decision |
| **Swap the milestones** | **Chosen** |

## Consequences

**Good:** the game keeps moving, and story content is independent of how it's drawn. The 12 villagers now have looks in the `HUM` table, so the sprite list is final before anyone draws anything.

**Bad:** more content now means more to draw later (12 villager keys and Hollowmaw were added in 0.5).

**Open:** the art-direction decision itself. Options and trade-offs are in the [roadmap](../../ROADMAP.md#decision-needed-art-direction-for-first-light).
