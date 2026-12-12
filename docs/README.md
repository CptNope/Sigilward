# Sigilward documentation

| Start here | |
| --- | --- |
| New to the code | [ARCHITECTURE.md](ARCHITECTURE.md), then the [ADR index](adr/README.md) |
| Adding content | [../CONTRIBUTING.md](../CONTRIBUTING.md), then [DATA-TABLES.md](DATA-TABLES.md) |
| Writing quests or dialogue | [STORY.md](STORY.md) |
| Balancing | [GAMEPLAY.md](GAMEPLAY.md) and [DATA-TABLES.md](DATA-TABLES.md) |
| Touching the map | [WORLD-GENERATION.md](WORLD-GENERATION.md), then the [world fingerprint check](TESTING.md#world-fingerprint-check) |
| Touching saves | [SAVE-FORMAT.md](SAVE-FORMAT.md) |
| Running the checks | [TESTING.md](TESTING.md#ci-npm-test) |
| Making sprites | [../assets/sprites/SPRITES.md](../assets/sprites/SPRITES.md), then the [art slice kit](art/SLICE.md) |

```mermaid
flowchart LR
  R[README] --> A[ARCHITECTURE]
  R --> CG[CONTRIBUTING]
  A --> AI[AI]
  A --> WG[WORLD-GENERATION]
  A --> SF[SAVE-FORMAT]
  A --> ADR[adr/]
  CG --> T[TESTING]
  CG --> DT[DATA-TABLES]
  GP[GAMEPLAY] --> DT
  R --> GP
  R --> RM[ROADMAP]
  R --> CL[CHANGELOG]
  R --> SP[SPRITES]
  CG --> ST[STORY]
  SP --> SL[art/SLICE]
```

| Doc | Kind | Kept current by |
| --- | --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Explanation | Hand, when modules or the loop change |
| [AI.md](AI.md) | Reference | Hand, when AI timings change |
| [WORLD-GENERATION.md](WORLD-GENERATION.md) | Reference | Hand; measured numbers re-run each release |
| [STORY.md](STORY.md) | Reference and how-to | Hand, when `story.js` changes |
| [GAMEPLAY.md](GAMEPLAY.md) | Reference and notes | Hand, after balance passes |
| [SAVE-FORMAT.md](SAVE-FORMAT.md) | Reference | Hand, whenever the save gains a field |
| [TESTING.md](TESTING.md) | How-to | Hand |
| [DATA-TABLES.md](DATA-TABLES.md) | Generated reference | `node tools/gen-data-tables.mjs` |
| [adr/](adr/README.md) | Decisions | One new file per decision; never edited after acceptance |
| [art/SLICE.md](art/SLICE.md) | How-to and scorecard | Hand, until the slice is judged |
