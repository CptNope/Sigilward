# Sigilward

**Play it:** https://cptnope.github.io/Sigilward/

A 2.5D open-world action RPG that runs in the browser. You fight in real time alongside companions you recruit, pets you tame and mounts you ride. All the art is vector placeholder for now, and the game is built so each piece can be swapped for a sprite sheet without touching game code.

No build step, no dependencies: plain ES modules and a single `<canvas>`.

## Run it

```bash
python3 -m http.server 8000   # or any static server
# open http://localhost:8000
```

It needs to be served over HTTP, not opened from `file://`, because it uses ES modules and `fetch`. GitHub Pages works as-is.

## What's in this build

- **Open world:** a 320×320-tile procedural map (about 10,000 × 10,000 world units) with ten biomes, five elevation levels with cliffs, coasts, sea isles, roads and bridges. The world seed can be typed on the title screen.
- **2.5D renderer:** a 3/4 oblique ground plane with raised terrain, drawn row by row so cliffs, buildings, trees and characters occlude each other correctly. Trees and roofs fade when you walk behind them.
- **Combat:** a three-hit sword combo, a Firebolt (area damage), a Whirlwind and a dodge roll with i-frames. Enemies telegraph their attacks with red ground markers. There is hit-stop, knockback, crits and floating numbers.
- **Mounts:** buy a Horse (fast, with a gallop that tramples), a Craghorn Goat (climbs cliffs and the impassable peaks) or a Shellback (swims the open sea). Whistle with R and your mount runs to you.
- **Allies:** hire Bran the Knight (taunts), Isla the Ranger (archer who kites), Mira the Cleric (heals, double damage to undead) and Thorne the Rogue (flanks). Two travel with you at once, and they **ride alongside you** on matching mounts whenever you're mounted.
- **Pets:** weaken a wild Wolf, Boar, Owl or Sand Lynx until it gives up, then press E with a Treat. Pets fight beside you and fetch loot.
- **Party orders:** Follow, Engage (hunts dens too) and Hold position.
- **World:** 6 villages, each with an inn, stable, market and well; 34 monster dens that keep spawning until you destroy them; 10 shrines that act as fast travel and respawn points; and chests, the best of them on mountain summits and far isles.
- **Progression:** XP and levels (companions scale with you), randomised gear in four rarities, gold, shops, seven guide quests, a day/night cycle with stronger night spawns and undead, and distance-based enemy levels.
- **UI:** HUD, minimap, a world map with fog of war and click-to-travel, and Pack, Party, Inn, Stable and Market screens.
- **Input:** keyboard and mouse, gamepad, and touch (virtual stick with buttons; add `?touch` to the URL to force it on).
- **Saving:** autosaves to `localStorage` every 40 seconds, at inns and shrines, and when the tab closes.

### New in 0.2: Wardens & Bonds

- **Main story:** Elder Maren by the Hearthmoor well sends you after the five Wardens, then ends the story once you hold all five sigils. Dialogue is shown in its own box with portraits.
- **Warden bosses:** Thornback (Greenwood), Ssareth (Sunscar), Ylva (Frostreach), Mirethrall (Mirefen) and Kharros (Skyspire Peaks, reachable by goat). Each has three phases built from these attacks: slam, root lines, falling rain, spit fans, novas, charges, burrowing and summoning adds. Every big hit is marked on the ground before it lands, and a boss health bar with phase pips appears during the fight. Each Warden gives a skill point and epic gear.
- **Gryphon:** breaking Kharros earns a flying mount that crosses sea, cliffs and peaks. Your companions fly alongside you.
- **Skill tree (T):** Blade, Flame and Kin trees with 12 talents, each tree ending in a capstone. You earn one point per level and per Warden, and can reset them for gold.
- **Companion skills:** Bran's Shield Wall, Isla's Volley, Mira's Sanctuary and Thorne's Shadowstep, used automatically by their AI.
- **Pet bonds:** pets earn bond from fights, getting stronger each level. At bond 3 they learn a skill: Howl, Gore, Dive or Pounce.
- **Combat:** stuns, burn and bleed damage over time, and companions now step out of danger zones.

### New in 0.3: Hearth & Horizon

- **Bounty boards:** every village has a notice board with four new jobs each morning: a hunt, a den to break, a named elite with escorts, and a gathering order. You can carry three at a time, rewards pay out the moment a job is done, and targets are marked on the map.
- **Gathering:** 300 herb and ore nodes (Sunleaf, Frostcap, Bogroot, Emberbloom, Iron Ore) grow by biome and regrow after two in-game days.
- **Alchemy:** the market's Alchemy tab brews Healing Draughts, Treats and three 2-minute elixirs (Might, Frostward, Swiftness).
- **Reforging:** spend Iron Ore and gold to push an equipped item up to +5, about 12% stronger per level.
- **Weather:** rain, thunderstorms with lightning, snowfall, sandstorms and fog, picked from what fits the biome you're in.
- **Music:** a generated soundtrack per region, a calmer theme at night and in villages, and a drum-driven boss theme. Toggle it with B or from the menu.
- **Ground textures:** the sprite manifest now accepts `tile_*` keys for ground tiles, plus `node_*` and `bld_board`.
- **Balance:** Wardens have three times the health, hit 20% harder and attack more often. Sword swings are slower (0.36 s, finisher 0.6 s). A bot-driven test puts a level-7 party at about 55 s against Thornback.
- **Stability:** an error in one frame no longer freezes the game.

## Controls

| Action | Keyboard / mouse | Gamepad |
| --- | --- | --- |
| Move | WASD / arrows | Left stick |
| Aim | Mouse (otherwise auto-aims at the nearest foe) | Right stick |
| Slash (3-hit combo) | J / left click | A / RT |
| Firebolt (10 MP) | K / right click | X |
| Whirlwind (20 MP) | Q | LB |
| Roll / gallop when mounted | Space | B |
| Healing Draught | F | LT |
| Mount, dismount, whistle | R | RB |
| Interact, tame, revive | E | Y |
| Party: follow / engage / hold | 1 / 2 / 3 | D-pad |
| Skills · Party · Pack · Map · Menu | T · P · I · M · Esc | Start / Back |
| Zoom | Mouse wheel, + / − | |
| Sound on/off · music on/off | N · B | |

## Architecture

```mermaid
flowchart LR
  main[main.js<br/>boot + frame loop] --> input[input.js<br/>keys, mouse, touch, pad]
  main --> game[game.js<br/>rules, AI, party, loot, quests, save]
  main --> render[render.js<br/>2.5D row renderer, night lighting]
  main --> ui[ui.js<br/>HUD, minimap, panels, map]
  game --> world[world.js<br/>procedural generation + collision]
  game --> data[data.js<br/>enemies, allies, pets, mounts, items, quests]
  render --> art[art.js<br/>vector placeholders + sprite override]
  art -. reads .-> manifest[(assets/sprites/manifest.json)]
  game --> state[(state.js<br/>shared G object)]
  render --> state
  ui --> state
```

### How a frame runs

```mermaid
sequenceDiagram
  participant L as main loop
  participant G as game.update
  participant R as render
  participant U as HUD
  L->>L: poll gamepad, mouse to world coords
  L->>G: update(dt) (skipped while a panel is open)
  G->>G: tick timers, knockback, elevation
  G->>G: player input, then AI for foes, companions, mounts, beasts, dens
  G->>G: separation, projectiles, particles, loot
  G->>G: spawner, discovery, interaction prompt, autosave, camera
  L->>R: render(ctx)
  R->>R: for each row: ground tiles + cliff faces, then props/actors sorted by y
  R->>R: telegraphs, particles, damage text, night light mask
  L->>U: updateHUD (10×/s)
```

### Companion brain

```mermaid
stateDiagram-v2
  [*] --> Follow
  Follow --> Fight: foe attacking the party, or your last target
  Fight --> Follow: target gone
  Follow --> Fetch: pet sees loot
  Fetch --> Follow
  Follow --> Teleport: more than 640 units away
  Teleport --> Follow
  Fight --> Downed: HP 0
  Downed --> Follow: 20 s, or you press E
```

Companions use the same `fight()` routine as enemies, with shorter wind-ups. Clerics heal whoever drops below 68%, and knights taunt foes that are hitting someone else.

### Key files

| File | What lives there |
| --- | --- |
| `src/config.js` | Tile size, world size, the `YSQ` tilt that makes it 2.5D, cliff height, day length |
| `src/data.js` | Every tunable: biomes, enemy stats, den types, beasts, mounts, allies, items, quests |
| `src/world.js` | Generator: elevation by percentile, biomes, isles, villages, roads, dens, shrines, chests, props; plus `blockedAt()` collision |
| `src/game.js` | Actors, combat, AI, taming, mounts, party, spawning, quests, save/load; v0.2 block at the end: talents, ground markers, Warden AI, companion skills, bonds, story |
| `src/render.js` | Camera projection, row-ordered drawing, night lighting |
| `src/art.js` | All vector drawings and the sprite override layer |
| `assets/sprites/` | `manifest.json` plus the [sprite swap guide](assets/sprites/SPRITES.md) |

### Warden fight loop

```mermaid
stateDiagram-v2
  [*] --> Dormant
  Dormant --> Engaged: you come within range or hit it
  Engaged --> Choose: cooldown ready
  Choose --> Windup: next attack in the phase's pattern list
  Windup --> Strike: ground markers / projectiles / dash
  Strike --> Recover
  Recover --> Engaged
  Engaged --> Dormant: you leave the arena (it heals fully)
  Engaged --> Broken: HP 0, you get the sigil, a skill point and loot
  note right of Engaged: phase 2 at 66% HP, phase 3 at 33%
```

## Moving to sprite art

See [`assets/sprites/SPRITES.md`](assets/sprites/SPRITES.md). In short: drop a PNG in `assets/sprites/`, add an entry to `manifest.json` under the drawable's key (`hero`, `horse`, `wolf`, `prop_1`, `bld_inn`…), and reload. Unlisted keys keep their vector art.

## Roadmap ideas

- Tile atlas for ground and cliff faces
- Ally skill trees and gear for companions
- Pet abilities that unlock with bond level
- More story: side quests from villagers, a post-game threat
- Audio pass (music per biome, real SFX)
- PWA manifest and offline cache

## License

MIT, see [LICENSE](LICENSE).
