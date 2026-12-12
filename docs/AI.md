# AI

Every non-player actor runs one of seven small brains, chosen by `kind`. They share building blocks (`step`, `moveTo`, `wander`, `fight`, `strike`) so behaviour feels consistent ([ADR-0008](adr/0008-shared-fight-brain.md)).

| Kind | Brain | Thinks every | Key timings |
| --- | --- | --- | --- |
| `enemy` | `updateEnemy` → `fight` | target re-picked every 0.3 s | melee wind-up 0.38 s, ranged 0.42 s, charge 0.7 s, slam 0.55 s |
| `boss` | `updateBoss` → `startPattern` / `bossStrike` | pattern cooldown 1.8 s (−0.3 s per phase) | marker delays 0.6–1.6 s; Den Lords share this brain |
| `ally` / `pet` | `updateCompanion` → `companionSkill`, `fight` | target re-picked every 0.25 s | wind-up 0.10–0.12 s |
| `beast` | `updateBeast` | — | subdued for 15 s |
| `den` | `updateDen` | spawns every 6–9 s within 760 units | cap 3 + level/4 alive |
| `mount` | `updateMountEnt` | — | runs to you when called |
| `villager` | `updateVillager` | — | wanders; the Elder faces you |

## Building blocks

| Function | Does |
| --- | --- |
| `step(e, angle, speed, dt)` | Moves along an angle; if blocked, tries ±0.8 rad, then ±1.5 rad (simple steering around obstacles) |
| `moveTo(e, x, y, speed, dt, stop)` | Faces and steps toward a point; returns true on arrival |
| `wander(e, dt, radius, speed)` | Every 1.5–5 s, picks idle (40%) or a point near home |
| `fight(e, target, dt, speed)` | Approach, kite or strafe by `ai` type; starts a wind-up when in range and off cooldown |
| `strike(e, target)` | Resolves the wind-up: melee arc, projectile with target leading, dash, or slam |
| `placeNear(e, x, y, r)` | Finds a valid spot near a point (used for spawns and teleports) |

## Foes

```mermaid
stateDiagram-v2
  [*] --> Sleeping: more than 1,150 from player, no target
  Sleeping --> Wandering: player within range
  Wandering --> Fighting: hero within aggro, or hit
  Fighting --> Fighting: approach / kite / strafe
  Fighting --> WindUp: in range and cooldown ready
  WindUp --> Fighting: strike (dodgeable)
  Fighting --> Leashing: more than 820 from home
  Leashing --> Wandering: home reached (heals 25%/s on the way)
  Fighting --> Stunned: stunT > 0
  Stunned --> Fighting
  Fighting --> [*]: dead (XP, gold, drops, bounty progress)
```

**Target choice** (every 0.3 s): a taunting knight wins. Otherwise keep the current target if it's still valid and within 1.9× aggro range, else take the nearest hero inside aggro range. Idle mounts are mostly ignored (70% skip).

**By type:**

| `ai` | Movement | Attack |
| --- | --- | --- |
| `melee` | Close to `range + target.r × 0.6` | 1.8 rad arc after the wind-up |
| `ranged` | Hold between 42% and 90% of range; strafe and flip direction at random | One projectile aimed ahead of the target (up to 0.35 s of lead) |
| `charger` | Slow approach | Charge (0.7 s wind-up, then 0.55 s dash at 360) when 70–280 away; slam (all around, 0.55 s wind-up) when close |

**Spawning:**

```mermaid
flowchart LR
  T[every 1.2 s] --> C{foes near you below cap?<br/>8 by day, 11 at night,<br/>none inside villages}
  C -- yes --> R[random point 640–960 away]
  R --> B[biome spawn list<br/>35% skeleton at night]
  B --> V{valid spot?<br/>not a village or zone}
  V -- yes --> G[group: wolves 2–3, others 1–2<br/>level = distance band, +1 at night<br/>6% elite from level 2]
```

Level by distance: `1 + floor(tiles from start / 17)`, capped at 30.

## Companions

```mermaid
stateDiagram-v2
  [*] --> Following
  Following --> Fighting: valid target under current orders
  Fighting --> Following: target gone
  Following --> Fetching: pet sees loot within 220
  Fetching --> Following
  Following --> Dodging: inside a foe marker with under 0.7 s left
  Fighting --> Dodging
  Dodging --> Following
  Following --> Teleport: more than 640 away (not on Hold)
  Teleport --> Following
  Following --> Routing: no progress for 0.7 s (0.9)
  Routing --> Following: A* path walked, or goal moved
  Fighting --> Downed: HP 0
  Downed --> Following: 20 s (8 s with Rallying Cry) or E to revive
```

**Orders** decide what counts as a target:

| Order | Anchor | Radius | Also takes |
| --- | --- | ---: | --- |
| Follow (1) | player | 270 | Only foes already attacking the party, or anything within 150; never dens |
| Engage (2) | player | 430 | Anything hostile, including dens |
| Hold (3) | the spot where you pressed it | 240 | Anything hostile except dens |

**Stances (0.6)** sit on top of the order, per ally:

| Stance | Radius | Target rule |
| --- | ---: | --- |
| Balanced | as the order | Your last target if it's in range, otherwise the nearest valid foe |
| Focus | 560 | Your last target from much farther away; otherwise as Balanced |
| Guard | 170 | Only foes attacking the party or within 110 of you; drops a target that strays past 240 from you. Mira heals anyone under 85% instead of 68% |

The player's last target always takes priority if it's within radius + 80.

**Formation:** allies take slots behind you at ±0.65 rad off your movement direction, 44 units back (62 mounted). The pet sits 2.1 rad off your movement direction (to the side and slightly behind), 34 units out (46 mounted). Companions speed up to ×1.45 when more than 140 from their slot.

**Signature skills** are checked every frame once their cooldown is up:

| Companion | Skill | Fires when | Effect |
| --- | --- | --- | --- |
| Bran | Shield Wall | 3+ foes near you, anyone under 60%, or a Warden fight | Party takes −40% damage for 5 s |
| Bran | Taunt (passive, 7 s) | Foes within 170 targeting someone else | They target Bran for 4 s |
| Isla | Volley | Target within 320 | 72-radius gold marker, 0.55 s, 2.4× attack |
| Mira | Heal (passive, 4.5 s) | Anyone in range under 68% | Heals 2.4×atk + 12 + 8% max HP |
| Mira | Sanctuary | 2+ under 60%, or anyone under 35% | Heals the whole party 35% and cures poison |
| Thorne | Shadowstep | Target within 320 (not a den) | Teleports behind the target; forced crit at 2.6× |
| Wolf (bond 3) | Howl | Has a target | Party +25% damage for 6 s |
| Boar (bond 3) | Gore | Target within 240 | 2× damage, 1.5 s stun |
| Owl (bond 3) | Dive | Target within 240 | 2.2× damage, 1.5 s stun |
| Lynx (bond 3) | Pounce | Target within 240 | 1.6× damage, bleed for 4 s |
| Mire Toad (bond 3) | Tongue Snare | Target 40–260 away | Pulls it to the toad, 1.5 s stun, 1.5× damage (bosses: slowed 3 s instead) |
| Crag Ram (bond 3) | Battering Charge | Target 50–300 away | A 0.5 s dash through foes: 1.3× damage and heavy knockback to each |
| Tidecrab (bond 3) | Shell Guard | Foes within 220 (not bosses) | Taunts them for 5 s; the crab takes half damage for 5 s |

**Second skills (loyalty 3, 0.6)** run on their own cooldown (`companionSkill2`):

| Ally | Skill | Fires when | Effect |
| --- | --- | --- | --- |
| Bran | Intercept | You drop below 40% health | Bran moves beside you; for 5 s half of every hit on you goes to him instead |
| Isla | Pinning Shot | Target within 340 | 2.2× damage; 2 s root (bosses: 4 s slow) |
| Mira | Second Wind | A companion is down within 320 | Revives them at 60% |
| Thorne | Fan of Knives | 2+ foes within 120 | 1.6× damage and a 4 s bleed to each |

**Banter (0.6):** when no foe is within 450 and no boss is engaged, every 110–200 s the party plays one exchange from `BANTER` whose speakers are all present, as speech bubbles 2.8 s apart. Exchanges with more speakers are preferred, and none repeats until all the available ones have played.

Wardens can't be stunned.

### Getting round walls (0.9)

`followTo(e, x, y, sp, dt, stop)` is how companions reach their follow slot and how the hero follows you while you play someone else ([ADR-0022](adr/0022-floors-puzzles-and-fallback-pathing.md)).

| Step | Rule |
| --- | --- |
| Steer | `moveTo()` straight at the goal, with `step()`'s ±0.8 / ±1.5 rad sidesteps |
| Check | Every 0.7 s: farther than 60, goal moved under 40, and got under 12 closer → stuck |
| Route | `findPath()`: 8-way A* on tiles, no corner cutting, cliff rule (±1 level) unless the body climbs or flies; ends next to the goal if the goal tile itself is blocked |
| Bounds | Dungeon rect, or 24 tiles round both ends on the surface; at most 2,500 nodes underground, 1,200 on the surface; retries at most every 1.2 s |
| Walk | Waypoint to waypoint; dropped after 6 s or if the goal moves more than 3 tiles from its end |
| Give up | Three failed searches in a row (shut in a vault): the body rejoins the party with a puff |

Foes don't use it; they still chase with plain steering.

## The hero on AI and player-driven companions (0.7)

| Situation | Behaviour |
| --- | --- |
| Hero, not driven | Targets the nearest foe within 260 (provoked beasts only) while within 420 of player 1's body, and fights it with the melee brain (range 34, 0.5 s cooldown). Otherwise follows 40 behind player 1's body; teleports beside it past 700. Drinks a draught below 30% health |
| Companion driven by a player | No AI target choice. Passives still run (Mira's heals, Bran's taunt). A roll has a 0.9 s cooldown and 0.3 s of invulnerability. Holding attack repeats at the companion's normal cooldown. Without aim, attacks snap to the nearest foe ahead |
| Skills pressed by a player | `force` skips the AI's conditions; a target is picked ahead within 340–360. Skills that need a target and find none say "no target" |
| Player 2's leash | Pulled back to 560 units from player 1's body |

## Wardens

Wardens don't use `fight()`. They run a **pattern list per phase** and wait out a short recovery after each attack.

```mermaid
stateDiagram-v2
  [*] --> Dormant
  Dormant --> Engaged: player within 430, or any hero hit
  Engaged --> Reset: player more than 900 from the arena
  Reset --> Dormant: full heal, markers cleared
  state Engaged {
    [*] --> Moving
    Moving --> Pattern: cooldown ready
    Pattern --> WindUp: spit / nova / charge / summon
    Pattern --> Markers: slam / roots / rain
    Pattern --> Burrowed: burrow
    WindUp --> Busy: bossStrike
    Markers --> Busy
    Burrowed --> Emerging: 1.5 s chasing underground
    Emerging --> Busy: 95-radius eruption
    Busy --> Moving
  }
  Engaged --> PhaseUp: HP under 66% / 33%
  PhaseUp --> Engaged: enraged (faster, new list)
  Engaged --> Broken: HP 0
```

| Pattern | Telegraph | What lands |
| --- | --- | --- |
| `slam` | 125-radius marker on the boss, 1.0 s | 1.6× attack, heavy knockback |
| `roots` | A line of 7 (+2 per phase) markers toward the target; side lines from phase 2 | 1.2× each, staggered by 0.09 s |
| `rain` | 5 + 3/phase markers (48 radius) on and around each hero | 1.3× each, may poison or storm |
| `spit` | Red cone, 0.55 s | Fan of 3 + 2/phase projectiles |
| `nova` | Expanding ring, 0.85 s | 12 + 4/phase projectiles all around |
| `charge` | Long red lane, 0.8 s | 0.7 s dash, 1.3× to anyone in the way |
| `summon` | Ring, 0.6 s | 2 + phase adds (max 5 alive) |
| `burrow` | Dust trail chases the target | 95-radius eruption after 0.65 s |

Wardens stay within 380 of their home, retarget at random over time (65% the player), and walk faster each phase.

## Den Lords and dungeon foes

Den Lords are `boss` actors with `mini: true`; they run exactly the Warden brain above, with their own pattern lists ([data tables](DATA-TABLES.md#dungeons-and-den-lords)).

```mermaid
stateDiagram-v2
  [*] --> Warded: spawned in the lair
  Warded --> Warded: immune, shows warded on hit
  Warded --> Dormant: last brood foe dies → ward shatters
  Dormant --> Engaged: within 280, or hit
  Engaged --> Broken: HP 0 → hoard chest + way up + delved
```

| Dungeon actor | Difference from the overworld |
| --- | --- |
| Brood foes (`dng: true`) | Aggro capped at 200 so a room doesn't pull its neighbours; leash home is their room's centre |
| Den Lord summons | Aggro 400; they don't count toward the ward |
| Spike traps | Not actors: every 2.6 s, if a hero is within 300, a trap drops a 24-radius foe marker (0.85 s fuse, 10 + 3.5·level damage). Foes ignore traps |
| Vault bars (0.9) | Not actors: closed bars block everyone, fliers included, through `blockedAt`. Plate bars won't drop while anyone stands under them |
| Hazards (0.9) | Checked every 0.5 s for party members on foot: poison deals 3 + 1.1·level (not while rolling); a crumbling tile falls 0.8 s after it's stepped on and hits anyone on it, foes included, for 12% of max health. Foes don't trigger hazards |
| Den Lord on two-floor dungeons | On floor 2, one level higher than floor 1's brood; floor 1's deepest room is empty and safe |

## Hollowmaw (0.5)

The post-game boss is a `boss` actor with `wid: 'hunger'`, on the Warden brain. Its patterns take one move from each Warden (Thornback's roots, Ssareth's spit, Ylva's nova, Mirethrall's rain, Kharros's charge) and summon skeletons. It fires `shadow` bolts. It wakes within 1,300 of its lair and despawns past 1,900, like a Warden, but only while *The Hunger Beneath* is on its fight step. Its death goes to `hungerDefeated()`, not the sigil count.

## Quest targets and villagers (0.5)

| Actor | Behaviour |
| --- | --- |
| Hunt target (`sideId`) | An elite of the step's enemy type, level = area + 3, named (Old Notch, Red Garrick), with two lower-level escorts. Spawned within 1,100 of its saved spot; doesn't count toward the ambient foe cap |
| Named villager (`npc`) | Wanders within 26 of their spot at 30% speed; stops and faces you within 90; shows their name within 150; refreshes their **!** or **?** every 0.4 s |
| Generic villager | Wanders within 150. Before 0.5, none spawned in Hearthmoor, because the Elder counted as one of them. Fixed |

## Wild beasts and taming

See [ADR-0011](adr/0011-subdue-before-tame.md) for the full state diagram. In short: they wander until a hero hits them, fight their attacker, and at ≤30% health become subdued for 15 s, during which E with a Treat tames them.

## Mounts

An idle mount grazes near where you left it. When called it runs to you at its full speed (×1.1), mounts you automatically within 34 units, and relocates near you if it's more than 900 away. If it's killed while idle it flees to the stable, and you have to wait 45 s before calling it again.
