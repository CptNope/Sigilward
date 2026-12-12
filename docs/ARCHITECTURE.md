# Architecture

How Sigilward's code is put together: the modules, the shared state, the entity model, the frame loop, the renderer, and the conventions that hold it together. For the *why* behind each choice, follow the ADR links.

## Modules

```mermaid
flowchart TB
  main[main.js<br/>boot · resize · loop]
  subgraph Core
    state[(state.js · G)]
    config[config.js]
    util[util.js]
    data[data.js]
    story[story.js]
  end
  subgraph Simulation
    world[world.js]
    game[game.js]
  end
  subgraph Presentation
    render[render.js]
    art[art.js]
    ui[ui.js]
    audio[audio.js]
  end
  input[input.js]
  pilot[pilot.js]

  main --> input & game & render & ui & audio & art
  game --> world & data & story & util & audio & ui & render & pilot
  pilot --> game & input & ui & data
  ui --> pilot
  ui --> story
  game --> art
  render --> art & data & game
  ui --> game & data & art & audio
  world --> data & util
  art --> util
  game & render & ui & input --> state
  game & world & render --> config
```

| Module | Responsibility | Depends on | Exports used elsewhere |
| --- | --- | --- | --- |
| `main.js` | Canvas sizing, boot, title drift, frame loop with error guards | everything | — |
| `state.js` | The shared `G` object ([ADR-0003](adr/0003-shared-state-object.md)) | — | `G` |
| `config.js` | Tile size, world size, `YSQ`, `LVL`, day length, save keys | — | constants |
| `util.js` | Seeded RNG, value-noise fBm, hashing, colour shading, escaping | — | `rng`, `makeNoise`, `hash2`, `shade`, `esc`… |
| `data.js` | Every tunable and content table | `util` | all content tables |
| `story.js` | Story text, named villagers, side quests, echoes ([STORY](STORY.md)) | — | `ELDER`, `STORY`, `NPCS`, `SIDE`, `ECHOES`, `RUMOURS` |
| `world.js` | Generation and collision | `data`, `util`, `config` | `genWorld`, `blockedAt`, `tileIndex`, `levelAt` |
| `game.js` | Rules, AI, party, bosses, economy, weather, saves, the quest engine | most modules | `update`, `newGame`, `loadGame`, `saveGame`, panel actions |
| `render.js` | Projection, row renderer, markers, night, weather | `art`, `data`, `game` | `render`, `screenToWorld`, `isNight` |
| `art.js` | Vector drawings, the sprite layer, the hero's look (recolour, sigil) | `util`, `config` | `drawEntity`, `drawProp`, `loadSprites`, `setSprite`, `setHeroLook`, `withVector`… |
| `ui.js` | HUD, panels, map, Journal, dialogue with choices, title | `game`, `data`, `art`, `audio` | `toast`, `openPanel`, `openDialog`, `banner`… |
| `input.js` | Merges keyboard, mouse, touch and player 1's gamepad into actions; reads player 2's controller separately | `state` | `Input`, `P2Input`, `initInput`, `initTouch`, `pollPad` |
| `pilot.js` | Who drives which body: switching, local co-op, hero AI, shared camera ([ADR-0019](adr/0019-any-player-drives-any-body.md)) | `game`, `input`, `ui`, `data` | `tick`, `drive`, `heroAI`, `cycleP1`, `camFocus`, `camZoom`, `skillInfo`… |
| `audio.js` | SFX, weather beds, generated music | — | `sfx`, `setMood`, `setRain`, `thunder`… |
| `guides.js` | Pose guides: every frame of an actor's vector art, measured and laid out like its sprite sheet ([ADR-0024](adr/0024-pose-guides-and-sprite-forge.md)) | `art`, `data` | `guideSpec`, `buildGuides`, `frameGuide`, `guideJSON` |
| `wardrobe.js` | The Wardrobe panel: hero colours and the sigil painter | `art`, `game` | `body`, `init` |
| `workshop.js` | The Sprite Workshop, imported only when opened (F9) | `art`, `guides` | `openWorkshop`, `closeWorkshop` |

Cross-module cycles (`game` ↔ `ui`, `game` ↔ `render`, `game` ↔ `pilot`) are safe because nothing calls across them while modules are loading.

## Game modes and panels

```mermaid
stateDiagram-v2
  [*] --> Title
  Title --> Play: New journey / Continue
  state Play {
    [*] --> Running
    Running --> Paused: open panel (bag, party, skills, map, help, inn, stable, shop, board)
    Paused --> Running: close panel (Esc or same key)
    Running --> Dialogue: talk to the Elder
    Dialogue --> Running: last line / Esc
    Running --> Underground: E at a broken den (G.scene = dungeon)
    Underground --> Running: E at a way up, or death
  }
  Play --> Dead: player HP 0
  Dead --> Play: Wake up (respawn at last shrine or inn)
```

| `G.mode` | `G.panel` | Simulation | Rendering |
| --- | --- | --- | --- |
| `title` | `null` | camera drifts, no update | yes |
| `play` | `null` | runs | yes |
| `play` | any panel or `dialog` | paused | yes |
| `dead` | `dead` | paused | yes |

## Entity model

Everything that moves or can be hit is an **actor**: a plain object made by `actor()` in `game.js` and stored in `G.ents`. `kind` selects the update function, and `team` decides hostility.

```mermaid
classDiagram
  class Actor {
    id
    kind
    team
    x, y, z
    lvv : visual elevation
    r : radius
    face : angle
    hp, maxHp, atk, def, spd
    anim, animT, animClock
    hitT, atkT, wind, windKind
    kbx, kby
    stunT, slowT, poisonT
    removed, dead, downed, hidden
  }
  class Player {
    lv, xp, tp
    gold, potions, treats
    st, mp
    gear, bag, mats, elix
    riding
  }
  class Companion {
    key, slot, skillCd
    healer, taunt, flank
    bond : pets only
  }
  class Enemy {
    key, lvl, elite
    ai, proj, range
    hx, hy : home
    den, markId, bossAdd
  }
  class Boss {
    wid, wd : Warden data
    phase, qi, busy
    engaged, burrowT
  }
  class Beast {
    provoked, subdued, subT
  }
  class Den {
    denId, denType, spawnT
  }
  class Mount {
    mountKey, called
  }
  Actor <|-- Player
  Actor <|-- Companion
  Actor <|-- Enemy
  Actor <|-- Boss
  Actor <|-- Beast
  Actor <|-- Den
  Actor <|-- Mount
```

| `kind` | `team` | Created by | Removed when |
| --- | --- | --- | --- |
| `player` | hero | `newGame` | never |
| `ally` / `pet` | hero | `syncParty` | sent home in the Party panel |
| `mount` | hero | dismount or whistle | ridden, or killed (45 s cooldown before it can be called again) |
| `enemy` | foe | spawner, dens, bounties, Warden summons | dead, or more than 1,500 units away |
| `boss` | foe | spawner within 1,300 of an arena | dead, or more than 1,900 away (resets) |
| `beast` | wild | spawner (max 3 near you) | tamed, fled, dead, or far away |
| `den` | foe | spawner within 1,200 | destroyed, or more than 1,700 away (health kept) |
| `villager` | npc | spawner near villages; the Elder at Hearthmoor | more than 1,300 away |
| `enemy` with `dng` | foe | `enterDungeon` (brood) | dead, or leaving the dungeon |
| `boss` with `mini` | foe | `enterDungeon` (Den Lord, warded) | dead, or leaving the dungeon |

Hostility lives in one function, `hostileTo(src, target)`:

| Source team | Hits `foe` | Hits `wild` | Hits `hero` |
| --- | --- | --- | --- |
| `hero` (player) | ✓ | ✓ always | — |
| `hero` (companion) | ✓ | only if provoked and not subdued | — |
| `foe` | — | — | ✓ |
| `wild` | — | — | ✓ (only its attacker) |

## The frame

`main.js` runs one `requestAnimationFrame` loop. `dt` is capped at 50 ms and multiplied by 0.15 during hit-stop. Update and render each sit in a `try/catch` that logs the first error once and keeps the loop alive.

```mermaid
flowchart TD
  F[frame] --> P[pollPad, mouse → world]
  P --> K[UI.handleMenuKeys]
  K --> M{mode}
  M -- title --> D[camera drift]
  M -- play, no panel --> U[Game.update]
  U --> U1[tickCommon for every actor:<br/>timers, poison, knockback, elevation, swim, anim]
  U1 --> U2[updatePlayer]
  U2 --> U3[per kind: enemy · den · ally/pet · mount · beast · villager · boss]
  U3 --> U4[separate → projectiles → particles → loot → drop removed]
  U4 --> U5[markers → buffs → weather and music mood]
  U5 --> U6[spawner → discovery → interaction prompt → autosave → camera]
  D & U6 --> R[render]
  R --> H[updateHUD, about 12/s]
  H --> E[Input.endFrame]
```

## Coordinates and the camera

| Space | Unit | Notes |
| --- | --- | --- |
| Tile | 1 tile | `WW × WH = 320 × 320`; index `ty * WW + tx` |
| World | 32 units = 1 tile | All simulation; `y` grows southward |
| Height | units | `level × LVL (16)` plus `z` (flying, jumping) |
| Screen | device pixels | `x' = (x−cx)·z + W/2`, `y' = (y−cy)·z·YSQ + H/2 − h·z` ([ADR-0002](adr/0002-canvas-oblique-row-renderer.md)) |

The camera eases toward the player plus a small lead in the movement direction, offset upward by the player's elevation so high ground stays centred. The base zoom comes from the viewport (`min(W, 1.5H) / 760`), times a user multiplier (0.55–1.9 via wheel or +/−), times 0.9 when mounted.

## Rendering pipeline

```mermaid
flowchart LR
  subgraph Prepare
    B[Bucket actors, projectiles, loot,<br/>buildings, chests, shrines, nodes<br/>by tile row]
  end
  subgraph Per row
    G[Ground tiles<br/>colour or tile_* sprite] --> W[Water shimmer, foam,<br/>roads, bridges, plaza]
    W --> E[Plateau edges and<br/>south cliff faces]
    E --> O[Props + bucketed items<br/>sorted by y]
  end
  subgraph Overlays
    MK[Ground markers] --> TG[Telegraphs] --> PT[Particles] --> FT[Damage text]
    FT --> NT[Night mask with<br/>radial lights] --> WX[Weather] --> FL[Lightning flash] --> VG[Vignette]
  end
  Prepare --> G
  O --> MK
```

Details that matter:

- Only visible rows and columns are walked, plus a margin below for tall terrain.
- Trees, rocks and buildings that would hide the player draw at 42–50% opacity.
- Actors in water are clipped at the waterline with a ripple line; flying actors draw at `z` above a ground shadow.
- Night is an offscreen canvas filled with blue-black, with `destination-out` radial gradients for the player, doors, shrines, camps, bolts and glowing particles.
- HUD and panels are DOM, not canvas, so text stays crisp and accessible.

### Art styles and render caches (0.8)

`ART.mode` in `art.js` picks how everything is drawn ([ADR-0021](adr/0021-art-styles-as-a-setting.md)). Draw calls stay the same; the art layer decides what each one draws.

```mermaid
flowchart TD
  K[Draw call for key] --> M{ART.mode}
  M -- sprites --> S{Sheet in manifest?}
  S -- yes --> SH[Sprite frame]
  S -- no --> P
  M -- polished --> P[Polished vector]
  M -- classic --> C[Classic vector]
  P --> PA[Actor: cached outlined canvas e._oc<br/>≤ 4 refreshes a frame, each ≤ every 66 ms]
  P --> PP[Prop: PROPC cache<br/>variant × sway pose × day/night, per zoom]
  P --> PT[Tile: painted atlas, pre-scaled by scaledTile]
  P --> PB[Building: polishWall + polishRoof drawn live]
```

| Function | Does |
| --- | --- |
| `SP(key)` | The sprite sheet for a key, only in `sprites` mode |
| `tileSprite(key)` | Sheet (sprites mode), else a painted atlas (not classic), else `null` (flat colour) |
| `drawEntity` / `drawEntityRaw` | Cached outline wrapper / the original vector body |
| `drawProp` / `drawPropRaw` | Cached prop / the original vector prop |
| `artFrame()` | Called once per frame by `render()`; resets the outline refresh budget |
| `setArtMode(m)` | Changes the style and writes it to `sigilward.settings.v1` |

Shadows are always drawn live (`NOSHADOW` keeps them out of caches), so caching never outlines a shadow. Caches key on zoom with a 2% tolerance, because the camera eases continuously and an exact match would never hit.

## Input

```mermaid
flowchart LR
  KB[Keyboard codes] --> H[held / edge sets]
  MS[Mouse buttons] --> H
  TC[Touch buttons<br/>T_* codes] --> H
  GP[Gamepad buttons<br/>Pad* codes] --> H
  H --> A[KEYMAP: action → codes]
  A --> Q[Input.down / Input.pressed]
  ST[Touch stick + pad stick + WASD] --> MV[Input.move → normalised vector]
  RS[Right stick] --> AIM[Input.aimStick]
```

Every action maps to a list of codes, so supporting a new device means adding codes to `DEFAULT_MAP`. Edge presses are cleared at the end of each frame.

### Bindings and Player 2 on the keyboard (0.10)

`KEYMAP` is rebuilt by `rebuildKeymap()` from `DEFAULT_MAP` plus the player's overrides in settings (`keys`, `pad`), whenever one changes ([ADR-0023](adr/0023-settings-offline-and-ci.md)). Player 2's controller buttons (`P2MAP`) and keyboard keys (`P2KB`) are rebuilt the same way from `pad2` and `p2kb`.

| Piece | Does |
| --- | --- |
| `bindKey`, `bindPad`, `bindP2Key` | Set one action's binding and take it away from any other action |
| `Input.capture` | `{ kind, fn }`: the next key or controller button goes to `fn` instead of the game (the Settings panel uses it) |
| `S.p2keys` | Player 2's keys are routed to `P2Input` (as button numbers and a move vector) and removed from player 1's map; Enter joins as `p2pad = 'kb'` |
| `Input.labelFor(action)` | The first keyboard key, for HUD key caps |

## Settings (0.10)

`src/settings.js` is the only reader and writer of `sigilward.settings.v1`. Modules read the live object `S`; the UI calls `setSetting(k, v)`, which saves and notifies `onSetting` listeners (input rebuilds its map; the UI refreshes key caps and the title hint).

| Setting | Used by |
| --- | --- |
| `art` | `art.js` |
| `textScale` | `ui.js`: CSS `zoom` on HUD pieces, panels and dialogue through `--uiscale` (HUD unscaled under 600 px wide) |
| `shake`, `flash`, `cbTelegraph` | `render.js` and `art.js`: shake multiplier, lightning and hit flicker, `danger()` colour plus dashed edges |
| `holdAttack` | `game.js`: the hero's attack repeats while held |
| `captions` | `ui.js` via `audio.js`'s caption hook |
| `p2keys`, `keys`, `pad`, `pad2`, `p2kb` | `input.js` |

## Offline (0.10)

`sw.js` precaches the app shell and serves same-origin requests network-first, falling back to the cache. `main.js` registers it only on `*.github.io` and localhost (not with `?nosw`). Adding a module means adding it to `SHELL`; `tools/check.mjs` fails CI otherwise.

## Scenes

`G.scene` is `world` or `dungeon`. A dungeon is a world-shaped object swapped into `G.world`, with its own fog, while the surface world, fog and loot are stashed in `G.dungeon.surface` ([ADR-0015](adr/0015-dungeon-scene-swap.md)).

From 0.9 a dungeon can have two floors. Each floor is another dungeon world; `goFloor(n, arrive)` stores the current floor (world, fog, remaining foes, loot) in `G.dungeon.cache` and swaps in the next, generating it the first time ([ADR-0022](adr/0022-floors-puzzles-and-fallback-pathing.md)). `G.dungeon.D` and `G.dungeon.floor` point at the floor you're on.

| Dungeon world field (0.9) | Holds |
| --- | --- |
| `floor`, `floors`, `downAt` | Depth, total floors, where you arrive when you climb back up |
| `door`, `doorShut`, `doors`, `vault` | Bar tiles, whether they block, their positions, and the vault (`kind`, `open`, `t`, `hold`, `anim`) |
| `levers`, `plates` | `{ x, y, pulled }`, `{ x, y, down }` |
| `cracks`, `rests` | Cracked walls (`broken`, `sensed`), Deep Shrines |
| `haz`, `crumble`, `tint` | Hazard per tile (1 poison, 2 ice, 3 crumbling, 4 hole), tiles about to fall (index → time), the floor tint |

`underStoneTick()` runs inside `dungeonTick()`: plates and bars, cracks and pet sense, hazards.

| System | Overworld | Dungeon |
| --- | --- | --- |
| Spawner, weather, travel, mounts | on | off |
| Darkness | day/night clock | constant 60%, with braziers and the way-up glow as lights |
| Music mood | biome / village / night / boss | `dungeon` / boss |
| Minimap and map | 320×320 view | zoomed to the 56×56 dungeon rect |
| Save position | where you stand | outside the den |

## Story and quests (0.5)

Side quests are data in `story.js`, run by the engine block at the end of `game.js` ([ADR-0016](adr/0016-data-driven-side-quests.md)).

| State | Holds | Saved |
| --- | --- | --- |
| `G.side[id]` | `{ s: step, n: counter, base, choice, x, y, killed, done, t }` | Yes |
| `G.flags` | Perks and world flags (`smith`, `alchemist`, `rook`, `cartographer`, `hunger`) | Yes |
| `G.lore` | Ids whose echo you've heard (Wardens, `hunger`) | Yes |
| `G.stats` | Counters the quests read (`bounties`) | Yes |
| `G.dlgQ` | Dialogues waiting for the screen to be free (echoes after a boss falls) | No |

Hooks: `kill()` calls `sideKill()`, `completeBounty()` and `bossDefeated()` call `sideCheck()`, the spawner calls `sideSpawns()`, and `update()` runs `sideCheck()` every 0.5 s for counters such as shrines, sigils and exploration. Closing a dialogue clears the frame's input, so the key that closed it never also talks, swings or rolls.

## Companion progression (0.6)

Loyalty, ally gear, stances and mount upgrades live on `G.party` and are saved with it. Entities only hold values derived from them: `scaleComp()` recomputes an ally whenever they spawn or anything changes (`rescaleAlly`), and every mount speed or health read goes through `mountSpd()` and `mountMaxHp()` ([ADR-0018](adr/0018-companion-progression-on-the-party.md)). `partyTick()` runs each frame from `update()`: it adds travel loyalty, plays queued speech bubbles (`G.sayQ`), and starts banter.

## Who drives what (0.7)

`Pilot.tick()` runs first in `update()`. It resolves `G.ctrlKey` (player 1) and `G.p2.key` (player 2) to bodies, marks them with `.pilot = 1 | 2`, applies fallbacks, and sets the `pilotMark` that draws the ring and tag. Then:

| Body | Driven by a player | Not driven |
| --- | --- | --- |
| Hero | `updatePlayer()` with `Input` (unchanged) | `heroAI()`: follows player 1's body, fights with `fight()`, drinks a draught under 30% |
| Ally or pet | `Pilot.drive()` with `Input` or `P2Input`: move, roll, strike, forced skills, revive, passives | `updateCompanion()` AI |

The camera follows `camFocus()`: player 1's body, or the midpoint of both players with `camZoom()` fitting them on screen. `findInteract()` measures from player 1's body; the hero still owns gold, items, quests and the mount.

## Persistence

Saves hold only what differs from the seeded world ([ADR-0007](adr/0007-localstorage-saves-and-migration.md)). The full schema is in [SAVE-FORMAT.md](SAVE-FORMAT.md). Display settings (the art style, from 0.8) live under a separate key, `sigilward.settings.v1`, and are never part of a save.

## Performance notes

| Hot spot | Cost | Mitigation today | Next step |
| --- | --- | --- | --- |
| Ground and cliff drawing | about 800 tiles × a few `fillRect` per frame | culling to the view | cache 16×16-tile chunks in offscreen canvases |
| Actor separation | O(n²) for about 60 actors | an early axis-aligned reject | a spatial hash if counts grow |
| Night mask | one full-screen offscreen pass | reused canvas | lower-resolution mask |
| World generation | about 160 ms at load | runs once | a Web Worker if it ever blocks the title |
| Minimap | redraws at the HUD rate | image and fog canvases reused | — |
| Polished outlines (0.8) | an off-screen draw and composite per actor | per-actor cache, 4 refreshes a frame; props cached; tiles pre-scaled. 4.0 ms against Classic's 1.7–2.2 | profile on real phones in 0.13 |
