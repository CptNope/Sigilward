# Changelog

## 0.3.1 — 2026-12-11 · Renamed to Sigilward

### Changed
- The game is now called **Sigilward**. "Kinbound" was already in use by a Steam game and an itch.io game.
- The save key is now `sigilward.save.v1`. Saves under the old `kinbound.save.v1` key are copied over automatically the first time the game starts.

## 0.3.0 — 2026-12-11 · Hearth & Horizon

### Added
- Bounty boards in every village with daily hunt, den, wanted-elite and gathering jobs; up to three active; map markers; instant payout
- 300 gathering nodes across five materials that regrow after two days
- Alchemy at markets: Healing Draught, Treat, Elixir of Might, Frostward Tonic, Swiftness Brew
- Timed buffs shown under the health frame
- Reforging equipped gear with Iron Ore and gold, up to +5
- Weather by biome: rain, thunderstorms with lightning and thunder, snow, sandstorms, fog; rain and wind sound beds
- Generated music with ten moods (regions, village, night, boss); B toggles it
- Ground texture support through `tile_*` sprite keys

### Changed
- Warden balance: ×3 health, +20% damage, faster attack cadence
- Player sword swings: 0.36 s (finisher 0.6 s), down from 0.28 s / 0.5 s
- The frame loop survives a single error instead of freezing
- 0.2 saves load with world layout intact (boards and nodes don't move anything)

## 0.2.0 — 2026-12-11 · Wardens & Bonds

### Added
- Main story: Elder Maren in Hearthmoor, a dialogue box with portraits, three story stages and an ending
- Five Warden bosses, each with three phases and a mix of slam, root lines, falling rain, spit fans, novas, charges, burrowing and summoned adds
- A ground-marker system: area attacks show where and when they will land
- A boss health bar with phase pips, plus Warden icons on the minimap and world map
- Gryphon flying mount, earned by breaking Kharros. Companions fly with you
- Skill tree: 12 talents across Blade, Flame and Kin, with capstones and a paid reset
- Companion signature skills: Shield Wall, Volley, Sanctuary, Shadowstep
- Pet bond levels (1–5) with stat growth; bond 3 unlocks Howl, Gore, Dive or Pounce
- Stuns, burn and bleed damage over time, party damage reduction and attack buffs
- Elder art, acid projectiles and art for all five bosses

### Changed
- Companions step out of danger zones about to go off
- Repeated identical messages no longer stack
- 0.1 saves load cleanly: Warden placement uses its own random stream, so existing worlds keep every den, chest and shrine where it was. Skill points are back-filled for your current level

## 0.1.0 — 2026-12-10

First playable prototype.

### Added
- Procedural 320×320-tile open world: ten biomes, five elevation levels with cliffs, sea isles, roads, bridges
- 2.5D oblique renderer with row-ordered occlusion, fading occluders and night lighting
- Player combat: 3-hit combo, Firebolt, Whirlwind, dodge roll; hit-stop, knockback, crits
- Nine enemy types with telegraphed attacks (melee, ranged, charging golem), elites, distance-based levels and night spawns
- 34 monster dens of seven kinds that spawn foes until destroyed
- Mounts: Horse (gallop and trample), Craghorn Goat (climbs peaks), Shellback (swims), plus whistle-to-call
- Recruitable allies: Knight, Ranger, Cleric, Rogue, each with its own AI role; they ride with you when you're mounted
- Taming: subdue wild beasts and use a Treat. Four pet species that fight and fetch loot
- Party orders: follow, engage, hold
- Six villages with inn, stable, market and well; ten shrines with fast travel and respawn
- Gear in four rarities, shops, gold, potions, treats, XP and levels with companion scaling
- Seven guide quests
- HUD, minimap, fog-of-war world map, Pack, Party, Inn, Stable and Market panels
- Keyboard, mouse, gamepad and touch controls
- Autosave to localStorage
- Sprite override layer with `assets/sprites/manifest.json` and a written spec
