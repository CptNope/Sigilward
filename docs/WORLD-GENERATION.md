# World generation

The whole map is a pure function of the seed. `genWorld(seed)` in `src/world.js` builds it in about 160 ms at load, and saves keep only what changed ([ADR-0005](adr/0005-seeded-world-percentile-thresholds.md)). This page walks through each step, the numbers it uses, and what it typically produces.

## Pipeline

```mermaid
flowchart TD
  S([seed]) --> F[1. Noise fields<br/>elevation · ridges · temperature · moisture]
  F --> P[2. Percentile thresholds]
  P --> C[3. Classify tiles<br/>biome + level 0–4]
  C --> I[4. Sea isles]
  I --> ST[5. Start village<br/>nearest clean grass to the centre]
  ST --> R0[6. Reachability flood fill on foot]
  R0 --> V[7. Five more villages<br/>flattened, with buildings]
  V --> RD[8. Roads and bridges]
  RD --> R1[9. Reachability again]
  R1 --> DN[10. Dens] --> SH[11. Shrines] --> CH[12. Chests:<br/>peak · island · wild]
  CH --> PR[13. Props by biome]
  PR --> WD[14. Warden arenas<br/>own RNG · 0.2]
  WD --> ND[15. Gathering nodes<br/>own RNG · 0.3]
  classDef frozen fill:#2a3a46,stroke:#f2c14e,color:#f4ecd6
  classDef added fill:#3a2a46,stroke:#ff5a8a,color:#f4ecd6
  class F,P,C,I,ST,R0,V,RD,R1,DN,SH,CH,PR frozen
  class WD,ND added
```

Gold-edged steps have been **frozen since 0.1**; changing them reshapes every existing world. The one allowed exception: later features may clear props inside their own footprint (Warden arenas do). Pink-edged steps were added later with their own RNG streams so old worlds stay identical ([ADR-0006](adr/0006-separate-rng-streams.md)).

## 1–3. Terrain

| Field | Recipe |
| --- | --- |
| Elevation | `fbm(x/60, y/60, 5 octaves)` + ridge term `(1 − abs(r))^6 × 0.11`, where `r` is a stretched second fBm, minus `max(0, d − 0.5) × 0.75` for distance `d` from the centre (the ocean ring) |
| Temperature | `fbm(x/95, y/95, 3)` + `(y/WH − 0.5) × 0.3`, so the south is warmer |
| Moisture | `fbm(x/70, y/70, 4)` |

Thresholds are taken from each field's own distribution:

| Threshold | Percentile | Gives |
| --- | ---: | --- |
| Open sea | below 19% | deep water, impassable without a Shellback or Gryphon |
| Shallows | 19–22.5% | wading at 60% speed |
| Coast | 22.5–25.5% | sand |
| Level 0 / 1 / 2 / 3 | to 50 / 70 / 85.5 / 95% | rising plateaus |
| Peaks (level 4) | top 5% | Skyspire Peaks, climb-only |
| Cold | temperature below 17% (or below 40% at level ≥ 2) | Frostreach |
| Hot and dry | temperature above 76% and moisture below 50% | Sunscar Wastes |
| Wet lowland | moisture above 74% at level ≤ 1 | Mirefen |
| Lush | moisture above 52% | Greenwood |

```mermaid
flowchart TD
  E{elevation percentile} -->|< 19%| DEEP[Open Sea]
  E -->|19–22.5%| SH[Shallows]
  E -->|22.5–25.5%| SA[Coast]
  E -->|top 5%| PK[Skyspire Peaks]
  E -->|land| T{temperature}
  T -->|cold, or chilly and high| SN[Frostreach]
  T -->|else| L{level}
  L -->|3| RK[Stoneback Highlands]
  L -->|0–2| H{hot and dry?}
  H -->|yes| DS[Sunscar Wastes]
  H -->|no| W{wet and low?}
  W -->|yes| SW[Mirefen]
  W -->|no| LU{lush?}
  LU -->|yes| FO[Greenwood]
  LU -->|no| GR[Hearthmeadows]
```

## Measured output

Averaged over 8 seeds (1, 7, 42, 99, 777, 2024, 31337, 123456):

```mermaid
pie showData
  title Biome share of the map (%)
  "Hearthmeadows" : 19.1
  "Open Sea" : 18.5
  "Frostreach" : 16.9
  "Greenwood" : 13.1
  "Mirefen" : 8.7
  "Sunscar Wastes" : 6.2
  "Stoneback Highlands" : 5.8
  "Skyspire Peaks" : 4.9
  "Shallows" : 3.7
  "Saltreach Coast" : 3.2
```

| Measure | Average |
| --- | ---: |
| Generation time (Node, one core) | 161 ms |
| Elevation levels 0 / 1 / 2 / 3 / 4 | 50.0% / 20.2% / 15.5% / 9.3% / 5.0% |
| Villages | 6 |
| Monster dens | 34 |
| Shrines | 10 |
| Chests: summit / far-shore / wild | 12 / 9.1 / 26 |
| Gathering nodes | 300 |
| Wardens placed | 5 of 5 |
| Tiles reachable on foot from the start | 75.7% |

## 4. Sea isles

Up to 7 small islands (radius 3–5) are raised in open sea, at spots where the whole surrounding square is deep water. Each has a grass core (level 0–1), a sand ring and shallows. Most far-shore chests land on these.

## 5–7. Villages

| Step | Rule |
| --- | --- |
| Start | Spiral out from the centre to the first grass or forest tile at level ≤ 2 whose 17×17 square has no water or peaks |
| Others | Up to 5 more, on random reachable land with a clean 13×13 square, at least 62 tiles from every other village |
| Flatten | Radius 9: level set to the centre's; water, peaks, forest, swamp and rock become grass (desert and snow villages keep their ground); props cleared |
| Names | Hearthmoor first; desert villages draw from Dunecrest and Sunwell, snow villages from Frostholm and Rimewatch, the rest from the general list |

Each village has the same layout, in tiles from the centre:

| Building | Offset (x, y) | Footprint (w × d) | Interacts |
| --- | --- | --- | --- |
| Inn | (−4.2, −1.6) | 5 × 3 | Recruit, rest, save |
| Stable | (4.4, −1.6) | 5 × 3 | Mounts, Treats |
| Market | (−3.6, 4.6) | 4 × 2.6 | Buy, sell, alchemy, reforge |
| House | (3.8, 4.6) | 3.4 × 2.4 | — |
| Well | (0, 0.6) | 1.2 × 1 | Heal 25% |
| Bounty board | (−1.9, 1.5) | 1.5 × 0.35 | Bounties (0.3) |

The Elder stands at (1.6, 1.1) in Hearthmoor only.

## 8. Roads

Each village connects to its nearest earlier village. A walker steps one tile at a time toward the target, choosing the x or y axis with a noise wobble, and paints a 2×2 road. Along the way:

- Each road tile's level is clamped to within ±1 of the previous one, so roads are always walkable.
- Water becomes a bridge (`road = 2`).
- Peaks become highland rock.

## 9–12. Points of interest

| Feature | Count | Placement rule |
| --- | ---: | --- |
| Dens | up to 34 | Reachable land, not road or village, more than 20 tiles from villages, more than 22 apart. Type from the biome ([data tables](DATA-TABLES.md#monster-dens)) |
| Shrines | up to 10 | Reachable land, more than 26 tiles from villages, more than 42 apart |
| Summit chests | up to 12 | On peak tiles, more than 18 apart. Need a goat or gryphon |
| Far-shore chests | up to 10 | Land **not** reachable on foot (isles, cliff-locked valleys). Need a Shellback, goat or gryphon |
| Wild chests | up to 26 | Reachable land, more than 20 apart, more than 14 tiles from villages |

"Reachable" means connected to the start by steps of at most one level, without deep water (bridges are fine) or peaks.

## 13. Props

| Biome | Props (rough share of tiles) |
| --- | --- |
| Hearthmeadows | trees 4.5% (+12% in groves), flowers, bushes, rocks |
| Greenwood | oak and pine 30% (+15% in groves), bushes |
| Mirefen | dead trees 8%, reeds 22%, bushes |
| Sunscar Wastes | cactus 3.5%, rocks, dead trees |
| Frostreach | snowy pines 12% (+15% in groves), rocks |
| Stoneback Highlands | rocks 8%, pines, bushes |
| Saltreach Coast | palms 2.5%, rocks |
| Skyspire Peaks | rocks 6% |

Solid props (trees, pines, palms, cacti, rocks, dead trees) block an 11-unit circle at the tile centre. Bushes, flowers and reeds are decoration only.

## 14–15. Later additions

| Feature | Stream | Rule |
| --- | --- | --- |
| Warden arenas | `rng(seed·13 + 7)` | Preferred biome, more than 55 tiles from the start, more than 26 from villages, more than 12 from dens, more than 45 from other Wardens, reachable (except Kharros, who sits on the peaks). Falls back to any land, and props are cleared in a radius of 6.5 |
| Gathering nodes | `rng(seed·17 + 3)` | 300 on empty land, one per 4×4 area, not within 7 tiles of a Warden; material chosen from those that grow in the biome |
| Hollowmaw's lair (0.5) | `rng(seed·43 + 17)` | Reachable, off-road, more than 90 tiles from the start, 36 from villages, 42 from Wardens and 10 from dens, with no props or water within 5 tiles. Relaxes in three passes, then falls back to the reachable open tile farthest from every village. **Changes nothing on the map.** Found on 60 of 60 seeds |
| Quest hunt spots (0.5) | `rng(seed·53 + quest id)` at run time | Picked when a hunt step starts, 24–45 tiles from the giver's village (or by the nearest den of a named type), on reachable, unblocked land. Saved with the quest |

## Dungeons (0.4)

Every den has a dungeon underneath, generated on entry by `genDungeon(seed, den, level)` from its own stream, `rng(seed·31 + den.id·101 + 5)`. The overworld is never touched. The dungeon lives in a world-sized grid so every system works unchanged; only a 56×56 corner at tile (6, 6) is carved ([ADR-0015](adr/0015-dungeon-scene-swap.md)).

```mermaid
flowchart TD
  A[Fill the 320×320 grid with cave wall, level 3] --> B[Place up to 11 rooms<br/>7–11 × 6–9 tiles, 3-tile gaps]
  B --> C[Minimum spanning tree over room centres<br/>+ 2 random loop edges]
  C --> D[Carve L-shaped corridors, 3 wide]
  D --> E[BFS from room 0 = entrance<br/>deepest room = Den Lord's lair]
  E --> F[Braziers in room corners<br/>themed clutter inside rooms]
  F --> G[Up to 7 spike traps on corridor tiles<br/>at least 6 apart]
  G --> H[Brood: 1–3 foes in every room<br/>except the entrance and the lair; 10% elite]
  H --> I[Clear the centres of the entrance and lair<br/>for the way up and the Den Lord]
```

| Property | Value |
| --- | --- |
| Floor and wall | `CAVE` (level 0) and `CAVEWALL` (level 3, solid for everyone) |
| Rooms | 9–11 per dungeon (measured over 30 dens); every floor tile reachable from the entrance |
| Brood | 11–22 foes (average 17.8) from the den type's spawn list, at dungeon level |
| Dungeon level | den's area level + 1; the Den Lord is one level higher |
| Spike traps | 7 |
| Generation time | under 15 ms |

| Den type | Clutter |
| --- | --- |
| Bandit Camp | crates, bones |
| Wolf Den | bones |
| Fen Hollow, Slime Pit | glowing mushrooms, bones |
| Sunken Tomb | bones, crates |
| Rime Grotto, Golem Cairn | crystals, crates or bones |

### Under Stone additions (0.9)

After the 0.4 steps, `underStone()` adds floors, a vault, a secret room and hazards from a **separate stream**, `rng(seed·31 + den.id·101 + 9 + depth·13)`, so every first floor keeps its 0.4–0.8 rooms, traps and brood ([ADR-0022](adr/0022-floors-puzzles-and-fallback-pathing.md)). Floor 2 uses `rng(seed·31 + den.id·101 + 5 + 977)` for its rooms.

```mermaid
flowchart TD
  A[0.4 layout: rooms, corridors, traps, brood] --> F{Floor 1 of 2?}
  F -- yes --> S[Deepest room: stairs down + Deep Shrine, no lord]
  F -- no --> L[Deepest room: the Den Lord]
  S --> V
  L --> V[Vault: shuffle dead-end rooms; bar every floor tile touching one]
  V --> C{Entrance still reaches every other room,<br/>and not the vault?}
  C -- no --> V2[Unbar, try the next dead end]
  V2 --> V
  C -- yes --> K{Lever or plate?}
  K -- lever --> KL[Lever in the room furthest from the vault by room graph<br/>never the lord's room]
  K -- plate --> KP[Plate in the neighbouring room, at the tile furthest walk from the bars<br/>hold = 1.2 + distance × 32 / 125 s, clamped 3–9]
  KL --> X
  KP --> X[Secret: a 5×4 chamber carved north of a room,<br/>behind one cracked wall tile; everything round it must be solid wall]
  X --> H[Hazards on room floors, never on the entrance, lord or vault rooms' centres,<br/>traps, levers, plates, chests or bars]
```

| Den type | Floors | Hazard | Placement |
| --- | ---: | --- | --- |
| Fen Hollow (`bog`) | 1 | Poison pools | 70% of rooms, 1–2 pools of radius 1–1.7 tiles |
| Rime Grotto (`ice`) | 1 | Ice | 85% of rooms, 1–2 patches of radius 1.5–2.9 tiles |
| Slime Pit (`pit`), Golem Cairn (`crag`) | 2 | Crumbling floor | 2–4 single tiles per room, never side by side, never within 2 of the centre |
| Sunken Tomb (`tomb`) | 2 | — | |
| Bandit Camp, Wolf Den | 1 | — | |

Measured over 224 floors (4 seeds × 40 dens): 91% have a vault (109 lever, 94 plate), 98% a secret room, and every floor has a path from the entrance to its deepest room. Brood that would stand on a hazard, or inside the vault, is not spawned.

## Collision

`blockedAt(world, x, y, caps)` answers "can this actor stand here?":

```mermaid
flowchart TD
  Q[point x,y + caps] --> O{outside map?}
  O -- yes --> X[blocked]
  O -- no --> CW{cave wall?}
  CW -- yes --> X
  CW -- no --> F{caps.fly?}
  F -- yes --> OK[free]
  F -- no --> D{deep water, no bridge,<br/>and not swim?}
  D -- yes --> X
  D -- no --> P{peak and not climb?}
  P -- yes --> X
  P -- no --> L{level differs by more than 1<br/>from where you stand, and not climb?}
  L -- yes --> X
  L -- no --> S{inside a solid prop's circle?}
  S -- yes --> X
  S -- no --> B{inside a building footprint?}
  B -- yes --> X
  B -- no --> OK
```

`moveActor` checks the destination and a point just ahead in the direction of travel, one axis at a time, so actors slide along walls. An actor that somehow starts inside a blocked spot is allowed to move freely until it is out.

## World stability

Changing anything in steps 1–13 changes every world. Before merging a change to `world.js`, run the [world stability check](TESTING.md#world-fingerprint-check).
