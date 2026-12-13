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
    0.5.0 Voices : 12 named villagers, 11 side quests, choices
                 : Warden echoes, Hollowmaw post-game, Journal
    0.6.0 Kinship : Ally loyalty, gear, stances, second skills
                  : Ally quests, 3 new pets, mount upgrades, banter
    0.7.0 Together : Switch characters, 2-player local co-op
                   : Art direction decided
    0.8.0 First Light I : Polished vector style, V to switch
                        : Sprite Studio, sheet linter, slice kit
  section 2026-12-12
    0.9.0 Under Stone : Vaults with levers and pressure plates
                      : Secret rooms, hazards, two-floor dungeons, A* companions
    0.10.0 Steady Hands : Settings, rebinding, accessibility, keyboard co-op
                        : Offline play, self-hosted fonts, CI
    0.11.0 Sigil Forge : Pose guides for ComfyUI, Sprite Workshop
                       : Wardrobe with a painted sigil
```

## [Unreleased]

### Added
- **Controller support in every menu**: the title screen, the pause menu, every panel and shop, Settings, dialogue, the death screen, the Wardrobe and the Sprite Workshop's buttons. The D-pad or left stick moves a gold highlight (hold to repeat), **A** selects, **B** goes back, **LB / RB** change tabs, **LT / RT** switch between Pack, Party, Skills, Journal and Map, and the right stick scrolls. A hint bar shows the buttons; the mouse hides the highlight again. Left and right change sliders and lists in place ([src/padnav.js](src/padnav.js)).
- The pause menu has buttons for Pack, Party, Skills, Journal and Map; the map lists **travel buttons** for your villages and lit shrines.
- **Paint the sigil with a controller**: A on the sigil starts a cell cursor, A paints with the chosen colour, X erases, B is done.
- Settings → Co-op: **Player 1 on keyboard, Player 2 on the controller**, for co-op with a single controller.

### Changed
- **Start opens the pause menu** (it opened the Pack). If you bound Start to something yourself, that binding wins and Start doesn't open the menu; Esc and the menu button still do.
- With only one controller connected, Start no longer makes it Player 2: it opens Player 1's menu. A second controller still joins with Start.
- In dialogue the D-pad now moves between the choices instead of picking one at once (keyboard 1 · 2 · 3 still pick directly).

### Fixed
- **Walk cycles didn't animate**: the painted walk frames all had nearly the same stride, so the sprites slid. Each walk direction is now painted as **one strip image** (all six guides side by side, sampled from the guides at 0.92: `strips` in the art bible), so the legs follow the guides and the look stays identical across the cycle. Guides exaggerate the stride (the game's own vector walk is unchanged), every frame gets its own pose line, and the previous frame is only shown for animations that hardly move. The hero's and wolf's walks are repainted; their foot spread now changes through the cycle (hero facing the camera: 27, 25, 21, 23, 21, 25 px).
- **Sprites grew when attacking, rolling or standing still**: the build sized every frame with one number taken mostly from the walk strips, which come out of the model at a different resolution from single frames, so idle, attack, hurt, roll and ride were drawn about twice too big and cut off at the top. Each animation and direction is now fitted to its own pose guides (body height 45–47 px in every animation), and a frame that would leave its cell is shrunk to fit with a note.
- **Attack, roll and hurt looked stiff**: painted one frame at a time they came out as the same pose four times. They are now painted as strips like the walk, so the hero winds up, thrusts, slashes and follows through, tumbles through the roll, and flinches; the wolf lunges. Strip prompts tell the model to keep one weapon per figure (it sometimes drew a second sword from the next frame).
- **Combo swings froze on the last frame**: the second and third hit of a combo kept the first swing's clock. Attack, roll and hurt frames now follow the action itself (how far through the swing or roll the hero is), so every swing plays all its frames, however long it lasts.

### Changed
- The skill's script is **`guide_sheets.py`** (it was `sheets.py`, which clashed with the comic tools' script of the same name in `sprite-tools/`). Queued runs go through `pipeline.py` with a `.guides.json` job file, so the queue add-on needs no change ([art/README.md](art/README.md)).
- Frames are painted from the **pose guide as image 1** and the **matching view** of the hero image as image 2. With the whole hero sheet as image 1, the first real run drew 2–4 copies of the character in most frames. A painting with copies is redrawn with a new seed, and painted ground shadows are removed.

### Added
- **The first AI-assisted sprites**, the slice's B half: `assets/sprites/hero.png` (64 × 64 frames: idle, walk, attack, hurt, roll and ride in 4 directions, 88 frames) and `assets/sprites/wolf.png` (80 × 48: idle, walk, attack, hurt, down, 17 frames), painted from the pose guides on the 8 GB laptop in about 30 minutes. They show in the **Sprites** style (V); the hero's sheet supports the Wardrobe's colours and sigil.
- `art/refs/hero.png` and `art/refs/wolf.png`: the slice's chosen hero images (candidate 0 of each).

## [0.11.0] — 2026-12-12 · Sigil Forge

The sprite pass gets its pipeline, and players get a look of their own ([ADR-0024](docs/adr/0024-pose-guides-and-sprite-forge.md)).

### Added
- **Wardrobe** (Pack → Wardrobe, at any inn, or the menu): choose your hero's **tunic, cape, hair, skin, trim and trouser** colours from swatches or any colour, and **paint a 16 × 16 sigil** with eight colours, mirror drawing and five starting designs (Hearth, Roots, Frost, Storm, Crown). The sigil shows on your **cape** whenever you face away and on your **level badge**. Works in every art style, and saves with your journey and in save codes.
- **Sprite Workshop** for whoever makes the art (**F9**, Menu → Sprite Workshop, or `?workshop` in the address):
  - Load the manifest's sheet, **bake one from the vector art**, or import a PNG; it's swapped into the live world at once.
  - Preview every direction animating on its anchor, **beside the vector art** if you like; tune anchor, scale and each animation's fps live.
  - **Touch up** frames: pencil, eraser, fill, colour picker, mirror drawing, onion skin, undo and redo, copy, paste, flip; swatches from the sheet and the game palette.
  - **Repaint a frame with your local ComfyUI** from its pose guide (game on localhost, ComfyUI started with `--enable-cors-header`); the painting is cut out, fitted to the guide, shrunk and palette-locked in the page.
  - Save: download the PNG, copy the manifest entry, download a key's **guides as a zip**, or **write straight into the repo folder** (Chrome and Edge).
- **Pose guides** (`src/guides.js`, `node tools/pose-guides.mjs <key> | --all`): every character, creature, mount and boss drawn frame by frame in every direction the game asks for, with a measured frame size and anchor, a 1024² guide per frame, a turnaround and a vector-baked sheet that works in the game as it is. Right-facing rows are mirrored and breathing-only frames reuse one painting, so the whole cast is 792 frames to paint instead of 1,587.
- **`art/`**: the art bible (style, palette, models, words for each direction and animation, a line per character), a 107-colour starting palette taken from the vector cast, the hero and wolf guides for the slice, and the exact ComfyUI graphs (FLUX.2 klein 4B and Qwen-Image-Edit-2511). [art/README.md](art/README.md) walks through a character.
- In the **comfyui-sprites** skill (outside this repo): `guide_sheets.py` makes hero-image candidates, paints every frame from hero image + guide + previous frame, and builds the sheet and manifest entry; a `sheets` job for the unattended queue.
- Sprite manifest entries can carry **`swap`** (the hero's recolourable colour ramps) and **`sigil`** (where the cape is in each back-view frame). The linter checks both.
- Smoke test steps for the Wardrobe, the Workshop and the pose guides.

### Changed
- The vector art leaves the sword swoosh out of pose guides (it's an effect; the engine can draw it on sprites).
- Offline cache: `sigilward-0.11.0`, with the three new modules. The Workshop downloads only when opened.

## [0.10.0] — 2026-12-12 · Steady Hands

Polish, accessibility and reliability. Pulled ahead of First Light II, which still waits on the slice images ([ADR-0023](docs/adr/0023-settings-offline-and-ci.md)).

### Added
- **Settings** (Menu → Settings, or Settings on the title screen), in four tabs, saved per browser and never in your save:
  - **Display:** art style; **text size** 85–150% for the HUD, menus and dialogue; **screen shake** full, reduced or off; **flashes** on or off (off removes lightning flashes, and a hit shows as one short flash instead of a flicker); **danger colour** red, or violet with dashed edges for red–green colour blindness; **captions**.
  - **Controls:** **rebind every action** on the keyboard and the controller (click, then press); **hold to keep swinging**; reset.
  - **Co-op:** **Player 2 on the keyboard** (arrows to move; `/ ; ' . , Enter ]` or the numpad to act; Enter joins, Backspace leaves); rebind Player 2's keys and controller buttons.
  - **Sound:** sound and music toggles, captions.
- **Captions** for important sounds (thunder, a den collapsing, a level-up, a hit, a whistle), shown even with the sound off.
- **Player 2 picks up loot** for the shared pack, and so does whoever Player 1 is playing.
- The title screen says how a second player joins, and notices a second controller.
- The ability bar, interact prompt and menu buttons show **your** keys after rebinding.
- **Plays offline** after one visit on GitHub Pages, and can be installed as an app (manifest, icons, a service worker). Fonts are now **self-hosted** (Alegreya SC and Sans, SIL Open Font License), so no request leaves the page.
- **CI on every pull request:** `npm run check` (every file parses, the world fingerprint, data tables, sprite manifest, dungeon invariants over 144 floors, the offline cache list) and `npm run smoke` (a headless Chromium session through the title, a new game, every panel, the settings, art styles, a two-floor dungeon, save and continue, and a phone screen).

### Changed
- Milestones renumbered: Steady Hands ships as 0.10; First Light II (the full art pass) is 0.11, still waiting on the slice images. Save slots and ground-chunk caching moved to a pre-1.0 list.
- `src/settings.js` owns the settings key; `art.js` no longer writes it directly.
- `tools/gen-data-tables.mjs --check` reports a stale `DATA-TABLES.md` without rewriting it.

### Fixed
- The Settings panel opened from the title screen sat under it (caught in testing, never released).

### Compatibility
- No save changes. Saves from 0.9.0 load (tested). Settings from 0.8 and 0.9 (the art style) carry over.
- No world-generation changes (fingerprint identical, now checked in CI).
- Text size uses CSS `zoom`: Chrome, Edge, Safari and Firefox 126+.

## [0.9.0] — 2026-12-12 · Under Stone

Dungeons II. Pulled forward from 0.10 because it doesn't depend on the art slice ([ADR-0022](docs/adr/0022-floors-puzzles-and-fallback-pathing.md)).

### Added
- **Sealed vaults.** Most dungeon floors (91%) wall off a dead-end room behind iron bars, with a chest inside (Rare or better, two Healing Draughts, extra gold). Two ways in:
  - **Lever**: somewhere far from the vault; press **E** to pull it and the bars stay up.
  - **Pressure plate**: in the next room. The bars rise while someone stands on it and fall a few seconds after they step off (3.5–7 s, from the walk back). Stand on it and order your companions to **Hold (3)**, switch to someone else with **C**, bring a second player, or run for it.
- **Secret rooms.** Almost every floor (98%) hides a chamber behind a cracked north wall, holding an **Epic** chest, a Treat and gold. **Roll or strike into the crack** to break it. A **pet** sniffs it out from a distance, and the crack glows once it has.
- **Two-floor dungeons** under Sunken Tombs, Slime Pits and Golem Cairns. Floor 1's deepest room holds the **stairs down** and a **Deep Shrine** (rest to fully heal and revive the party); the Den Lord waits on floor 2, one level higher. Stairs work both ways, and each floor keeps its state for the visit.
- **Hazards by den type:**
  - **Fen Hollow: poison pools.** 3 + 1.1 × level damage every half second while you stand in one (rolling through is safe).
  - **Rime Grotto: ice.** You keep your momentum and steer instead of stopping.
  - **Slime Pit and Golem Cairn: crumbling floor.** Cracked tiles shake when stepped on and fall 0.8 s later, hitting anyone on them for 12% of their health and leaving a hole.
- **Each den type tints its dungeon** (pale bone tombs, blue ice, purple slime pits, green fens…).
- **Companions find their way.** When steering stops getting them closer, companions (and the hero while you play someone else) work out a route with A* and walk it, instead of waiting for the 640-unit teleport. If they're truly shut in, they rejoin you.
- **Return to cleared dungeons.** A den whose lord has fallen can be entered again for vaults and secrets you missed; the lord's room has a way out.
- Sprite keys `stairs_down`, `gate`, `lever` and `plate`.

### Changed
- Milestones renumbered: Under Stone ships as 0.9; First Light II (the full art pass) is 0.10, waiting on the slice images; Steady Hands stays 0.11.
- The location line reads "*Dungeon* · Depth *n*" in two-floor dungeons.
- A cleared den's entrance stays open instead of collapsing.

### Not in this release (moved)
- Per-Warden and per-Den-Lord music moods, and hazards for Bandit Camps, Wolf Dens and Sunken Tombs (tombs got the second floor instead): backlog.
- The `Scene` interface: still not needed; floors are dungeon worlds ([ADR-0022](docs/adr/0022-floors-puzzles-and-fallback-pathing.md)).

### Compatibility
- No save changes. Vault and secret chests are remembered by id in `opened`; nothing else below ground is saved, as before. Saves from 0.8.0 load (tested).
- No world-generation changes (fingerprint identical). Every dungeon's first floor keeps its 0.8 rooms, traps and entrance (102 of 102 checked); new features use their own random stream.

## [0.8.0] — 2026-12-11 · First Light: the slice

The first half of the art slice. The polished vector style (D) is in the game; the AI-assisted sprite half (B) is ready for images.

### Added
- **Three art styles, switchable with V** (or the buttons in the menu): **Classic** (the original), **Polished** (outlined, cel-shaded characters and props, painted ground, detailed buildings) and **Sprites** (manifest sheets where they exist, Polished everywhere else). The choice is saved per browser ([ADR-0021](docs/adr/0021-art-styles-as-a-setting.md)).
- **Painted ground**: 4 hand-tuned texture variants for each of 10 biomes, with water still animated.
- **Detailed buildings** in Polished: shingled roofs, stone foundations, shutters, eave shadows and outlines.
- **Sprite Studio** (`tools/sprite-studio.html`): open it in a browser, drop in AI-generated frames or a grid image, and it keys out the background, aligns every frame on a shared baseline, scales them evenly, reduces the palette, adds an outline, previews the animation in 4 directions and exports the PNG sheet plus its manifest entry.
- **Sheet linter** (`node tools/lint-sprites.mjs`): checks every manifest entry against its PNG: size, rows, columns, anchor, known keys and animations. Exits 1 on errors.
- **The slice kit** ([docs/art/SLICE.md](docs/art/SLICE.md)): the exact list of sheets to make, prompts in the hero's real colours, Studio settings, a licence check and a weighted scorecard for judging B against D.

### Changed
- Milestones renumbered: First Light splits in two. 0.8 is the slice (this release), 0.9 the full pass in the winning style, Under Stone 0.10, Steady Hands 0.11.
- Without a saved choice, the game starts in Sprites if the manifest lists sheets (the old behaviour) and in Classic otherwise.

### Performance
- Polished renders through caches: each character's outlined image is redrawn at most every 66 ms, at most 4 per frame (the hero always); props are cached per variant, sway pose and day/night; ground tiles are pre-scaled. Measured in headless Chrome at the village: Classic about 1.7–2.2 ms per frame, Polished 4.0 ms (5.8 ms before caching).

### Developer
- `G.renderMs` (smoothed time spent in `render()`), and `ART.noOutline`, `noTiles` and `noBld` to switch parts of Polished off while profiling. See [TESTING](docs/TESTING.md).

### Compatibility
- No save changes. The art style lives under its own key, `sigilward.settings.v1`, and is never part of a save or save code. Saves from 0.7.0 load (tested).
- No world-generation changes.

## [0.7.0] — 2026-12-11 · Together

### Added
- **Switch who you control.** Press **C** (R3 on a controller, **Swap** on touch) to cycle through the hero, each active ally and your pet. Whoever you leave runs on AI. That now includes the hero, who follows whoever you're playing and fights. If the body you're driving goes down, control returns to the hero.
- **Two-player local co-op.** Press **Start** on a second controller to join as Player 2 and play an ally or the pet: A attack, X skill, Y second skill, B roll, LB revive, LT draught, RB switch, Back leave. The camera frames both players and zooms out to 0.62×; player 2 stays within 560 units of player 1.
- **Player-driven skills** fire when pressed if there's a sensible target, without the AI's conditions (Shield Wall no longer waits for three foes).
- **Who's who**: an engine-drawn ground ring and P1/P2 tag on driven characters; P1/P2 tags on party frames; a "You · AI" frame while you play someone else; a Player 2 panel with health and skill cooldowns.
- The ability bar and touch buttons **relabel** for whoever you control (Strike, Shield Wall, Intercept…).
- Interacting while playing an ally works from their position (talk, shops, chests, dungeon entrances). Mounting stays with the hero.
- A **Local co-op** section in the menu, and the controls in the README and help.
- `src/pilot.js` (who drives which body), [ADR-0019](docs/adr/0019-any-player-drives-any-body.md).
- **Art direction decided** ([ADR-0020](docs/adr/0020-art-direction-slice.md)): no paid art; the First Light slice compares AI-assisted sprites (on free CC0 tiles) with the polished vector style; co-op markers are drawn by the engine.

### Changed
- Milestones renumbered: First Light is 0.8 and now unblocked, Under Stone 0.9, Steady Hands 0.10. Online co-op is a planned horizon after 1.0.
- Controllers are read individually: player 1 keeps the keyboard, mouse, touch and their controller; player 2's controller feeds only player 2.
- On narrow touch screens, the menu buttons are smaller and fit in two rows; party frames and toasts sit below them without overlapping.
- Healing Draughts heal whoever drinks them.

### Fixed
- The camera could get stuck on NaN when focusing a companion who hadn't moved yet (caught in testing, never released); it now falls back to the hero if that ever happens.

### Compatibility
- No save changes: control isn't saved, and loading always gives player 1 the hero. Saves from 0.5.0, 0.4.0 and 0.3.1 load (tested).
- No world-generation changes: the fingerprint is identical.

## [0.6.0] — 2026-12-11 · Kinship

### Added
- **Loyalty.** Each ally gains loyalty from fights (1 per kill up to 20 per boss) and travel (2 per minute), across five levels. Every level adds 6% to their attack and health. Level 2 opens their personal quest and level 3 their second skill.
- **Second skills** at loyalty 3:

  | Ally | Skill | What it does |
  | --- | --- | --- |
  | Bran | Intercept | When you drop below 40% health, he takes half of every hit meant for you for 5 s |
  | Isla | Pinning Shot | A heavy arrow that roots the target for 2 s (slows bosses) |
  | Mira | Second Wind | Instantly revives a downed companion at 60% |
  | Thorne | Fan of Knives | Hits every nearby foe and makes them bleed |

- **Ally gear**: a weapon and an armour slot per ally. Give items from your pack in the Party menu and take them back any time. They add their stats in full.
- **Stances** per ally: **Balanced**, **Focus** (always on your target, from farther away) and **Guard** (stays close and only fights what comes near; Mira heals sooner).
- **Four ally quests**, which open at loyalty 2: *The Oath Unbroken* (Bran), *The Long Shot* (Isla), *Light for the Lost* (Mira) and *A Debt of Shadows* (Thorne, where paying off his guild skips the fight). Each ends with a signature item worn by that ally.
- **Talk to your allies**: press E beside one with a **!** or **?**, or use **Talk** in the Party menu.
- **Three new pets**: the **Mire Toad** (fen; Tongue Snare pulls and stuns), the **Crag Ram** (highlands; Battering Charge) and the **Tidecrab** (coast; Shell Guard draws foes and halves damage).
- **Mount upgrades** at any stable: saddles (+8/16/25% speed) and barding (+25/50/80% health), three tiers each per mount.
- **Party banter**: 14 short exchanges as speech bubbles when the party is calm.
- [ADR-0018](docs/adr/0018-companion-progression-on-the-party.md): companion progression lives on the party record; stats are derived at spawn.
- `docs/DATA-TABLES.md` gains second skills, loyalty, stances and mount upgrades.

### Changed
- **Milestones swapped again**: Kinship ships as 0.6 because First Light (sprites) is still waiting on the art-direction decision; First Light is now 0.7.
- The Party menu is laid out wider: companion cards across the top, pets and mounts below.
- Mount speed and health always go through `mountSpd()` and `mountMaxHp()`.
- New sprite keys: `toad`, `ram`, `crab`.

### Compatibility
- Saves from 0.5.0, 0.4.0 and 0.3.1 load (tested); loyalty, ally gear, stances and upgrades start empty.
- No world-generation changes: the fingerprint is identical to 0.5.0.
- New save fields: `party.loyalty`, `party.allyGear`, `party.stance`, `party.mountUp`, `stats.banter` ([SAVE-FORMAT](docs/SAVE-FORMAT.md)).

## [0.5.0] — 2026-12-11 · Voices

### Added
- **Twelve named villagers**, two in every village, each with their own look, role, idle lines and a quest. A gold **!** means they have work; a blue **?** means you can hand in or report back. Names show when you're near.
- **Eleven side quests** on a data-driven quest engine ([ADR-0016](docs/adr/0016-data-driven-side-quests.md)), with ten step types: talk, hand-in, kill, hunt a named target, break dens, clear dungeons, finish bounties, wake shrines, claim sigils and explore.

  | Quest | Villager | Highlights |
  | --- | --- | --- |
  | Ore for the Forge | Tamsin Hale, Hearthmoor | **Choice:** a +1 rare blade, or reforging 25% cheaper for good |
  | The Warden Annals | Brother Oswin, Hearthmoor | Shrines and sigils; a skill point |
  | The Grey Pack | Wren Ashdown | Thin the wolves, then hunt **Old Notch** |
  | A Debt in {village} | Hollis Brann | **Choice:** pay a stranger's debt or take her heirloom |
  | Red Garrick's Toll | Edda Thorne | Hunt a bandit captain; the debt choice decides whether you earn the epic **Thorne Brooch** |
  | The Apprentice's Test | Corwin Vale | Brew two elixirs; Healing Draughts cost half the herbs afterwards |
  | Slime in the Nets | Sela Marsh | Clear ten slimes for coin and herbs |
  | Edges of the Map | Ilse Varrow | Explore an eighth of the land; every shrine goes on your map |
  | Honey from the Hollows | Nell Briar | Clear two dungeons |
  | Names on the Board | Rook | Finish three bounties; bounties pay 25% more afterwards |
  | Stone for the Wall | Aldric Stone | Break three dens, then bring ore; rare armour |

- **Dialogue choices**: number keys, clicks or taps. Options you can't afford show disabled. Esc backs out of a choice without committing.
- **Warden echoes**: each Warden speaks as it falls. Together the five point to what turned them.
- **Post-game: *The Hunger Beneath*.** After the ending, Elder Maren sends you to Gideon Hart, who marks the lair of **Hollowmaw, the Hunger Beneath**: a new boss with patterns borrowed from all five Wardens, a new look and `shadow` bolts. Beating it unlocks an epilogue.
- **Journal** (O, or the Journal button): the story, quests in progress, who needs help, completed quests with the choices you made, echoes you can replay, and the starter tasks.
- The quest tracker shows side quests, and quest targets are marked on the map and minimap.
- **Rumours**: generic villagers sometimes point you to a named villager.
- `src/story.js` holds all story text; `ELDER` and `STORY` moved out of `data.js`.
- New sprite keys: `npc_tamsin` … `npc_aldric` (12), `hollowmaw`, `proj_shadow`.
- [docs/STORY.md](docs/STORY.md): the cast, every quest and choice, and how to write a quest.
- [ADR-0016](docs/adr/0016-data-driven-side-quests.md) (quests as data) and [ADR-0017](docs/adr/0017-story-before-sprites.md) (story before sprites).
- `docs/DATA-TABLES.md` gains Hollowmaw, villager and side-quest tables.
- **Roadmap rewrite**: milestones through 1.0 and horizons after it, a dependency graph, the art-direction decision with options, 1.0 release criteria, performance and size budgets, and a risk register.

### Changed
- **Milestones swapped**: 0.5 is Voices and the sprite pass moves to 0.6, because the sprites wait on an art-direction decision ([ADR-0017](docs/adr/0017-story-before-sprites.md)).
- The main quest gains a "Quiet, for Now" stage after the ending.
- On narrow touch screens, the menu row sits under the health panel and wraps, and includes Journal.
- Talking to a villager wins over a nearby well when both are in reach.

### Fixed
- **Hearthmoor had no ordinary villagers.** The Elder counted as one, so the village never spawned the rest.
- **Closing a dialogue with E re-opened it** (and closing with Space or J rolled or swung), because the same key press reached the game.
- On phones, the touch menu row covered the health bar.

### Compatibility
- Saves from 0.4.0 and 0.3.1 load (tested). A save with the story finished is offered the post-game straight away, and Wardens broken before 0.5 can have their echoes replayed in the Journal.
- Overworld generation is unchanged. Hollowmaw's lair comes from its own RNG stream and edits nothing on the map; the fingerprint's frozen lines are identical for seeds 1 and 42.
- New save fields: `side`, `flags`, `lore`, `stats` ([SAVE-FORMAT](docs/SAVE-FORMAT.md)).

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
[0.10.0]: https://github.com/CptNope/Sigilward/pull/9
[0.9.0]: https://github.com/CptNope/Sigilward/pull/8
[0.8.0]: https://github.com/CptNope/Sigilward/pull/7
[0.7.0]: https://github.com/CptNope/Sigilward/pull/6
[0.6.0]: https://github.com/CptNope/Sigilward/pull/5
[0.5.0]: https://github.com/CptNope/Sigilward/pull/4
[0.4.0]: https://github.com/CptNope/Sigilward/pull/3
[0.3.1]: https://github.com/CptNope/Sigilward/pull/1
[0.3.0]: https://github.com/CptNope/Sigilward/pull/1
[0.2.0]: https://github.com/CptNope/Sigilward/pull/1
[0.1.0]: https://github.com/CptNope/Sigilward/pull/1
