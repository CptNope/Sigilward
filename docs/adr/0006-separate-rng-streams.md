# ADR-0006: Place post-launch world features from their own RNG streams

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.2.0 |
| **Deciders** | Claude |

## Context

Saves store **ids** (den 12 cleared, chest 31 opened) and positions, not the world itself ([ADR-0005](0005-seeded-world-percentile-thresholds.md)). In 0.2 we needed Warden arenas, and in 0.3 gathering nodes and notice boards. If those had drawn from the main generator's RNG, every later roll would have shifted and every den, chest and shrine would have moved. Old saves would point at the wrong things.

## Decision

1. Existing generation steps are frozen. They keep their RNG calls in the same order and the same number of them.
2. New features are placed by a new function **called after all existing steps**, using its **own** stream: `rng(seed * K + C)` with a fresh `K`, `C`.
3. New features may *read* the world (biome, reach) and *clear props* in their footprint, but must not change biome or level on tiles that older features rely on.
4. Deterministic additions without RNG (the notice board at a fixed village offset) are allowed.

```mermaid
flowchart LR
  subgraph Frozen since 0.1
    A[terrain] --> B[villages] --> C[roads] --> D[dens] --> E[shrines] --> F[chests] --> G[props]
  end
  G --> W["placeWardens · rng(seed×13+7) · 0.2"]
  W --> N["placeNodes · rng(seed×17+3) · 0.3"]
  N --> X[next feature · own stream]
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Own stream, appended | Old worlds stay identical | Features can't influence earlier steps | **Chosen** |
| Version the generator | Freedom to redesign | Must keep old generators forever, or break saves | Kept in reserve for a 1.0 world revision |
| Store feature positions in the save | Robust | Bigger saves; new features still need placing for old saves | Rejected |

## Consequences

**Good:** 0.1 and 0.2 saves open on the same world in 0.3. This is verified by comparing `dens`, `chests` and `shrines` before and after.

**Bad:** later features can't, say, flatten terrain for an arena. Wardens fight on natural ground.

**Follow-ups:** the [world stability check](../TESTING.md#world-fingerprint-check) is mandatory for any change to `world.js`.
