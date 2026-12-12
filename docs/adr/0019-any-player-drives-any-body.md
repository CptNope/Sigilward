# ADR-0019: Let any player drive any party member, tracked by key

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.7.0 |
| **Deciders** | Jeremy, Claude |

## Context

Jeremy asked for two things that turn out to be the same problem:

1. **Switching:** a single player should be able to cycle control through the party (hero, allies, pet).
2. **Local co-op:** a second controller should be able to play an ally. Online play may come later.

Until now the code assumed that the player drives `G.player` and the AI drives everyone else. `updatePlayer()` read `Input` directly, the camera followed `G.player`, and companions were always AI.

## Decision

A **pilot** layer (`src/pilot.js`) decides, every frame, who drives which body:

- **Player 1** drives one body, stored as `G.ctrlKey`: `'hero'`, `'ally:<key>'` or `'pet'`. C, R3 or the touch **Swap** button cycles it.
- **Player 2** (`G.p2 = { idx, key }`) drives an ally or the pet from one controller of their own. They join by pressing **Start** on a controller that player 1 hasn't used, switch with RB and leave with Back.
- Anyone not driven runs on AI. That now includes the hero: `heroAI()` follows whoever player 1 drives and fights with the shared `fight()` brain ([ADR-0008](0008-shared-fight-brain.md)).

```mermaid
flowchart LR
  subgraph Inputs
    I1["Input<br/>keyboard · mouse · touch · P1 pad"]
    I2["P2Input<br/>one controller"]
  end
  subgraph pilot.js
    K1["G.ctrlKey<br/>hero / ally:bran / pet"]
    K2["G.p2.key"]
    T["tick(): resolve keys → bodies,<br/>set .pilot = 1 or 2, fallbacks, markers"]
  end
  I1 --> K1 --> T
  I2 --> K2 --> T
  T --> H{hero driven?}
  H -- yes --> UP["updatePlayer()<br/>(unchanged hero controls)"]
  H -- no --> HA["heroAI()"]
  T --> C{companion driven?}
  C -- yes --> D["drive(): move, strike,<br/>forced skills, roll, revive"]
  C -- no --> UC["updateCompanion() AI"]
  T --> CAM["camFocus() / camZoom():<br/>P1, or the midpoint of P1 and P2"]
```

Control is stored **by key**, never by entity, because `syncParty()`, dungeons and loading rebuild companion entities freely ([ADR-0018](0018-companion-progression-on-the-party.md)). If a key stops resolving (ally sent to rest, downed, taken by the other player), `tick()` falls back: player 1 returns to the hero, and player 2 takes the next free ally or waits for a revive.

Companion skills gain a `force` flag. A player pressing a skill fires it if there's a sensible target, rather than waiting for the AI's conditions (Bran's Shield Wall no longer needs three foes nearby).

Control state is **not saved**. Loading always gives player 1 the hero; a joined player 2 stays joined and picks up a free body.

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **A pilot layer over the existing actors** | **Chosen:** the AI, skills and combat code are shared; about 210 lines |
| Make player 2 a second `player` entity | Rejected: duplicates gold, inventory, quests and death rules; the request was to *control an ally* |
| Split-screen | Rejected for now: doubles render cost; a leash plus a zooming shared camera covers a party that fights together |
| Store control on entities | Rejected: entities churn ([ADR-0018](0018-companion-progression-on-the-party.md)) |

## Consequences

**Good:** both features came from one mechanism. Online play has a clean seam: a remote player is just another input source driving a key, which matters for the roadmap's online horizon.

**Bad:** player 2 is tethered to 560 units from player 1, and the camera zooms out to 0.62× at most. Interactions (doors, villagers, chests) use player 1's body position, but gold, items and quests stay the hero's. Mounting and riding stay with the hero.

**Follow-ups:** online co-op needs a host-authoritative sync of the actors a remote player drives, plus a signalling service. A static GitHub Pages site can't host one, so that piece needs a small server.
