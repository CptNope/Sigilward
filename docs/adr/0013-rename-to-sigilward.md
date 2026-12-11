# ADR-0013: Rename the game from Kinbound to Sigilward

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.3.1 |
| **Deciders** | Jeremy |

## Context

The working title "Kinbound" passed an early check that turned out to be inconclusive. A proper search found:

| Conflict | Where | Overlap |
| --- | --- | --- |
| *Kinbound* by Azurhys Studios | Steam, unreleased as of December 2026 | Survival roguelike built around a team of familiars, so very close in theme |
| *Kinbound* by Holland | itch.io, free, 2025 | Browser metroidvania |
| KINBOUND, UK filing UK00004360400 | Class 16 (paper goods) | Not games, but an active claim on the word |

## Decision

Rename to **Sigilward**, which ties into the story's Warden sigils. The other candidates were:

| Candidate | Result | Verdict |
| --- | --- | --- |
| Sigilward | No exact game match found | **Chosen** |
| Kinmarch | No exact game match found | Runner-up |
| Hearthkin | Too close to Hearthstone (Blizzard) | Rejected |
| Wardenfell | A browser game "Wardenfall" exists | Rejected |

The save key moved to `sigilward.save.v1`, with automatic migration from the old key ([ADR-0007](0007-localstorage-saves-and-migration.md)). In-world words using "kin" (the Kin talent tree, the Elder's line about kin) stay, because they're vocabulary rather than branding.

## Consequences

**Good:** no confusion with a near-identical product, and the name fits the main quest.

**Bad:** a web search isn't trademark clearance.

**Follow-ups:** before any commercial release (Steam, paid itch), run a USPTO and EUIPO search, check the Steam and itch catalogues, register the domain, and consider a trademark attorney.
