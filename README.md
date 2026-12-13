# Sigilward

[![CI](https://github.com/CptNope/Sigilward/actions/workflows/ci.yml/badge.svg)](https://github.com/CptNope/Sigilward/actions/workflows/ci.yml)

**Play it:** https://cptnope.github.io/Sigilward/

Sigilward is a 2.5D open-world action RPG that runs in the browser. You ride out across a procedurally generated land with a party you build yourself: companions you hire, beasts you tame and mounts that take you where your feet can't. Together you break five corrupted Wardens and claim their sigils.

All the art is placeholder vector graphics, drawn in code. Each piece can be swapped for a sprite sheet by adding one entry to a manifest, with no code changes.

There is no build step and there are no runtime dependencies: plain ES modules, one `<canvas>`, about 6,600 lines of JavaScript. Node is used only to run the checks.

| | |
| --- | --- |
| **Version** | 0.11.0 "Sigil Forge" ([changelog](CHANGELOG.md)) |
| **Status** | Playable prototype, vector placeholder art |
| **Platforms** | Desktop and mobile browsers; keyboard and mouse, gamepad, touch |
| **Engine** | Hand-written Canvas 2D renderer, no framework |
| **License** | [MIT](LICENSE) |

## Contents

- [Quick start](#quick-start)
- [What's in the game](#whats-in-the-game)
- [Controls](#controls)
- [How the game fits together](#how-the-game-fits-together)
- [Project layout](#project-layout)
- [Moving to sprite art](#moving-to-sprite-art)
- [Documentation](#documentation)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Quick start

```bash
git clone https://github.com/CptNope/Sigilward.git
cd Sigilward
python3 -m http.server 8000        # or: npx serve, php -S localhost:8000, any static server
# open http://localhost:8000
```

Serve the folder over HTTP. Opening `index.html` straight from disk (`file://`) won't work, because browsers block ES modules and `fetch` there.

**GitHub Pages:** the repo is ready as-is. In *Settings → Pages*, set the source to *Deploy from a branch*, choose `main` and `/ (root)`. The `.nojekyll` file makes Pages serve every file untouched.

**Offline:** after one visit to the Pages build, the game installs as an app and plays with no connection (a service worker on `*.github.io` and localhost; add `?nosw` to skip it while developing).

**Checks:** `npm install`, then `npm test` runs the fast checks and a headless smoke test (the same ones CI runs on every pull request). Locally, `CHROME_PATH=/path/to/chrome npm run smoke` uses an installed Chrome.

**World seeds:** type any text or number into the seed box on the title screen to get the same world every time. Seed `42` is the one used in the docs and tests.

## What's in the game

```mermaid
mindmap
  root((Sigilward))
    World
      320×320 tiles
      10 biomes
      5 elevation levels
      Day and night
      Weather
    Play
      Switch characters
      2-player local co-op
    Party
      4 hireable allies
      Loyalty, gear, stances
      7 tameable pets
      4 mounts with upgrades
      Party orders and banter
    Combat
      Sword combo
      Firebolt
      Whirlwind
      Dodge roll
      Telegraphed attacks
    Progress
      Levels and gear
      12 talents
      Reforging
      Pet bonds
    Things to do
      Main story and a post-game
      12 named villagers
      11 side quests with choices
      5 Warden bosses
      Hollowmaw
      34 dungeons
      7 Den Lords
      Bounty boards
      Monster dens
      Gathering and alchemy
      Chests and shrines
```

### Systems at a glance

| System | What you get | Since |
| --- | --- | --- |
| **Open world** | A seeded 320×320-tile map: sea, coast, meadow, forest, fen, desert, snow, highlands and impassable peaks. Five height levels with cliffs, sea isles, roads with bridges, and fog of war | 0.1 |
| **2.5D renderer** | A tilted 3/4 ground plane with raised terrain, drawn row by row so cliffs, roofs, trees and characters overlap correctly. Trees and roofs fade when you walk behind them | 0.1 |
| **Combat** | A three-hit sword combo, Firebolt (area damage), Whirlwind, and a roll that briefly makes you invulnerable. Every enemy attack is telegraphed. Hit-stop, knockback, crits, stuns, burns and bleeds | 0.1–0.2 |
| **Mounts** | Horse (fast, gallop-trample), Craghorn Goat (climbs anything), Shellback (swims) and Gryphon (flies, earned from the last Warden). Whistle with R and your mount runs to you. Stables sell saddles and barding in three tiers | 0.1–0.6 |
| **Allies** | Bran the Knight, Isla the Ranger, Mira the Cleric and Thorne the Rogue, each with their own AI and a signature skill. Two travel with you, and they ride matching mounts whenever you do. Since 0.6 they grow **loyal** (a second skill at loyalty 3), carry a **weapon and armour** you give them, take a **stance** (Balanced, Focus, Guard), have a **personal quest**, and talk among themselves on the road | 0.1–0.6 |
| **Pets** | Beat a wild Wolf, Boar, Owl, Sand Lynx, Mire Toad, Crag Ram or Tidecrab until it gives up, then use a Treat. Pets fetch loot, grow through five bond levels, and learn a skill at bond 3 | 0.1–0.6 |
| **Main story** | Elder Maren in Hearthmoor sends you after the five Wardens. Each is a three-phase boss fight in its own biome, and each speaks as it falls | 0.2 / 0.5 |
| **Villagers and side quests** | Twelve named villagers, two in every village, with eleven side quests: hunts for named beasts, hand-ins, chains across villages and three choices that stick (a blade or cheaper reforging, paying a stranger's debt or taking her heirloom). Rewards include permanent perks and skill points. Track it all in the **Journal** (O) | 0.5 |
| **Post-game** | After the ending, Elder Maren sends you to Gideon Hart, and Gideon to the lair of **Hollowmaw, the Hunger Beneath** | 0.5 |
| **Talents** | Twelve talents in three trees (Blade, Flame, Kin), each tree ending in a capstone. Points come from levels and Wardens. Reset for gold | 0.2 |
| **Bounties** | Every village posts four new jobs each morning: hunt, den, wanted elite, gather. Carry up to three | 0.3 |
| **Crafting** | 300 herb and ore nodes, alchemy (potions, Treats, three elixirs) and reforging gear up to +5 | 0.3 |
| **Dungeons** | Every den you break opens a generated dungeon: themed rooms, brood packs, spike traps and a Den Lord sealed behind a rune ward until its brood is dead. Its hoard is rare or better | 0.4 |
| **Under Stone** | Vaults behind iron bars, opened by a lever or a pressure plate your companions can Hold; a secret room behind a cracked wall (roll into it, or let your pet find it); poison pools, ice and crumbling floors; two floors under tombs, slime pits and golem cairns, with a Deep Shrine between; companions route round walls with A* | 0.9 |
| **Save backup** | Copy a save code from the menu and load it in another browser or device | 0.4 |
| **Switching and co-op** | Press C to take control of an ally or your pet; whoever you leave runs on AI, the hero included. A second controller joins as Player 2 and plays an ally or the pet, with a shared camera, a P2 ring and their own HUD panel | 0.7 |
| **Art styles** | Press V to switch between Classic vector, Polished vector (outlines, cel shading, painted ground, detailed buildings) and Sprites (your own sheets, Polished for anything without one). Saved per browser | 0.8 |
| **Settings** | Text size, screen shake, flashes, colour-blind danger markers, captions, hold to attack; rebind every key and controller button for both players; Player 2 on the keyboard. Saved per browser | 0.10 |
| **Wardrobe** | Pick your hero's tunic, cape, hair, skin, trim and trouser colours and paint a 16 × 16 sigil (mirror drawing, five starting designs). It shows on your cape and your level badge, in every art style, and travels with your save | 0.11 |
| **Sprite Workshop** | For artists (F9): preview any sheet in the live world, tune anchors and timing, touch up pixels, repaint a frame with your local ComfyUI, save into the repo | 0.11 |
| **Atmosphere** | Weather by biome (rain, storms with lightning, snow, sandstorms, fog) and a generated soundtrack per region, plus night and boss themes | 0.3 |

Every stat, price and drop rate is listed in [docs/DATA-TABLES.md](docs/DATA-TABLES.md), which is generated from the game data.

### A typical first hour

```mermaid
journey
  title First hour in Sigilward
  section Hearthmoor
    Talk to Elder Maren: 5: Player
    Buy a horse: 5: Player
    Hire Bran or Isla: 4: Player
    Take three bounties: 4: Player
  section The wilds
    Tame a wolf with a Treat: 5: Player
    Break a monster den: 4: Player, Party
    Gather herbs, brew an elixir: 3: Player
  section The Depths
    Descend below a broken den: 4: Player, Party
    Dodge spike traps: 3: Player
    Break the rune ward, fell the Den Lord: 5: Player, Party
  section Kinship
    Give Bran a better sword: 4: Player
    Hear Isla and Thorne bicker on the road: 4: Party
    Bran asks for help with his oath: 5: Player, Party
  section Voices
    Help Tamsin, the Hearthmoor smith: 4: Player
    Hunt Old Notch for Wren: 4: Player, Party
    Choose: pay Edda's debt or take the brooch: 5: Player
  section First Warden
    Find Thornback on the map: 4: Player
    Three-phase boss fight: 5: Player, Party
    Hear the Warden's echo: 5: Player
```

## Controls

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | WASD or arrows | Left stick | Left half of screen |
| Aim | Mouse (otherwise auto-aims at the nearest foe) | Right stick | Auto-aim |
| Slash (three-hit combo) | J or left click | A or RT | Slash |
| Firebolt (10 mana) | K or right click | X | Bolt |
| Whirlwind (20 mana) | Q | LB | Whirl |
| Roll / gallop when mounted | Space | B | Roll |
| Healing Draught | F | LT | Draught |
| Mount, dismount, whistle | R | RB | Mount |
| Interact, tame, revive, gather, pull a lever, take the stairs | E | Y | Use |
| Party: follow / engage / hold | 1 / 2 / 3 | D-pad up / right / down (left cycles) | Orders (cycles) |
| Skills · Party · Pack · Journal · Map | T · P · I · O · M | Back opens Map; the menu has the rest | Top bar |
| Menu / pause | Esc | Start | Menu |
| **In any menu** | Mouse, Tab and Enter | D-pad or left stick moves the highlight, A selects, B goes back, LB / RB change tabs, LT / RT switch between Pack, Party, Skills, Journal and Map, right stick scrolls | Tap |
| Zoom | Mouse wheel, + / − | | |
| All sound · music | N · B | | |
| **Switch who you control** (hero → allies → pet) | C | R3 (right stick click) | Swap |
| Art style (Classic → Polished → Sprites) | V | | Menu → Art style |
| Wardrobe (colours, sigil) | Pack (I) → Wardrobe | | Inn, Menu |
| Sprite Workshop (for artists) | F9 | | Menu → Sprite Workshop |

These are the defaults. **Menu → Settings → Controls** rebinds any of them, on the keyboard and the controller, and the HUD shows your keys.

Every screen works on a controller: the title, every panel and shop, Settings (including rebinding), dialogue choices, the death screen, the Wardrobe (A on the sigil starts painting: the D-pad moves a cursor, A paints, X erases, B is done) and the Sprite Workshop's buttons. The map lists travel buttons under it.

### Local co-op (two players)

Plug in a second controller and press **Start** on it. Player 1 on the keyboard with one controller for Player 2? Choose **Settings → Co-op → Player 1 on keyboard, Player 2 on the controller**, then press Start on it (with a single controller, Start otherwise opens the menu). Player 2 plays one of your allies or your pet while you keep the hero (or switch to someone else). The camera frames you both and player 2 stays within reach of player 1.

No second controller? Turn on **Settings → Co-op → Player 2 on the keyboard**, then Player 2 presses **Enter** to join: arrows move; `/` attack, `;` skill, `'` second skill, `.` roll, `,` draught, Enter revive, `]` switch, Backspace leave (or the numpad: 0 attack, 1 roll, 2 skill, 3 second skill, 5 switch, 6 draught). Player 2 picks up loot for the shared pack either way.

| Player 2 action | Controller |
| --- | --- |
| Move · aim | Left stick · right stick |
| Attack (hold to keep going) | A or RT |
| Signature skill · second skill (loyalty 3) | X · Y |
| Roll | B |
| Revive a downed companion | LB |
| Healing Draught (shared) | LT |
| Switch to another ally or the pet | RB |
| Menu · leave | Start · Back |

## How the game fits together

```mermaid
flowchart LR
  subgraph Browser
    HTML[index.html] --> Main[main.js<br/>boot and frame loop]
  end
  Main --> Input[input.js<br/>keys, mouse, touch, pad]
  Main --> Game[game.js<br/>rules, AI, party, quests, saves]
  Main --> Render[render.js<br/>2.5D renderer, night, weather]
  Main --> UI[ui.js<br/>HUD, panels, map, dialogue]
  Game --> World[world.js<br/>generation and collision]
  Game --> Data[(data.js<br/>all tunables)]
  Game --> Audio[audio.js<br/>SFX and music]
  Render --> Art[art.js<br/>art styles, caches, sprite override]
  Art -. reads .-> Manifest[(assets/sprites/manifest.json)]
  Game & Render & UI --> State[(state.js<br/>shared G object)]
  Game -. saves .-> LS[(localStorage)]
```

Every frame runs the same pipeline:

```mermaid
sequenceDiagram
  autonumber
  participant L as Frame loop
  participant I as Input
  participant G as game.update
  participant R as render
  participant U as HUD
  L->>I: poll gamepad, map mouse to world
  L->>U: handle menu keys (map, pack, skills, dialogue)
  alt no panel open
    L->>G: update(dt), slowed during hit-stop
    G->>G: timers, knockback, elevation, animation state
    G->>G: player, then AI for foes, Wardens, companions, mounts, beasts, dens
    G->>G: separation, projectiles, ground markers, particles, loot
    G->>G: spawner, discovery, weather, music mood, autosave, camera
  end
  L->>R: render(ctx)
  R->>R: per row: ground tiles and cliff faces, then objects sorted by y
  R->>R: markers, telegraphs, particles, damage text, night, weather
  L->>U: updateHUD (about 12 times a second)
```

The deep dives are [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/AI.md](docs/AI.md) and [docs/WORLD-GENERATION.md](docs/WORLD-GENERATION.md). The reasoning behind the big choices is in the [architecture decision records](docs/adr/README.md).

## Project layout

```
Sigilward/
├── index.html              page shell, HUD, title and touch markup
├── css/style.css           all UI styling · css/fonts.css: self-hosted fonts
├── src/
│   ├── main.js             boot, resize, frame loop, title-screen drift
│   ├── config.js           tile size, world size, 2.5D tilt, day length, save key
│   ├── state.js            the shared G object
│   ├── data.js             every tunable: biomes, foes, Wardens, allies, pets, mounts, items, talents, recipes
│   ├── story.js            all story text: the Elder, villagers, side quests, echoes, rumours
│   ├── world.js            seeded overworld and dungeon generation, collision (blockedAt), A* (findPath)
│   ├── game.js             actors, combat, AI, party, bosses, quests, bounties, crafting, weather, saves
│   ├── render.js           camera, row renderer, markers, night lighting, weather overlay
│   ├── art.js              vector drawings, art styles (classic, polished, sprites), render caches, sprite override, hero look
│   ├── guides.js           pose guides: the vector art frame by frame, for ComfyUI and vector-baked sheets
│   ├── wardrobe.js         the Wardrobe panel: hero colours and the sigil painter
│   ├── workshop.js         the Sprite Workshop (loaded only when opened)
│   ├── ui.js               HUD, minimap, panels, world map, Journal, dialogue with choices
│   ├── input.js            keyboard, mouse, touch stick, gamepads (player 1 and player 2), bindings
│   ├── settings.js         player settings (sigilward.settings.v1)
│   ├── pilot.js            who drives which party member: switching, local co-op, hero AI, shared camera
│   ├── audio.js            synth SFX, rain and wind beds, generated music
│   └── util.js             RNG, noise, maths, colour helpers
├── assets/sprites/         manifest.json + SPRITES.md (sprite swap guide)
├── art/                    the ComfyUI sprite pass: art bible, palette, pose guides, workflows (art/README.md)
├── assets/fonts/ · icons/  Alegreya SC and Sans (OFL) · app icons
├── sw.js · manifest.webmanifest   offline play and install
├── docs/                   architecture, AI, world gen, gameplay, saves, testing, ADRs, data tables, art/SLICE.md
├── tools/                  check.mjs, smoke.mjs (CI), pose-guides.mjs, sprite-studio.html, lint-sprites.mjs, gen-data-tables.mjs, world-fingerprint.mjs
├── .github/workflows/      ci.yml: checks and smoke test on every PR
├── CHANGELOG.md · ROADMAP.md · CONTRIBUTING.md · LICENSE
```

| File | Lines | Owns |
| --- | ---: | --- |
| `src/game.js` | 2,272 | Rules, AI, party and loyalty, bosses, dungeons and their floors, puzzles and hazards, quests, bounties, crafting, weather, saves |
| `src/art.js` | 1,181 | Every vector drawing, the three art styles and their caches, sprite overrides |
| `src/ui.js` | 679 | HUD, panels, map, Journal, dialogue choices, save backup |
| `src/render.js` | 367 | 2.5D drawing, night, weather |
| `src/world.js` | 623 | Overworld and dungeon generation (floors, vaults, secrets, hazards), collision, A* |
| `src/data.js` | 313 | All tunables |
| `src/pilot.js` | 213 | Switching, local co-op, hero AI, shared camera |
| `src/story.js` | 356 | All story text: villagers, side and ally quests, banter |
| `src/audio.js` | 145 | Sound, music, caption hook |
| `src/input.js` | 238 | All input devices, bindings, Player 2 on the keyboard |
| `src/settings.js` | 43 | Player settings |
| `src/main.js` | 88 | Boot and frame loop |
| `src/util.js` · `state.js` · `config.js` | 101 | Helpers and shared state |

## Moving to sprite art

Every drawable has a key (`hero`, `horse`, `wolf`, `treant`, `prop_1`, `bld_inn`, `tile_grass`…). Drop a PNG into `assets/sprites/`, list it in `manifest.json`, and reload. Anything not listed keeps its vector art, so you can switch over one sprite at a time. Sheets show in the **Sprites** art style (V), which the game picks by itself when the manifest lists any.

The art is made with a local ComfyUI by **repainting pose guides** that the game draws from its own vector art, so every direction matches and every animation really moves: [art/README.md](art/README.md) walks through it ([ADR-0024](docs/adr/0024-pose-guides-and-sprite-forge.md)).

| Tool | Use |
| --- | --- |
| `node tools/pose-guides.mjs hero` (or `--all`) | Writes `art/guides/<key>/`: a guide per frame, a turnaround, and a vector-baked sheet that already works in the game |
| The comfyui-sprites skill's `guide_sheets.py` | On the ComfyUI computer: hero-image candidates, then paints every frame from its guide and builds the sheet and manifest entry |
| **Sprite Workshop** (F9 in the game) | Live preview in the world, anchor and fps tuning, pixel touch-up, repaint one frame with ComfyUI, save to the repo |
| [`tools/sprite-studio.html`](tools/sprite-studio.html) | For images made elsewhere. Turns AI-generated frames into a clean sheet: removes the background, aligns frames on one baseline, scales evenly, reduces the palette, outlines, previews in 4 directions, exports PNG plus manifest entry |
| `node tools/lint-sprites.mjs` | Checks the manifest against the PNGs; exits 1 on any error |

The art slice (AI-assisted sprites against polished vector) has its own kit with prompts and a scorecard: [docs/art/SLICE.md](docs/art/SLICE.md).

```mermaid
flowchart LR
  A[Draw call for key] --> B{Sprite in manifest?}
  B -- yes --> C[Pick animation by state:<br/>idle, walk, attack, hurt, roll, ride, down]
  C --> D[Pick row by facing:<br/>down, left, right, up]
  D --> E[Frame from animClock × fps]
  E --> F[drawImage at anchor]
  B -- no --> G[Vector art<br/>Polished or Classic]
```

The full spec, the key list and tips for AI-generated sheets are in [assets/sprites/SPRITES.md](assets/sprites/SPRITES.md).

## Documentation

| Doc | What it covers |
| --- | --- |
| [CHANGELOG.md](CHANGELOG.md) | Every release, what changed and why |
| [ROADMAP.md](ROADMAP.md) | Planned milestones, backlog, known issues |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Conventions, recipes for adding content, PR checklist |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modules, entity model, render pipeline, state |
| [docs/WORLD-GENERATION.md](docs/WORLD-GENERATION.md) | The generator step by step, with measured biome mix |
| [docs/AI.md](docs/AI.md) | State machines for foes, Wardens, companions, beasts, mounts |
| [docs/STORY.md](docs/STORY.md) | The cast, every quest and choice, and how to write a new one |
| [docs/GAMEPLAY.md](docs/GAMEPLAY.md) | Combat maths, progression, economy, balance notes |
| [docs/SAVE-FORMAT.md](docs/SAVE-FORMAT.md) | Save schema, compatibility rules, migration |
| [docs/TESTING.md](docs/TESTING.md) | How the game is tested and the playtest checklist |
| [docs/DATA-TABLES.md](docs/DATA-TABLES.md) | Generated stat tables for everything in `data.js` |
| [docs/art/SLICE.md](docs/art/SLICE.md) | The art slice: what to make, prompts, Studio settings, scorecard |
| [docs/adr/](docs/adr/README.md) | Architecture decision records |
| [assets/sprites/SPRITES.md](assets/sprites/SPRITES.md) | Sprite manifest spec and key list |

## Roadmap

0.11 "Sigil Forge" has shipped: pose guides from the vector art, a ComfyUI pipeline that repaints them (in the comfyui-sprites skill), the Sprite Workshop, and the Wardrobe. 0.10 "Steady Hands" and 0.9 "Under Stone" came before it, pulled ahead of the art pass. Next, the slice's AI-assisted half is made with that pipeline and judged against polished vector; **0.12 "First Light II"** is the full art pass in the winning style. Then 0.13 Last Mile (save slots, phone performance), a human playtest, and 1.0. Online co-op is on the horizon after 1.0. [ROADMAP.md](ROADMAP.md) has the plan, the 1.0 release criteria, ideas past 1.0, budgets and risks.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers the code conventions, how to add a foe, biome, ally or Warden, and the playtest checklist every change should pass.

## License

[MIT](LICENSE) © 2026 Jeremy Anderson
