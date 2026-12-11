# ADR-0005: Generate the world from a seed, using percentile thresholds

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Claude |

## Context

An open world needs to be big, varied and identical for anyone with the same seed. Value-noise fBm clusters tightly around 0.5, so fixed thresholds ("water below 0.3") give wildly different worlds from seed to seed: some all ocean, some all mountain.

## Decision

Build elevation, temperature and moisture fields from seeded fBm (plus ridge noise and an edge falloff). Then derive every threshold from **percentiles of that seed's own field**: water is always the lowest 19%, peaks the top 5%, and so on. The world is 320×320 tiles and is regenerated on load rather than stored.

```mermaid
flowchart LR
  Seed --> N[Noise fields:<br/>elevation, temperature, moisture]
  N --> P[Sort and take percentiles]
  P --> T[Thresholds per seed]
  T --> C[Classify each tile:<br/>biome + level]
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Percentile thresholds | Stable mix every seed | Three extra sorts of 102,400 values per generation | **Chosen** |
| Fixed thresholds | Simplest | Unstable mix | Rejected |
| Hand-made map | Authored quality | Huge effort; no replay variety | Rejected (dungeons may use authored rooms) |
| Store the world in the save | No regen cost | About 400 KB per save in localStorage | Rejected |

## Consequences

**Good:** the measured biome mix over 8 seeds varies by only a few points ([WORLD-GENERATION](../WORLD-GENERATION.md#measured-output)). Generation takes about 160 ms, and saves stay small.

**Bad:** the world is a pure function of the code, so **any change to existing generation steps reshapes every existing world.** That rule is formalised in [ADR-0006](0006-separate-rng-streams.md).
