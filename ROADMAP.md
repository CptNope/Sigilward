# Roadmap

This is the plan, not a promise. Milestones are themed content updates, as the changelog explains. Each one ends with a playable build, a changelog entry and a tagged release.

## Where things stand

| Area | State | Notes |
| --- | --- | --- |
| World generation | ✅ Solid | Seeded, about 160 ms; layout is stable across versions ([ADR-0006](docs/adr/0006-separate-rng-streams.md)) |
| Combat core | ✅ Solid | Balance was tested by a bot, not yet by people |
| Party (allies, pets, mounts) | ✅ Solid | Companion pathing is simple steering; can get stuck on long cliff walls |
| Story | 🟡 Thin | One NPC, about 15 lines of dialogue, one ending |
| Bosses | ✅ Five Wardens, seven Den Lords | No unique arenas or music per boss yet |
| Dungeons | ✅ One per den (34 per world) | Generated rooms, traps and a rune ward; no lever puzzles yet |
| Art | 🟡 Placeholder | Every key can take a sprite; no sprites made yet |
| Audio | 🟡 Placeholder | Synth SFX and generated music |
| Saves | ✅ Versioned, with backup codes | localStorage plus copy/paste save codes; no cloud sync |
| Tests | 🔴 Mostly manual | Scripted headless playtests run per release; `tools/world-fingerprint.mjs` guards world stability; nothing runs in CI yet |
| Accessibility | 🟡 Partial | Keyboard, pad and touch work; no remapping, colour-blind mode or text scaling |

## Milestones

```mermaid
gantt
  title Sigilward milestones (relative order; dates are targets)
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section Shipped
  0.1 First playable            :done, m1, 2026-12-10, 1d
  0.2 Wardens and Bonds         :done, m2, 2026-12-11, 1d
  0.3 Hearth and Horizon        :done, m3, 2026-12-11, 1d
  0.4 Deep Places (dungeons)    :done, m4, 2026-12-11, 1d
  section Next
  0.5 First Light (sprite pass) :active, m5, 2026-12-14, 21d
  0.6 Voices (story and NPCs)   :m6, after m5, 21d
  0.7 Kinship (party depth)     :m7, after m6, 14d
  section Release
  0.8 Polish and accessibility  :m8, after m7, 14d
  0.9 Content lock and balance  :m9, after m8, 14d
  1.0 Release                   :milestone, m10, after m9, 0d
```

### ✅ 0.4 Deep Places: dungeons (shipped)

| Planned | Shipped as |
| --- | --- |
| Dungeon generator | ✅ Rooms joined by a minimum spanning tree plus loops, 3-wide corridors, themed clutter; seeded per den |
| Scene switching | ✅ A world-shaped object swapped into `G.world` ([ADR-0015](docs/adr/0015-dungeon-scene-swap.md)) |
| Mini-bosses | ✅ Seven Den Lords on the Warden brain |
| Traps and puzzles | ✅ Spike traps and a rune ward (clear the brood to break it). ⏭ Lever doors and pressure plates moved to the backlog |
| Mounts | ✅ Wait outside; whistle disabled underground |
| Save | ✅ `delved` per den; saving underground stores the surface position |
| *(bonus)* Save backup | ✅ Copy and load save codes from the menu |

### 0.5 First Light: sprite pass

| Item | Detail |
| --- | --- |
| Hero, 4 allies, 4 pets, 4 mounts | 4-direction sheets: idle, walk, attack, hurt; plus a `ride` animation for riders |
| Ground tiles | 10 biome tiles × 4 variants via `tile_*` keys |
| Props and buildings | Trees, rocks, the 5 village buildings |
| Pipeline | A sheet linter in `tools/` that checks frame sizes and anchors against the manifest |
| Fallback | Vector art stays for any key without a sprite |

### 0.6 Voices: story and NPCs

| Item | Detail |
| --- | --- |
| Named villagers | 2–3 per village with dialogue trees and side quests |
| Quest chains | Multi-step quests with item hand-ins and choices |
| Warden lore | A short scene after each Warden falls |
| Post-game | A sixth threat that appears after the ending |
| Dialogue data | Move story text into its own `src/story.js` |

### 0.7 Kinship: party depth

| Item | Detail |
| --- | --- |
| Ally gear | Each ally gets a weapon and armour slot |
| Ally loyalty | Loyalty grows from travel and fights and unlocks a second skill |
| More pets | One tameable per biome (fen, peak, coast) |
| Mount upgrades | Saddles and barding; mount stamina |
| Tactics | Per-companion orders (focus target, defend, healer priority) |

### 0.8–1.0 Polish, accessibility, release

| Item | Detail |
| --- | --- |
| Key remapping | Settings panel; stored per browser |
| Accessibility | Colour-blind telegraph palette, text scaling, reduced shake and flash, a toggle for held attack |
| PWA | Manifest and service worker for offline play and install (on GitHub Pages; artifact hosts block service workers) |
| Automated tests | Headless smoke tests in `tools/` that run on every PR via GitHub Actions |
| Performance | Cache cliff faces and ground per chunk into offscreen canvases |
| Content lock | Final balance pass with human playtesters |

## Value vs effort

```mermaid
quadrantChart
  title Backlog triage
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  quadrant-1 Plan carefully
  quadrant-2 Do next
  quadrant-3 Fill-ins
  quadrant-4 Reconsider
  Dungeon puzzles: [0.5, 0.6]
  Key remapping: [0.35, 0.55]
  PWA install: [0.3, 0.7]
  Smoke tests in CI: [0.4, 0.8]
  Chunked ground cache: [0.6, 0.42]
  Sprite pass: [0.85, 0.85]
  Villager quests: [0.6, 0.72]
  Ally gear: [0.45, 0.45]
  Fishing: [0.4, 0.25]
  Housing: [0.8, 0.3]
  Online co-op: [0.88, 0.38]
```

## Backlog

| Idea | Value | Effort | Notes |
| --- | --- | --- | --- |
| Automated smoke tests in CI | High | Low-med | Port the headless playtests into `tools/` and run them with GitHub Actions |
| PWA install and offline play | High | Low | Works on Pages only |
| Lever doors and pressure-plate puzzles | Med | Med | Deferred from 0.4; dungeon rooms are ready for them |
| Dungeon variety | Med | Med | Multi-floor dungeons, themed tile palettes per den type, secret rooms |
| Chunked ground rendering | Med | Med | Draw 16×16-tile chunks into offscreen canvases; redraw on zoom |
| Better companion pathing | Med | Med | A* over the tile grid with cliff rules, used only when steering fails |
| Per-Warden music themes | Med | Low | New moods in `audio.js` |
| Fishing | Low | Low-med | A coast activity; ties into alchemy |
| Player housing | Low | High | Probably not |
| Online co-op | Low | Very high | Out of scope for a static site |

## Known issues

| Issue | Impact | Workaround or plan |
| --- | --- | --- |
| Companions can get stuck behind long cliff walls | Low | They teleport to you beyond 640 units; A* pathing is in the backlog |
| Keyboard-only auto-aim ignores unprovoked wild beasts | By design | Face the beast or aim with the mouse to start taming ([ADR-0011](docs/adr/0011-subdue-before-tame.md)) |
| Generated music is thin | Low | Real tracks in the 0.5 to 0.8 window |
| Boss fights balanced by bot only | Medium | Human playtest pass planned for 0.9 |
| localStorage can be cleared by the browser | Medium | Use *Copy save code* in the menu to keep a backup |
| Fonts come from Google Fonts | Low | Self-host them in 0.8 for offline play |
