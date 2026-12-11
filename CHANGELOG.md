# Changelog

All notable changes to Sigilward are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/) adapted for a game:

| Bump | Means |
| --- | --- |
| **Major** (1.0) | Content-complete release; save format frozen within the major |
| **Minor** (0.x) | A themed content update: new systems, areas or bosses |
| **Patch** (0.x.y) | Fixes, balance, renames and docs; never breaks saves |

```mermaid
timeline
  title Release history
  section 2026-12-10
    0.1.0 : First playable
          : Open world, combat, mounts, allies, pets
  section 2026-12-11
    0.2.0 Wardens & Bonds : Main story, five bosses
                          : Talents, companion skills, pet bonds, gryphon
    0.3.0 Hearth & Horizon : Bounties, gathering, alchemy, reforging
                           : Weather, generated music, boss balance pass
    0.3.1 : Renamed Kinbound to Sigilward
          : Save migration, repo and docs
    0.4.0 Deep Places : Dungeons under every den
                      : Den Lords, rune wards, traps, save backup
```

## [Unreleased]

## [0.4.0] — 2026-12-11 · Deep Places

### Added
- **Dungeons under every den.** Breaking a den leaves an entrance; press E to descend. Each den type has its own themed dungeon:

  | Den | Dungeon | Den Lord | Brood |
  | --- | --- | --- | --- |
  | Bandit Camp | Smugglers' Tunnels | Varga, the Bandit Chieftain | Bandits, archers |
  | Wolf Den | Gnawed Hollows | Old Greymaw, the Alpha | Greywolves |
  | Fen Hollow | Drowned Warren | The Mire Mother | Lurkers, slimes |
  | Sunken Tomb | Sunken Crypt | Hollow King Ashur | Skeletons, scorpions |
  | Rime Grotto | Rimeheart Caverns | The Rime Sovereign | Frost imps |
  | Golem Cairn | The Golem Forge | The Elder Golem | Golems, imps |
  | Slime Pit | Ooze Cellars | The Slime Monarch | Slimes |

- **Dungeon generator**: 9–11 rooms connected by a minimum spanning tree plus two loops, with 3-wide corridors. The boss lair is the room deepest from the entrance. There are braziers, themed clutter (bones, crates, crystals, glowing mushrooms) and up to 7 spike traps on corridor tiles. Seeded by world seed and den, so a den always has the same dungeon.
- **Den Lords**: seven mini-bosses on the Warden brain with three phases each, behind a **rune ward** that makes them immune until every brood foe in the dungeon is dead.
- **Spike traps** that fire a telegraphed ground marker every 2.6 s while anyone is nearby.
- The Den Lord's **hoard chest** (rare or better) and a second way up appear when the Den Lord falls.
- **Into the Deep**, a guide quest for clearing your first dungeon.
- **Save backup**: *Copy save code* and *Load from code* in the menu, to back up or move a journey between browsers and devices.
- **Dungeon presentation**: cave tiles, torchlight, a dungeon minimap and map view, a "Depths" map icon for open entrances, a dungeon music mood, and a ward-strength line in the HUD.
- New sprite keys: `prop_11`–`prop_15`, `entrance`, `entrance_sealed`, `exit`, `trap`, `tile_cave`, `tile_cavewall`.
- [ADR-0015](docs/adr/0015-dungeon-scene-swap.md): dungeons swap in as a world-shaped object.
- **Documentation**: ROADMAP, CONTRIBUTING, 15 ADRs, and docs on architecture, world generation, AI, gameplay, save format and testing.
- `tools/gen-data-tables.mjs` generates `docs/DATA-TABLES.md` from `src/data.js`.
- `tools/world-fingerprint.mjs` proves a change didn't move existing worlds.

### Changed
- `blockedAt` treats cave walls as solid for everyone, fliers and climbers included.
- Saving underground stores your surface position by the den, so reloading puts you back outside.
- Dying underground returns you to the surface before respawning.
- Mount whistling and fast travel are disabled underground.
- README rewritten with feature tables, a controls matrix and diagrams.

### Compatibility
- The overworld is byte-identical to 0.3.1 (world fingerprint).
- 0.3.1 saves load with progress intact; `delved` starts empty.

## [0.3.1] — 2026-12-11 · Renamed to Sigilward

### Changed
- The game is now **Sigilward**. "Kinbound" was already used by a Steam roguelike with a familiar-team theme and by a free itch.io metroidvania (see [ADR-0013](docs/adr/0013-rename-to-sigilward.md)).
- Save key changed from `kinbound.save.v1` to `sigilward.save.v1`.

### Added
- `migrateSave()`, which copies a save from any old key to the new one the first time the game starts. Old saves load with full progress.
- Repository setup: `.nojekyll` for GitHub Pages, `.gitignore`, and a play link in the README.

## [0.3.0] — 2026-12-11 · Hearth & Horizon

### Added
- **Bounty boards**: a notice board in every village with four new jobs each morning (hunt, den, wanted elite, gather). They are seeded by world, village and day, so everyone with the same seed sees the same board.
  - Carry up to three; rewards pay out instantly when a job finishes.
  - Den and wanted targets are marked on the world map.
  - Wanted elites spawn with two escorts when you come within about 1,100 units.
- **Gathering**: 300 nodes of Sunleaf, Frostcap, Bogroot, Emberbloom and Iron Ore, placed by biome. They regrow two in-game days after you harvest them.
- **Alchemy**: a market tab that brews Healing Draughts, Treats, Elixir of Might (+25% damage), Frostward Tonic (−25% damage taken) and Swiftness Brew (+20% speed). Elixirs last 2 minutes.
- **Reforging**: a market tab that spends Iron Ore and gold to raise an equipped item one level at a time, up to +5 (about +12% stats per level).
- **Buff bar** under the health frame, showing every timed effect and its countdown.
- **Weather**: rain, thunderstorms (lightning flash plus delayed thunder), snowfall, sandstorms and fog. Weather is chosen from biome-weighted tables and fades out if you walk into a biome where it doesn't fit.
- **Generated music**: ten moods (meadow, village, forest, swamp, desert, snow, highland, sea, night, boss), each with its own scale, tempo and chord progression. The boss mood adds drums. B toggles music.
- **Rain and wind sound beds** tied to weather intensity.
- **Ground texture support**: `tile_<biome>` manifest keys with optional variants per tile.
- New sprite keys: `node_*`, `bld_board`.

### Changed
- **Warden balance**, based on a bot-driven fight at level 7 with average gear. Before this change Thornback died in 10 seconds:
  - health ×3, with steeper level scaling (0.26 per level instead of 0.22)
  - +20% damage
  - attack cooldown 1.8 s, down from 2.3 s (0.3 s faster per phase, previously 0.35 s)
  - Result: Thornback takes about 55 s and Kharros about 80 s.
- **Player sword** cooldown 0.36 s (from 0.28 s), finisher 0.6 s (from 0.5 s).
- The frame loop catches errors in update and render, so a single bad frame no longer freezes the game.
- On short screens (under 700 px tall) the quest tracker shows at most two entries; the clock line no longer wraps.

### Fixed
- The new notice board building crashed the renderer before it had art (caught in testing, never released).

## [0.2.0] — 2026-12-11 · Wardens & Bonds

### Added
- **Main story**: Elder Maren by the Hearthmoor well, a dialogue box with live portraits, three story stages, an ending, and a main-quest line in the tracker.
- **Five Warden bosses**, one per biome, each with three phases (66% and 33%):

  | Warden | Biome | Signature attacks |
  | --- | --- | --- |
  | Thornback | Greenwood | Root lines, slams, summons slimes |
  | Ssareth | Sunscar Wastes | Burrows and erupts, acid spit, novas |
  | Ylva | Frostreach | Ice novas, frost rain, summons imps |
  | Mirethrall | Mirefen | Acid spit, poison slam, acid rain |
  | Kharros | Skyspire Peaks | Charges, storm rain, slams, novas |

- **Ground-marker system**: area attacks show a filling red circle before they land ([ADR-0009](docs/adr/0009-ground-marker-telegraphs.md)).
- **Boss health bar** with phase pips; Warden icons on the minimap and world map.
- **Gryphon**, a flying mount earned by breaking Kharros. Companions fly with you.
- **Talent tree**: 12 talents in Blade, Flame and Kin, with capstones after 4 points in a tree. Paid reset.
- **Companion signature skills**: Shield Wall, Volley, Sanctuary, Shadowstep.
- **Pet bonds**: five levels with +8% stats each; at bond 3 pets learn Howl, Gore, Dive or Pounce.
- Stuns, burn and bleed damage over time, party damage reduction and attack buffs.
- Art for the Elder, the gryphon, five bosses and acid projectiles.

### Changed
- Companions step out of ground markers that are about to go off.
- Repeated identical toasts no longer stack.
- Warden placement uses its own RNG stream, so 0.1 worlds keep every den, chest and shrine where it was ([ADR-0006](docs/adr/0006-separate-rng-streams.md)).
- Old saves get skill points back-filled for their current level.

### Fixed
- A Warden's data object was overwritten by its defence stat (both named `def`). Renamed to `wd`.

## [0.1.0] — 2026-12-10 · First playable

### Added
- Procedural 320×320-tile world: ten biomes, five elevation levels with cliffs, coasts, sea isles, six villages, roads and bridges. Generation uses percentile thresholds so the biome mix is stable across seeds.
- 2.5D oblique renderer with row-ordered occlusion, fading occluders, night lighting and a vignette.
- Player combat: three-hit combo, Firebolt, Whirlwind, dodge roll with invulnerability frames; hit-stop, knockback, crits, floating damage numbers.
- Nine foe types (melee, ranged and a charging golem), elites, distance-based levels and stronger night spawns.
- 34 monster dens of seven kinds that spawn foes until destroyed.
- Mounts: Horse (gallop and trample), Craghorn Goat (climbs peaks) and Shellback (swims), plus whistle-to-call.
- Four hireable allies with different AI roles; they ride with you when you're mounted.
- Taming: subdue wild beasts and use a Treat. Four pet species that fight and fetch loot.
- Party orders: follow, engage, hold.
- Six villages (inn, stable, market, well) and ten shrines with fast travel and respawn.
- Gear in four rarities, shops, gold, potions, Treats, XP and levels with companion scaling.
- Seven guide quests.
- HUD, minimap, fog-of-war world map, and Pack, Party, Inn, Stable and Market panels.
- Keyboard and mouse, gamepad and touch controls.
- Autosave to localStorage.
- Sprite override layer with `assets/sprites/manifest.json` and a written spec.

[Unreleased]: https://github.com/CptNope/Sigilward/compare/main...HEAD
[0.4.0]: https://github.com/CptNope/Sigilward/pull/3
[0.3.1]: https://github.com/CptNope/Sigilward/pull/1
[0.3.0]: https://github.com/CptNope/Sigilward/pull/1
[0.2.0]: https://github.com/CptNope/Sigilward/pull/1
[0.1.0]: https://github.com/CptNope/Sigilward/pull/1
