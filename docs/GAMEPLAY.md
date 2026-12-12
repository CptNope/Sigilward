# Gameplay and balance

The rules behind the numbers: combat maths, abilities, progression, economy, and the balance notes behind the current tuning. For raw stats see [DATA-TABLES.md](DATA-TABLES.md), which is generated from the game data.

## Core loop

```mermaid
flowchart LR
  Explore[Explore the map] --> Fight[Fight foes, dens, Wardens]
  Fight --> Loot[Gold, gear, materials, XP]
  Loot --> Grow[Level up, talents,<br/>gear, reforging, elixirs]
  Grow --> Party[Hire allies, tame pets,<br/>buy and earn mounts]
  Party --> Reach[Reach new terrain:<br/>peaks, sea, sky]
  Reach --> Explore
  Fight --> Depths[Break dens → dungeons → Den Lord hoards]
  Depths --> Loot
  Fight --> Bounties[Bounty and quest payouts]
  Bounties --> Grow
```

## Damage

```mermaid
flowchart TD
  A[attacker atk × move multiplier] --> P{attacker is an ally or pet?}
  P -- yes --> PL[× 1 + 0.10·Pack Leader]
  P -- no --> H
  PL --> H{Howl active and attacker is a hero?}
  H -- yes --> H2[× 1.25] --> M
  H -- no --> M{Might active and attacker is the player?}
  M -- yes --> M2[× 1.25] --> S
  M -- no --> S{target is a hero and Shield Wall is up?}
  S -- yes --> S2[× 0.6] --> W
  S -- no --> W{target is the player and Frostward is up?}
  W -- yes --> W2[× 0.75] --> R
  W -- no --> R[× random 0.9–1.1, minus 0.6 × target defence, minimum 1]
  R --> U{holy bolt vs undead?} -- yes --> U2[× 2] --> C
  U -- no --> C{crit roll}
  C -- crit --> C2[× 1.75]
```

| Rule | Value |
| --- | --- |
| Player crit chance | 12% + 4% per Precision rank |
| Forced crit | Thorne's Shadowstep |
| Damage over time | Poison, burn and bleed tick once a second for 3–4 s and ignore defence |
| Player i-frames | 0.3 s after taking a hit; 0.34 s during a roll |
| Knockback | Halved on the player and on elites; ×0.3 on chargers; none on dens and Wardens |
| Hit-stop | 0.05 s at ×0.15 speed whenever the player's swing connects |

## Player abilities

| Ability | Input | Cost | Cooldown | Multiplier | Reach or shape |
| --- | --- | --- | --- | --- | --- |
| Slash 1 and 2 | J / click | — | 0.36 s | 1.0× | 50 (64 mounted), 2.1 rad arc |
| Slash 3 (finisher) | J / click | — | 0.6 s | 1.6× | 60 (74 mounted), 2.7 rad arc, big knockback |
| Cleave (talent) | finisher | — | — | 1.2× | 46-radius shockwave 70 units ahead |
| Firebolt | K / right click | 10 MP | 0.45 s | 1.35× (+15%/Kindling) | Projectile, explodes for 48 radius |
| Fanfire (talent) | Firebolt | — | — | 0.7× each | Two extra bolts at ±0.28 rad |
| Whirlwind | Q | 20 MP | 4 s | 1.5× | Full circle, 78 radius |
| Inferno (talent) | Whirlwind | — | — | 0.22× atk per rank per tick | Burn for 3 s |
| Roll | Space | 22 stamina | — | — | 0.3 s dash at 330, 0.34 s i-frames |
| Gallop | hold Space while mounted | 22 stamina/s (−25%/Born Rider) | — | 0.8× trample | 1.45× speed |
| Healing Draught | F | 1 draught | 1 s | — | +45% max HP |

Stamina regenerates 26/s, and mana 3.2/s (+30% per Wellspring rank).

## Progression

| Level | XP to next | Total XP | Max HP | Base ATK | Base DEF | Max MP |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 45 | 45 | 100 | 10.0 | 2.0 | 40 |
| 2 | 132 | 177 | 114 | 12.2 | 2.9 | 45 |
| 3 | 247 | 424 | 128 | 14.4 | 3.8 | 50 |
| 4 | 386 | 810 | 142 | 16.6 | 4.7 | 55 |
| 5 | 545 | 1,355 | 156 | 18.8 | 5.6 | 60 |
| 6 | 723 | 2,078 | 170 | 21.0 | 6.5 | 65 |
| 7 | 919 | 2,997 | 184 | 23.2 | 7.4 | 70 |
| 8 | 1,130 | 4,127 | 198 | 25.4 | 8.3 | 75 |
| 9 | 1,356 | 5,483 | 212 | 27.6 | 9.2 | 80 |
| 10 | 1,597 | 7,080 | 226 | 29.8 | 10.1 | 85 |
| 12 | 2,118 | 11,049 | 254 | 34.2 | 11.9 | 95 |
| 15 | 2,993 | 19,130 | 296 | 40.8 | 14.6 | 110 |

XP to the next level is `round(45 × L^1.55)`. Gear adds on top of the base stats; Keen Edge then multiplies attack.

```mermaid
xychart-beta
  title "XP needed per level"
  x-axis [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
  y-axis "XP" 0 --> 3200
  bar [45, 132, 247, 386, 545, 723, 919, 1130, 1356, 1597, 1851, 2118, 2398, 2690, 2993]
```

| Source of power | How |
| --- | --- |
| Levels | Stats above; +1 talent point each; full heal |
| Wardens | +1 talent point each, epic and rare gear |
| Gear | Weapon, armour, charm; four rarities; tier name every 3 levels |
| Reforging | +1 to +5 on equipped gear, about 12% per level |
| Elixirs | 2-minute buffs |
| Companions | Scale with your level: HP +14%/level, ATK +13%/level |
| Pet bond | +8% per bond level, skill at bond 3 |

### Companions (0.6)

| Lever | Value |
| --- | --- |
| Ally base scaling | Health × (1 + 0.14·(L−1)), attack × (1 + 0.13·(L−1)), defence + 0.6·(L−1), where L is your level |
| Ally gear | The item's attack, defence and health are added in full, then loyalty multiplies |
| Loyalty | +6% attack and health per level above 1; thresholds 40 / 120 / 260 / 480 |
| Loyalty gain | 1 per kill, 3 per elite, 5 per den, 20 per boss (each active ally within 700); 2 per minute of travel; 160–220 from their personal quest |
| Saddle | +8% / 16% / 25% riding speed for 150 / 350 / 700g |
| Barding | +25% / 50% / 80% mount health for 120 / 300 / 600g |

A fresh ally reaches loyalty 2 (their quest) after roughly 40 kills, or 20 minutes of travel, or a mix of both. Loyalty 3 (second skill) takes about three times that.

### Side quests (0.5)

Rewards sit around 1.5× a bounty of the same effort, with permanent perks where they change how you play. The full table is in [STORY](STORY.md#the-quests).

| Perk | Value |
| --- | --- |
| Forge (Tamsin) | Reforging costs 25% less ore (rounded up, at least 1) and gold |
| Alchemist (Corwin) | Healing Draught: 1 Sunleaf instead of 2 |
| Contacts (Rook) | Bounty gold × 1.25 |
| Surveys (Ilse) | Every shrine marked on the map |
| Annals and Hollowmaw | +1 skill point each |

## Foe scaling

| Property | Formula |
| --- | --- |
| Area level | `1 + floor(tiles from start ÷ 17)`, +1 at night, max 30 |
| Foe health | base × (1 + 0.24·(L−1)), ×2.6 if elite |
| Foe attack | base × (1 + 0.15·(L−1)), ×1.4 if elite |
| Foe XP | base × (1 + 0.3·(L−1)), ×3 if elite |
| Den health | base × (1 + 0.25·(L−1)) |
| Warden level | max(4, area level + 2) |
| Warden health | base × 3 × (1 + 0.26·(L−1)) |
| Warden attack | base × 1.2 × (1 + 0.13·(L−1)) |
| Dungeon level | den's area level + 1 |
| Den Lord health | base × 2 × (1 + 0.26·(L−1)) at dungeon level + 1 |
| Den Lord attack | base × 1.1 × (1 + 0.13·L) |
| Spike trap | 10 + 3.5 × dungeon level per hit |
| Hollowmaw | Level max(yours + 1, area + 3); health 2,000 × 3 × (1 + 0.26·(L−1)); attack 22 × 1.2 × (1 + 0.13·(L−1)) |
| Hunt targets | Elite at area level + 3 with two escorts 2 levels lower |

## Economy

| Spend | Cost |
| --- | --- |
| Healing Draught | 25g (or brew: 2 Sunleaf) |
| Treat | 15g (or brew: Sunleaf + Bogroot) |
| Horse | 120g |
| Craghorn Goat / Shellback | 300g each |
| Allies | 100–140g |
| Shop gear | 3× item value |
| Reforge +n | (2 + current plus) Iron Ore + item value × (1 + plus) × 0.8 gold |
| Talent reset | 50g × your level |
| Death | lose 10% of gold |

| Earn | Typical |
| --- | --- |
| Foe kill | 0–20g by type, ×(1 + 0.2·(L−1)) |
| Den | 30 + 14·level gold, Fine-or-better gear, often a draught |
| Chest | wild: 20 + 8·L; summit and far-shore: 120 + 20·L, plus rare-or-better gear |
| Warden | 220 + 35·L gold, an epic and a rare item |
| Den Lord | 120 + 25·L gold, a rare item, a draught, and a hoard chest (120 + 20·L gold, rare or better) |
| Vault chest (0.9) | 120 + 20·L gold plus 60 + 15·L more, rare-or-better gear, two draughts (L = floor level + 1) |
| Secret chest (0.9) | 120 + 20·L gold plus 80 + 20·L more, **epic** gear, a Treat; chance of a draught |
| Bounties | see [data tables](DATA-TABLES.md#bounties) |
| Guide quests | 40–220g each |
| Story ending | 500g and 800 XP |
| Selling | item value |

## Dungeon hazards (0.9)

| Hazard | Effect | Avoid it by |
| --- | --- | --- |
| Poison pool | 3 + 1.1·level damage every 0.5 s on foot | Rolling through (no damage mid-roll), flying pets |
| Ice | Your speed eases toward where you steer (rate 1.7/s), up to 1.15× normal; bumping a wall sheds 70% of it | Short taps; walls stop you |
| Crumbling floor | Falls 0.8 s after a party member steps on it: 12% of max health (at least 6) to anyone on it, a shove, then a hole nobody on foot can cross | Keep moving; the cracks show which tiles |
| Spike trap | 10 + 3.5·level, 0.85 s warning (0.4) | Watch the red flash |
| Plate bars | Fall 3.5–7 s after the plate is released | Hold (3), switch (C), a second player, or a quick run |

## Time and weather

| Clock | Effect |
| --- | --- |
| A day lasts 6 minutes | The new game starts at about 07:00 |
| Night (about 19:00–05:00) | Darkness up to 62%, light around you and in villages, +1 foe level, 35% of spawns are skeletons, more foes (11 instead of 8) |
| Inn rest at night | Skips to morning and saves |
| Weather | Re-rolled every 100–240 s from the biome's table; visual and audio only |

## Balance notes

The 0.3 balance pass used a bot that plays a Warden fight at normal strength: it rolls out of markers and away from projectiles, drinks below 40% health, kites at range with Firebolt, and uses Whirlwind up close. Setup: player level 7 with level-7 Fine gear (weapon, armour, charm), talents Keen 3 / Precision 1 / Pack Leader 2, Bran and Mira, and a wolf at bond 2.

| Fight | Before 0.3 tuning | After |
| --- | --- | --- |
| Thornback (level 9) | dead in about 10 s, player untouched | about 55 s; no deaths, no potions needed |
| Kharros (level 7, on peaks) | — | about 80 s at the observed rate; player took steady damage, wolf dropped to 18% |

The bot dodges almost perfectly, so people will take more damage. Treat these as a lower bound on difficulty. A human playtest pass is scheduled before 1.0 ([roadmap](../ROADMAP.md)).
