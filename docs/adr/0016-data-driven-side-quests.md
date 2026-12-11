# ADR-0016: Write side quests as data with a fixed set of step types

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.5.0 |
| **Deciders** | Jeremy, Claude |

## Context

0.5 adds twelve named villagers, eleven side quests and a post-game chain. Before this, the only story was the Elder's lines in `data.js`, run by about 20 lines in `game.js`. Writing each new quest as its own code path would scatter story logic across combat, bounties, dungeons and the spawner. Story text would also be buried inside rules code, where a writer can't find it.

Quests need to:

- react to things the game already tracks (kills, dens, dungeons, shrines, sigils, bounties, exploration)
- spawn a named target somewhere sensible on any seed
- offer choices whose results show up later, sometimes in a different quest
- survive saves and old saves, the same way every other system does

## Decision

All story text and quest definitions live in **`src/story.js`** as plain data. A small engine at the end of `game.js` runs them. A quest is a list of **steps**, and each step has one of a fixed set of types:

| Step | Completes when | Progress counted from |
| --- | --- | --- |
| `talk` | You talk to `npc` | — |
| `hand` | You talk to `npc` carrying `items` (taken on completion) | Items carried |
| `kill` | `n` enemies of `key` die | Step start |
| `hunt` | A named elite dies; its spot is picked when the step starts | — |
| `dens` / `delve` / `bounties` | `n` more dens, dungeons or bounties | Step start |
| `shrines` / `sigils` | You hold `n` in total | Absolute |
| `explore` | `n`% of the land is charted | Absolute |
| `hunger` | Hollowmaw dies | — |

```mermaid
stateDiagram-v2
  [*] --> Hidden: req not met
  Hidden --> Open: story stage or earlier quest done
  Open --> Active: accept the offer
  state Active {
    [*] --> Step
    Step --> Step: auto step reaches its goal (checked every 0.5 s and on events)
    Step --> Step: talk or hand step at the right villager
  }
  Active --> Done: last step completes → rewards, perk flags
  Done --> [*]
```

A `talk` or `hand` step may carry a **choice**. The pick is stored on the quest (`G.side[id].choice`) and can change lines (`byChoice`), rewards (`byChoice` on the quest) and later quests (`choiceFrom`). Lasting effects of choices are **named flags** (`G.flags.smith`, `.alchemist`, `.rook`, `.cartographer`, `.hunger`). The systems they change check them in one place each: `forgeCost`, `recipeNeeds`, `completeBounty`.

The save stores only quest state (`side`, `flags`, `lore`, `stats`). It never stores the quest data, so text can be fixed without touching saves.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Data + fixed step types | Story in one readable file; one engine to test; saves stay small | New mechanics need a new step type in code | **Chosen** |
| One function per quest | Anything goes | Story logic scattered through `game.js`; hard to review or test | Rejected |
| An embedded scripting language (Ink, Yarn) | Powerful branching, writer tools | A dependency and a build step ([ADR-0001](0001-vanilla-es-modules-no-build.md)); far more than 11 quests need | Revisit if dialogue trees grow deep |
| A JSON file fetched at runtime | Editable without JS | Loses comments and `{v3}`-style helpers; one more request | Rejected for now |

## Consequences

**Good:** writing a quest means editing `story.js` only. The engine is about 270 lines, and one headless script plays every quest end to end ([TESTING](../TESTING.md)). Village names fill in at runtime (`{v0}`…`{v5}`), so quests work on every seed.

**Bad:** choices are one level deep: a choice changes later lines and rewards, but cannot open a whole alternative chain without a new quest. Hunt spots are chosen when the step starts, so changing `huntSpot` moves targets for quests already in progress (their saved `x`/`y` keep them in place).

**Follow-ups:** if a quest ever needs branching steps, add `next` on choice options rather than nesting. If writers join, consider generating `docs/STORY.md` from `story.js`, the way `DATA-TABLES.md` is generated.
