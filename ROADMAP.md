# Roadmap

This is the plan, not a promise. Milestones are themed content updates, as the [changelog](CHANGELOG.md) explains. Each one ends with a playable build, a changelog entry and a tagged release. Order changes when the facts change ([ADR-0017](docs/adr/0017-story-before-sprites.md) is one example).

**Jump to:** [Where things stand](#where-things-stand) · [Milestones](#milestones) · [Art direction](#art-direction-for-first-light-decided) · [Milestone details](#milestone-details) · [After 1.0](#after-10-horizons) · [1.0 release criteria](#10-release-criteria) · [Budgets](#performance-and-size-budgets) · [Backlog](#backlog) · [Risks](#risks) · [Known issues](#known-issues) · [How we plan](#how-milestones-are-chosen)

## Where things stand

After 0.10.0 "Steady Hands":

| Area | State | Notes |
| --- | --- | --- |
| World generation | ✅ Solid | Seeded, about 110 ms; layout stable across versions ([ADR-0006](docs/adr/0006-separate-rng-streams.md)) |
| Combat core | ✅ Solid | Balance tested by a bot, not yet by people |
| Party (allies, pets, mounts) | ✅ Deep | Loyalty, gear, stances, second skills and a personal quest per ally; 7 pets; mount upgrades. Companions fall back to A* when steering fails |
| Story | ✅ Real | The Elder, 12 named villagers, 15 side quests (4 of them your allies'), choices and perks, Warden echoes, travel banter, a post-game boss and an epilogue ([STORY](docs/STORY.md)) |
| Bosses | ✅ 5 Wardens, 7 Den Lords, Hollowmaw | No unique arenas or per-boss music yet |
| Dungeons | ✅ One per den (34 per world) | Rooms, traps and a rune ward; vaults behind levers or pressure plates, secret rooms, a hazard for 4 den types, two floors for 3; can be revisited |
| Art | 🟡 Slice half-built | **Polished vector (D) is in the game** (press V); the AI-assisted half (B) waits on Jeremy's images, with prompts, a Sprite Studio and a sheet linter ready ([SLICE](docs/art/SLICE.md)) |
| Audio | 🟡 Placeholder | Synth SFX and generated music |
| Multiplayer | ✅ Local, 2 players | Player 2 on a second controller or the keyboard plays an ally or the pet and picks up loot; shared camera with a leash. Online is a later horizon |
| Control | ✅ Switch characters | One player can cycle through the hero, allies and pet; whoever isn't driven runs on AI |
| Saves | ✅ Versioned, with backup codes | localStorage plus copy/paste codes; one slot; no cloud sync |
| Tests | ✅ CI on every PR | `npm run check` (2 s) and a headless Chromium smoke test (12 s); controllers and co-op still tested by hand-run scripts |
| Accessibility | ✅ Settings | Rebinding for both players, text size, reduced shake and flashes, colour-blind danger markers, hold to attack, captions. No screen-reader support for the canvas |
| Performance | 🟡 Untested on low-end phones | Fine on a laptop (Classic 1.7–2.2 ms, Polished 4 ms per frame); no profiling on a budget Android phone yet |
| Offline | ✅ PWA | Installs and plays offline from GitHub Pages; fonts self-hosted |

```mermaid
pie showData
  title Where the 0.10 code lives (lines)
  "game.js: rules, AI, quests, party, dungeons" : 2272
  "art.js: vector art, styles, caches" : 1181
  "ui.js: HUD, panels, Journal, Settings" : 679
  "world.js: generation, pathing" : 623
  "render.js" : 367
  "story.js: all story text" : 356
  "data.js: tunables" : 313
  "input.js: devices, bindings" : 238
  "pilot.js: switching and co-op" : 213
  "other modules" : 377
```

## Milestones

```mermaid
gantt
  title Sigilward milestones (relative order; dates are targets, not promises)
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section Shipped
  0.1 First playable              :done, m1, 2026-12-10, 1d
  0.2 Wardens and Bonds           :done, m2, 2026-12-11, 1d
  0.3 Hearth and Horizon          :done, m3, 2026-12-11, 1d
  0.4 Deep Places                 :done, m4, 2026-12-11, 1d
  0.5 Voices                      :done, m5, 2026-12-11, 1d
  0.6 Kinship                     :done, m6, 2026-12-11, 1d
  0.7 Together (co-op, switching) :done, m7, 2026-12-11, 1d
  0.8 First Light I (the slice)   :done, m8, 2026-12-11, 1d
  0.9 Under Stone (dungeons II)   :done, m9, 2026-12-12, 1d
  0.10 Steady Hands (polish, a11y):done, m10, 2026-12-12, 1d
  0.11 Sigil Forge (art tools)    :done, m11a, 2026-12-12, 1d
  section Next
  B images + scorecard            :crit, d1, 2026-12-14, 7d
  0.12 First Light II (full pass) :m11, after d1, 21d
  0.13 Last Mile (saves, perf)    :m12, after m11, 10d
  section Release
  Human playtest and balance      :crit, pt, after m12, 14d
  1.0 Sigilward                   :milestone, r1, after pt, 0d
  section After 1.0
  Online co-op spike              :h0, after r1, 14d
  1.1 Ascension (New Game+)       :h1, after r1, 21d
  1.2 Seasons                     :h2, after h1, 21d
```

| Version | Name | Theme | One-line goal | Status |
| --- | --- | --- | --- | --- |
| 0.1 | First playable | Foundations | An open world with a party that fights beside you | ✅ |
| 0.2 | Wardens and Bonds | Bosses | Five Wardens, talents, companion skills | ✅ |
| 0.3 | Hearth and Horizon | Economy | Bounties, gathering, alchemy, weather | ✅ |
| 0.4 | Deep Places | Dungeons | A dungeon under every den | ✅ |
| 0.5 | Voices | Story | People worth talking to, choices that stick, a post-game | ✅ |
| 0.6 | Kinship | Party | Companions you invest in, not just hire | ✅ |
| 0.7 | Together | Play | Switch who you control; a second player on a controller | ✅ |
| 0.8 | First Light I | Art | The slice: polished vector in-game, tools and prompts for the AI-assisted half | ✅ |
| 0.9 | Under Stone | Dungeons II | Puzzles, depth, secrets | ✅ |
| 0.10 | Steady Hands | Polish | Settings, accessibility, offline, CI | ✅ |
| 0.11 | Sigil Forge | Art tools | Pose guides, the ComfyUI pipeline, a Sprite Workshop, the Wardrobe | ✅ |
| **0.12** | **First Light II** | **Art** | **The full sprite pass in the winning style** | ⏳ the slice's B half now comes from the pipeline; then the scorecard |
| 0.13 | Last Mile | Polish | Save slots, performance on phones, the `game.js` split | Planned |
| 1.0 | Sigilward | Release | Content lock, human balance, release criteria met | Planned |

### What depends on what

```mermaid
flowchart LR
  AD[Art direction ✅<br/>B vs D, no paid art] --> VS[Vertical slice<br/>D ✅ · B waiting on images]
  VS --> SL[Sheet linter ✅]
  SL --> PG[Pose guides + ComfyUI ✅]
  PG --> SP[Full sprite pass]
  PG --> WK[Sprite Workshop ✅]
  SP --> AG[Ally gear visible<br/>on sprites]
  SP --> PT[Human playtest]
  ST[Settings panel ✅] --> KR[Key remapping ✅]
  ST --> A11y[Colour-blind telegraphs,<br/>text scale, reduced motion ✅]
  CI[Smoke tests in CI ✅] --> CL[Content lock]
  CI --> GS[game.js split]
  PWA[PWA + self-hosted fonts ✅] --> OFF[Offline play ✅]
  LV[Lever doors ✅] --> MF[Multi-floor dungeons ✅]
  PT --> CL
  A11y --> R10((1.0))
  CL --> R10
  OFF --> R10
  NGP[New Game+] -.after.-> R10
  LC[Local co-op ✅] --> ONL[Online co-op<br/>host + signalling]
  ONL -.after.-> R10
```

## Art direction for First Light (decided)

Decided on 2026-12-11 ([ADR-0020](docs/adr/0020-art-direction-slice.md)):

| Question | Decision |
| --- | --- |
| What gets sliced | **B**: AI-assisted characters, cleaned by hand to one palette and grid, on free CC0 tiles where they fit. **D**: the current vector style, polished as final art |
| Budget | **No paid art.** That rules out A and the commissioned half of E |
| Co-op markers | Drawn by the engine (a ground ring plus a P1/P2 tag), so no sprite needs alternate palettes |
| If both slices disappoint | **D**: it's already consistent |

**The slice** (about 60 frames, done the same way in both styles): the hero in 4 directions × idle, walk, attack, hurt; a wolf; the grass tile set; the inn. Each is judged in-game on a laptop and a phone against four tests: consistent directions and walk cycle, readable at phone zoom, one more character makeable in an afternoon, and licences that allow a public repo.

A full set was about **100 keys and 950 frames** at 0.5 ([ADR-0017](docs/adr/0017-story-before-sprites.md)); 0.6's three pets add about 50 frames. 0.7 added none: co-op is drawn by the engine.

<details><summary>The five options as they were weighed</summary>

| Option | Cost | Time | Consistency | Licensing | Main risk |
| --- | --- | --- | --- | --- | --- |
| **A. Commission a pixel artist** | High (roughly 950 frames of work) | Weeks to months | Best | Clean, if the contract assigns rights | Budget; scope creep as content keeps growing |
| **B. AI-assisted generation, hand-cleaned** | Low money, high cleanup time | Fast for stills; slow for animation | Weak across directions and frames without heavy cleanup | Check each tool's terms for commercial use | 4-direction walk cycles that don't match; an "AI look" |
| **C. Licensed asset pack(s)** | Low | Fast | Good within one pack, poor across packs | Read the licence: redistribution in an open repo is often not allowed | No pack has Wardens, Hollowmaw or these villagers; mixing styles |
| **D. Keep vector, make it final** | None | Short (a polish pass) | Already consistent | None | Less "sprite RPG" than the original pitch |
| **E. Hybrid: pack for tiles and props, commission characters and bosses** | Medium | Medium | Good if one palette is enforced | Mixed | Two pipelines to manage |

</details>

## Milestone details

### ✅ 0.5 Voices: story and NPCs (shipped)

| Planned | Shipped as |
| --- | --- |
| Named villagers | ✅ 12, two per village, each with a look, idle lines and a quest |
| Quest chains | ✅ 11 side quests on 10 step types, including multi-step chains and a choice carried into a later quest ([ADR-0016](docs/adr/0016-data-driven-side-quests.md)) |
| Choices | ✅ 3 real choices with lasting effects (perks, items, later dialogue) |
| Warden lore | ✅ An echo scene as each Warden falls, replayable from the Journal |
| Post-game | ✅ *The Hunger Beneath*: Gideon, Hollowmaw's lair, an epilogue |
| `src/story.js` | ✅ All story text moved out of `data.js` |
| *(bonus)* Journal | ✅ Quests, choices, echoes and starter tasks (O) |
| *(bonus)* Fixes | ✅ Hearthmoor villagers spawn again; closing a dialogue no longer re-triggers it; touch menu no longer covers the health bar |

### ✅ 0.6 Kinship: party depth (shipped)

| Planned | Shipped as |
| --- | --- |
| Ally gear | ✅ A weapon and an armour slot per ally, given and taken back from the Party menu ([ADR-0018](docs/adr/0018-companion-progression-on-the-party.md)) |
| Loyalty | ✅ Five levels from fights, travel and their quests; +6% stats per level; level 2 opens their quest, level 3 their second skill |
| Ally personal quests | ✅ The Oath Unbroken (Bran), The Long Shot (Isla), Light for the Lost (Mira), A Debt of Shadows (Thorne, with a pay-or-fight choice) |
| Second skills | ✅ Intercept, Pinning Shot, Second Wind, Fan of Knives |
| More pets | ✅ Mire Toad (fen), Crag Ram (highlands), Tidecrab (coast), each with a bond-3 skill |
| Mount upgrades | ✅ Saddles (+8/16/25% speed) and barding (+25/50/80% health), three tiers each. Gallop stamina already existed |
| Tactics | ✅ Per-ally stances: Balanced, Focus, Guard (Mira heals sooner on Guard) |
| Party banter | ✅ 14 exchanges as speech bubbles when the party is calm |
| Better pathing | ✅ Shipped in Under Stone (0.9) as an A* fallback |

### ✅ 0.7 Together: switching and local co-op (shipped)

| Item | Shipped as |
| --- | --- |
| Switch characters | ✅ C, R3 or the touch Swap button cycles hero → allies → pet. Whoever you leave runs on AI, the hero included ([ADR-0019](docs/adr/0019-any-player-drives-any-body.md)) |
| Local co-op | ✅ Press Start on a second controller: player 2 plays an ally or the pet (RB switches, Back leaves) |
| Shared camera | ✅ Frames both players, zooming out to 0.62×; player 2 is leashed to 560 units |
| Player-driven skills | ✅ Skills fire when you press them, if there's a sensible target, without the AI's conditions |
| HUD | ✅ The ability bar and touch buttons relabel for whoever you drive; P1/P2 tags on party frames; a player 2 panel; rings and tags in the world |
| Art direction | ✅ Decided (see above) |

### ✅ 0.8 First Light I: the slice (shipped)

| Item | Shipped as |
| --- | --- |
| D · Polished vector | ✅ Outlines and cel shading on every character and prop, painted ground for 10 biomes, detailed buildings (the inn most of all). 4.0 ms per frame against Classic's 1.7–2.2 ([ADR-0021](docs/adr/0021-art-styles-as-a-setting.md)) |
| Art style setting | ✅ Classic, Polished, Sprites; V cycles them; saved per browser under `sigilward.settings.v1` |
| Sprite Studio | ✅ `tools/sprite-studio.html`: key out a background, align frames on a baseline, scale, palette, outline, 4-direction preview, export PNG plus manifest entry |
| Sheet linter | ✅ `tools/lint-sprites.mjs`: files, PNG sizes against frames, rows, columns, anchors, known keys and animations |
| B kit | ✅ [docs/art/SLICE.md](docs/art/SLICE.md): what to make, exact prompts in the hero's real colours, Studio settings, a weighted scorecard |
| B · AI-assisted images | ⏳ Jeremy generates them with his own tool |

### ✅ 0.9 Under Stone: dungeons II (shipped)

Pulled ahead of First Light II, which waits on the slice images ([ADR-0022](docs/adr/0022-floors-puzzles-and-fallback-pathing.md)).

| Item | Shipped as |
| --- | --- |
| Puzzles | ✅ A sealed vault on 91% of floors, opened by a far-off lever or a timed pressure plate (Hold your companions on it, switch, co-op, or run) |
| Depth | ✅ Two floors under tombs, slime pits and golem cairns; stairs both ways; a Deep Shrine beside the stairs |
| Secrets | ✅ A cracked-wall room with an Epic chest on 98% of floors; roll or strike to break it; pets sense it |
| Identity | ✅ A tint per den type; poison pools (fens), ice (grottoes), crumbling floors (pits, cairns) |
| Pathing | ✅ A* when steering stops making progress; bounded and memoised; companions shut in a vault rejoin you |
| Revisits | ✅ Cleared dungeons can be entered again for missed vaults and secrets |
| Music | ⏭ Per-Warden and per-Den-Lord moods moved to the backlog |
| Hazards for camps, lairs, tombs | ⏭ Backlog (tombs got the second floor instead) |
| Scene interface | ⏭ Still not needed: a floor is a dungeon world, not a new scene |

### ✅ 0.10 Steady Hands: polish, accessibility, reliability (shipped)

Pulled ahead of First Light II ([ADR-0023](docs/adr/0023-settings-offline-and-ci.md)).

| Item | Shipped as |
| --- | --- |
| Settings panel | ✅ Display, Controls, Co-op and Sound tabs; also on the title screen; `src/settings.js` owns the key |
| Key remapping | ✅ Keyboard and controller, both players; HUD key caps follow |
| Co-op polish | ✅ Player 2 on the keyboard; join hint on the title; Player 2 picks up loot |
| Accessibility | ✅ Text size 85–150%, shake full/reduced/off, flashes off (no strobing), violet dashed danger markers, hold to attack, captions |
| PWA and fonts | ✅ Manifest, icons, network-first service worker on Pages; self-hosted OFL fonts |
| CI | ✅ `npm run check` and `npm run smoke` on every PR |
| Performance | ⏭ 0.13: chunk caching and phone profiling |
| Save slots | ⏭ 0.13 |

### 0.11 Sigil Forge: the art tools ✅

| Item | Shipped as |
| --- | --- |
| Pose guides | ✅ `src/guides.js` and `tools/pose-guides.mjs`: every frame of the cast from the vector art, 792 to paint |
| ComfyUI pipeline | ✅ In the comfyui-sprites skill: `guide_sheets.py` hero images, painting, build, queue job ([art/README.md](art/README.md)) |
| Sprite Workshop | ✅ F9: live preview, tuning, touch-up, one-frame repaint, save to the repo |
| Wardrobe | ✅ Hero colours and a painted sigil, in every art style, saved with the journey |

### 0.12 First Light II: the full pass

Starts when the scorecard picks a winner and a new ADR records the sheet conventions. If B wins, every character and creature comes from the 0.11 pipeline: pose guides, a chosen hero image each, then an unattended run (about 6½ hours for the cast on the 8 GB laptop).

| Item | Detail | Done when |
| --- | --- | --- |
| Winning style | From the [scorecard](docs/art/SLICE.md#scorecard) | ADR written; linter enforces the conventions |
| Characters | Hero, 4 allies, 12 villagers, 4 generic villagers, the Elder: 4 directions × idle, walk, attack, hurt, plus `ride` | Every humanoid key has a sheet (if B) or a polish pass (if D) |
| Creatures and bosses | 9 foes, 7 beasts, 4 mounts, 5 Wardens, 7 Den Lords, Hollowmaw | Same |
| World | 12 tile sets × 4 variants, 15 props, 6 buildings, dungeon pieces | No unstyled ground left |
| Fallback | Polished vector for any key without a sprite | A missing file never breaks the game |
| Budget | Sprite atlas under 4 MB; first load under 3 s on 4G; polished under 8 ms per frame on a laptop | Measured |

### 0.13 Last Mile: before the playtest

| Item | Detail |
| --- | --- |
| Save slots | Three slots on the title screen; the current save becomes slot 1; an optional reminder to copy a backup code |
| Performance | Ground and cliffs cached per 16×16 chunk; profiled on a budget Android phone in Classic and Polished |
| Code health | Split quests, bosses and dungeons out of `game.js`, guarded by CI |
| Smoke test | Controller and co-op steps with a fake gamepad |

### 1.0 Sigilward: release

| Item | Detail |
| --- | --- |
| Human playtest | At least five people, two of whom have never seen the game, through the whole story |
| Balance | Bosses, quest rewards and the economy tuned from playtest notes, not just the bot |
| Content lock | No new systems; fixes and tuning only |
| Save format | Frozen for the 1.x line ([changelog rules](CHANGELOG.md)) |
| Release | Tagged, Pages build checked, a short trailer GIF in the README |

## After 1.0: horizons

These are directions, not commitments. Each needs its own ADR before work starts.

| Version | Name | Idea | Why it fits |
| --- | --- | --- | --- |
| 1.1 | Ascension | New Game+: keep your party, the world gets a tier harder, Wardens return with a fourth phase | Replays the content we already have |
| 1.2 | Seasons | Seasonal weather and palettes, village festivals with timed quests | Uses the weather and quest systems |
| 1.3 | Tamer's Road | Pet evolutions at bond 5, a wyvern mount, a beast arena in one village | Leans into the pet and mount identity |
| 1.4 | Hearthstead | A small homestead: a garden for herbs, a stable, a trophy wall for sigils and Den Lords | Housing was "probably not"; a small version could work |
| 1.x | World sharing | Share a seed as a link; daily-seed challenge runs | Seeds are already the whole world |
| 1.x | Online co-op | The local co-op model over the network: a remote player drives an ally ([ADR-0019](docs/adr/0019-any-player-drives-any-body.md)). The host runs the game; guests send inputs and receive snapshots over WebRTC | Local co-op proved the model. Needs a small signalling service (a Cloudflare Worker would do), which a static Pages site can't host |

```mermaid
mindmap
  root((After 1.0))
    Replay
      Ascension / New Game+
      Daily seeds
      Seed links
    World
      Seasons
      Festivals
      Hearthstead
    Bonds
      Pet evolutions
      Wyvern mount
      Beast arena
    Together
      Online co-op
      3 to 4 local players
    Reach
      Localisation
```

## 1.0 release criteria

1.0 ships when every box is ticked, not on a date.

- [ ] Every entity, tile and prop key has a sprite, or the vector style was chosen as final
- [ ] The story is completable from a new game without dev tools, on keyboard, gamepad and touch
- [ ] Five human playtesters finished the main story; their top issues are fixed
- [ ] No known crash or save-loss bug; every release from 0.1 loads (tested, not by design)
- [ ] Smoke tests run in CI on every PR
- [ ] Settings: key remapping, colour-blind telegraphs, text scaling, reduced motion
- [ ] Two-controller co-op works through the whole story
- [ ] Installable and playable offline from GitHub Pages
- [ ] Within the budgets below
- [ ] README, docs and DATA-TABLES current; every ADR's status correct

## Performance and size budgets

| Budget | Limit | 0.5 today |
| --- | --- | --- |
| World generation | under 300 ms on a laptop | about 110 ms (median of 8 seeds, max 157) |
| Frame time | under 8 ms laptop, under 16 ms budget phone | laptop fine; phone not yet measured |
| JavaScript | under 500 KB unminified | 463 KB at start; 501 KB with the Sprite Workshop, which loads only when opened |
| Save size | under 64 KB | about 18 KB mid-game |
| Frame time, polished (0.8) | under 8 ms laptop | 4.0 ms (headless, software rendering); 6.3 ms phone viewport |
| Sprites (from 0.12) | under 4 MB total | none yet |
| Fonts | under 250 KB | 157 KB (6 Latin weights) |
| First load on 4G | under 3 s | not measured |

## Value vs effort

```mermaid
quadrantChart
  title Backlog triage after 0.5
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  quadrant-1 Plan carefully
  quadrant-2 Do next
  quadrant-3 Fill-ins
  quadrant-4 Reconsider
  Smoke tests in CI: [0.4, 0.82]
  PWA install: [0.3, 0.7]
  Key remapping: [0.27, 0.57]
  Sprite pass: [0.88, 0.86]
  Companion pathing: [0.55, 0.5]
  Dungeon puzzles: [0.64, 0.57]
  Chunked ground cache: [0.6, 0.42]
  Per-boss music: [0.25, 0.4]
  Fishing: [0.4, 0.22]
  New Game+: [0.58, 0.74]
  Seed links: [0.18, 0.45]
  Housing: [0.72, 0.27]
  Online co-op: [0.86, 0.6]
  Keyboard player 2: [0.2, 0.35]
```

## Backlog

| Idea | Value | Effort | Target | Notes |
| --- | --- | --- | --- | --- |
| Seed links | Med | Low | 1.x | `?seed=42` in the URL starts that world |
| Branching quest steps | Med | Med | When a quest needs it | `next` on choice options ([ADR-0016](docs/adr/0016-data-driven-side-quests.md)) |
| Chunked ground rendering | Med | Med | 0.13 | 16×16-tile chunks in offscreen canvases; redraw on zoom |
| Pet gear or collars | Low–Med | Low | After 1.0 | Same pattern as ally gear ([ADR-0018](docs/adr/0018-companion-progression-on-the-party.md)) |
| More banter | Low | Low | Fill-in | Lines for three-way parties and for specific places (Warden lairs, dungeons) |
| Per-boss music themes | Med | Low | Fill-in | New moods in `audio.js`; moved out of Under Stone |
| Hazards for camps, lairs and tombs | Low | Low | Fill-in | E.g. tripwires, collapsing bones; one `DEN_HAZARD` entry and a tick rule each |
| Foes path round corners | Low | Med | After the playtest, if asked for | Reuse `followTo()` for chasing foes |
| Real music and SFX | Med | Med–High | Before 1.0 | Same decision shape as the art; can follow the art choice |
| Localisation | Low–Med | Med | After 1.0 | All text is already in `story.js` and `data.js`, which makes this feasible |
| Fishing | Low | Low-med | Fill-in | A coast activity; ties into alchemy |
| Player housing | Low | High | 1.4 at the earliest | A small homestead, not a building game |
| Online co-op | Med–High | Very high | After 1.0 | Host-authoritative over WebRTC; needs a signalling service. Local co-op already proved the control model |
| Three or four local players | Low–Med | Low | After 1.0 | The pilot layer would take more pads; the camera and leash need work |
| Split-screen | Low | High | Probably not | A shared camera covers a party that fights together |

## Risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| The slice doesn't settle the art | Low | High | D is built and is the fallback; B waits only on images |
| Polished costs too much on phones | Medium | Medium | Classic stays one key away; caches already cut the cost from 5.8 to 4.0 ms; phone profiling in 0.13 |
| Online co-op swallows the schedule | Medium | High | Kept after 1.0 and scoped to a spike first |
| Content outgrows any art budget | High | Medium | Freeze the key list when 0.7 starts; new content after that reuses keys. 0.6 added 3 pet keys |
| Balance never meets real players | Medium | High | Human playtest is a hard 1.0 gate, not a nice-to-have |
| `game.js` keeps growing (2,272 lines) | High | Medium | Split quests, bosses and dungeons into modules in 0.13, guarded by CI (0.7 already moved control into `pilot.js`) |
| A world-generation change breaks saves | Low | High | The fingerprint check on every PR; ADR-0006 rules |
| localStorage is cleared | Medium | Medium | Save codes now; save slots and a backup reminder in 0.13 |
| Licences for packs or tools block an open repo | Medium | Medium | Read licences before buying; keep paid assets out of the public repo if needed |

## Known issues

| Issue | Impact | Workaround or plan |
| --- | --- | --- |
| A plate puzzle can need a quick run when you play alone | Low | By design: the hold time is set from the walk back; rolling helps |
| Keyboard-only auto-aim ignores unprovoked wild beasts | By design | Face the beast or aim with the mouse to start taming ([ADR-0011](docs/adr/0011-subdue-before-tame.md)) |
| Hollowmaw and every boss balanced by bot only | Medium | Human playtest before 1.0 |
| Named villagers have two idle lines each | Low | Allies now have 3–5 lines and banter; villagers next |
| Items given to allies can't be reforged in place | Low | Take the item back, reforge, give it again |
| Player 2 is leashed to 560 units and can't drive the hero or ride | By design (for now) | Loot pickup shipped in 0.10 |
| Choices are one level deep | Low | Branching steps when a quest needs them |
| Generated music is thin | Low | Real audio before 1.0 |
| localStorage can be cleared by the browser | Medium | Use *Copy save code* in the menu |

## How milestones are chosen

1. **Status table first.** The weakest area in [Where things stand](#where-things-stand) gets the next milestone, unless it's blocked.
2. **Blocked means swap.** If the next milestone waits on a decision or an asset, the next unblocked one moves up, and an ADR records why.
3. **One theme per minor version.** Fixes go in patches; new systems wait for a theme.
4. **Every milestone ends playable.** Changelog, docs, the save-compatibility check and the world fingerprint, then a PR into `main` ([ADR-0014](docs/adr/0014-branch-pr-and-pages-from-main.md)).
5. **Ideas go in the backlog**, with value and effort, and get a target milestone only when they're planned.
