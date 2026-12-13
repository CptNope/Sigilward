# Testing

From 0.10, every pull request runs two scripts in GitHub Actions ([ADR-0023](adr/0023-settings-offline-and-ci.md)). Deeper checks (controllers, co-op, quests, balance, save compatibility) are still scripted headless playtests run by hand before a release. This page documents both.

## CI: `npm test`

```bash
npm install            # Playwright, for the smoke test only
npm run check          # about 2 s, no browser
npm run smoke          # about 12 s, headless Chromium (CHROME_PATH=... to use an installed Chrome)
```

| `tools/check.mjs` step | Fails when |
| --- | --- |
| JavaScript parses | Any `src/*.js`, `sw.js` or `tools/*.mjs` has a syntax error |
| World fingerprint | Generation output differs from `tools/fingerprint.expected.txt` (refresh it only for a deliberate change, see [ADR-0006](adr/0006-separate-rng-streams.md)) |
| `DATA-TABLES.md` current | `data.js` changed without `node tools/gen-data-tables.mjs` |
| Sprite manifest | `tools/lint-sprites.mjs` finds an error |
| Dungeon invariants | Over 144 floors: no path to the deepest room; a barred vault reachable, or unreachable when open; floor 1 of 2 with a lord or without stairs |
| Offline shell | `sw.js` caches a missing file, misses a module or font, or the page loads anything from another origin |

| `tools/smoke.mjs` step | Checks |
| --- | --- |
| Title, new game (seed 42) | 6 villages, 34 dens |
| Walk and fight | The hero moves; slash and roll don't error |
| Every panel, Settings tabs | Each opens; a setting is saved |
| Art styles | V cycles all three |
| Dungeon | A two-floor dungeon goes down to the lord |
| Wardrobe (0.11) | A cape colour and a mirrored sigil stick, and the crest shows |
| Sprite Workshop (0.11) | F9 bakes the hero into the world, an edit and undo work, F9 closes and restores the art style |
| Pose guides (0.11) | Hero, wolf and treant guides draw with the expected frame counts |
| Save and continue | Gold and the Wardrobe look survive a reload |
| Controller through the menus (0.12) | A virtual gamepad starts a journey from the title, opens the menu with Start, moves the highlight, opens panels with A, switches panels with LT/RT and tabs with RB, closes with B, finds travel buttons on the map, paints the sigil, picks a dialogue choice with the D-pad and A, rises from the death screen and closes the Sprite Workshop |
| Phone viewport | Touch controls show |
| Throughout | No page error and no console error |

The rest of this page covers the manual checks.

```mermaid
flowchart LR
  C[Change] --> W{touches world.js?}
  W -- yes --> FP[World fingerprint check]
  W -- no --> S
  FP --> S{touches the save?}
  S -- yes --> SV[Save compatibility check]
  S -- no --> P
  SV --> P[Playtest checklist<br/>headless or by hand]
  P --> B{changes combat numbers?}
  B -- yes --> BOT[Balance bot]
  B -- no --> D[Docs and changelog]
  BOT --> D
  D --> PR[Open PR]
```

## Dev handles

`main.js` exposes two globals for testing from the console or a headless browser:

| Handle | Is | Example |
| --- | --- | --- |
| `window.__G` | The live state object | `__G.player.gold = 999` |
| `window.__Game` | The `game.js` module | `__Game.recruit('mira')`, `__Game.makeEnemy('golem', x, y, 5)` |
| `__G.renderMs` (0.8) | Smoothed milliseconds spent in `render()` | Compare art styles on the same scene |

### Profiling the art styles (0.8)

Set the style before the page loads, so every run starts the same way, then read `__G.renderMs` after a few seconds:

```js
// Playwright init script
localStorage.setItem('sigilward.settings.v1', JSON.stringify({ art: 'polished' }));
```

To find which part of Polished costs what, import `art.js` in the console and switch parts off: `ART.noOutline`, `ART.noTiles`, `ART.noBld`. Measured at 0.8.0 in headless Chrome at the village: Classic 1.7–2.2 ms, Polished 4.0 ms, Polished on a 390×844 phone viewport 6.3 ms.

### Dungeons (0.9)

| Check | How |
| --- | --- |
| Generator | In Node, `genDungeon(seed, den, lvl, depth, floors)` for 4 seeds × 40 dens: count vaults, secrets and hazards, and `findPath()` from the entrance to the deepest room on every floor |
| First floors unchanged | Generate the same dens with `main`'s `world.js` (`git archive main src`) and compare rooms, traps, boss room and entry |
| In game | `__Game.enterDungeon(den)`, then `__Game.doInteract({ type: 'ascend', kind: 'down' })` for floor 2; teleport onto plates, levers, poison, ice and crumbling tiles and read `__G.world.vault`, `haz`, `cracks` |
| Pathing | Put an ally in each room in turn (not the vault) with the hero at the entrance; `__G.pathCount` counts searches, `__G.pathMs` and `__G.pathMax` time them |

Older scripts that walk to a Den Lord must go down a floor first in tombs, slime pits and golem cairns.

**Known flaky:** the quest regression (v5b) teleports onto Red Garrick and Old Notch and strikes 40 times. It can fail when a level-up mid-fight resets the 99,999 test health, or when a strike can't land across a cliff edge. Reapply the health on every strike, and rerun before suspecting the game. 0.9 made no path searches during it.

### Sprite tools (0.8)

| Check | How |
| --- | --- |
| Manifest is valid | `node tools/lint-sprites.mjs`: exits 0 when clean, 1 with a list of errors |
| Studio works | Open `tools/sprite-studio.html` over a local server, load a synthetic sheet (coloured blobs on #FF00FF), export; `window.__studio` exposes the last result for headless checks |
| Sheets show in game | Add the sheet, reload: the style switches to Sprites by itself unless one was saved; V cycles Classic, Polished, Sprites with no console errors |


## World fingerprint check

`tools/world-fingerprint.mjs` hashes every placed feature for a few seeds. Run it on `main` and on your branch, then compare:

```bash
git stash; node tools/world-fingerprint.mjs > /tmp/before.txt; git stash pop
node tools/world-fingerprint.mjs > /tmp/after.txt
diff <(grep frozen /tmp/before.txt) <(grep frozen /tmp/after.txt) && echo "worlds unchanged"
```

| Line | Must match? | Covers |
| --- | --- | --- |
| `frozen terrain` | Yes | Every tile's biome and level |
| `frozen villages`, `dens`, `shrines`, `chests` | Yes | Positions and types; saves refer to these ids |
| `added props` | No | Later features (Warden arenas) clear props |
| `added wardens`, `nodes` | Only for unchanged features | Changes if you edit that feature |

Verified: the `frozen` lines for seeds 1 and 42 are identical between 0.1.0 and 0.3.1.

## Save compatibility check

1. Check out the previous release, start seed `42`, make some progress (buy a mount, recruit, tame, clear a den), and save.
2. Copy the save: `copy(localStorage.getItem('sigilward.save.v1'))` (use `kinbound.save.v1` for 0.3.0 and earlier).
3. On the new build, paste it back with `localStorage.setItem(KEY, '<json>')`, reload, and press **Continue**.
4. Check that the level, gold, party, mounts, cleared dens, story stage and talents match.

## Headless playtests

Each release was driven with Playwright and Chrome. The shape of a scenario:

```python
from playwright.async_api import async_playwright
async with async_playwright() as p:
    b = await p.chromium.launch()
    pg = await b.new_page(viewport={'width': 1280, 'height': 760})
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.goto('http://localhost:8000/index.html')
    await pg.fill('#seed', '42'); await pg.click('#newgame')
    await pg.evaluate("() => { __G.player.gold = 2000; __Game.buyMount('horse'); }")
    await pg.keyboard.press('KeyR')            # whistle the horse
    await pg.wait_for_timeout(2500)
    assert await pg.evaluate("() => __G.player.riding") == 'horse'
    await pg.screenshot(path='ride.png')
    assert not errors
```

Scenarios that were run:

| Scenario | Checks | Release |
| --- | --- | --- |
| New game, walk, attack, bolt, whirl | No errors; HUD updates | 0.1 |
| Buy horse, whistle, ride, allies mount up | `riding`; allies drawn mounted | 0.1 |
| Spawn mixed foes, fight, die, respawn | Death panel; respawn; 10% gold loss | 0.1 |
| Tame: provoke, subdue, E with a Treat | Pet added and spawned | 0.1–0.3 |
| Goat on peaks, turtle at sea, gryphon over water | Movement caps, companions follow | 0.1–0.2 |
| Den in Engage mode | Den destroyed; quest progress | 0.1 |
| Elder dialogue (intro, ending) | Story stages 0 → 1 → 2 | 0.2 |
| All five Wardens | Every pattern runs without errors; phases; reward; gryphon | 0.2 |
| Talents learn and reset | Ranks, point spend, stat recalculation | 0.2 |
| Bounty board, accept three, finish a wanted target | Payout, list updates | 0.3 |
| Gather, brew, reforge, drink an elixir | Materials, elixirs, +n gear, buff bar | 0.3 |
| Each weather type | Overlay draws; no errors | 0.3 |
| Tile texture override with a test sheet | Variants applied | 0.3 |
| Old save under the old key | Migration, Continue works | 0.3.1 |
| Phone viewport (390×844 and 844×390, touch) | Layout, touch buttons, Skills panel | 0.1–0.3 |
| Break a den, descend, clear the brood, ward breaks, kill the Den Lord, open the hoard, climb out | Scene swap both ways, `delved`, quest, string chest id | 0.4 |
| Enter all seven dungeon types and let each Den Lord fight | Every pattern runs; no errors | 0.4 |
| Save underground, reload | Position is outside the den | 0.4 |
| Die underground | Respawn on the surface | 0.4 |
| Whistle or fast travel underground | Both refused with a message | 0.4 |
| Copy a save code, clear storage, load the code | Progress restored | 0.4 |
| 0.3.1 save in 0.4 | Loads; fingerprint identical | 0.4 |
| Every side quest, offer to reward | Steps, choices, perks, rewards | 0.5 |
| Esc at a choice; unaffordable option | Nothing advances or is taken; option disabled | 0.5 |
| Break a Warden | Echo dialogue opens after the banner; replayable in the Journal | 0.5 |
| Finished 0.4.0 save in 0.5 | Post-game offered; five echoes in the Journal | 0.5 |
| Hollowmaw vs Kharros, same bot and build | 64 s vs 47 s; about 1.5× damage taken | 0.5 |
| Phone viewport, touch | Menu row clears the health panel; Journal button; dialogue choices tappable | 0.5 |
| Kill foes with allies along | Loyalty rises; level 2 shows a **!** over the ally and the E prompt | 0.6 |
| Each ally quest, start to reward | Ally item equipped on the ally; loyalty reward; Thorne's *pay* skips the hunt | 0.6 |
| Fights with loyalty-3 allies and each bond-3 new pet | Intercept, Pinning Shot, Second Wind, Fan of Knives, Tongue Snare, Battering Charge, Shell Guard all fire | 0.6 |
| Give and take back ally gear; buy saddle and barding | Ally and mount stats change at once | 0.6 |
| Calm travel with two allies | A banter exchange plays as bubbles | 0.6 |
| 0.5.0, 0.4.0, 0.3.1 saves in 0.6 | Load; party progression empty; quests intact | 0.6 |
| C through hero → allies → pet → hero | Ability bar relabels; hero follows and fights on AI; the driven body moves and attacks | 0.7 |
| Driven ally goes down | Control returns to the hero | 0.7 |
| Fake second pad presses Start | Player 2 joins on an ally; stick, A, X and RB work; leash holds at 560; Back leaves without opening the Map | 0.7 |
| Player 1 switches while player 2 holds a body | Player 1 skips it | 0.7 |
| Save and load during co-op | Player 1 back on the hero; player 2 stays joined and picks a body | 0.7 |
| As an ally: talk to a villager, enter a dungeon; hero dies on AI | Works from the ally's position; death screen as usual | 0.7 |
| Phone: Swap button; menu rows | Switches; frames and toasts clear of the buttons | 0.7 |

## Story and quests

`npcAlert(id)`, `talkNpc(id)`, `startSide(id)`, `sideCheck()`, `journal()` and `questMarks()` are exported on `window.__Game`, and quest state is on `__G.side`. The 0.5 playtest drives every quest the way a player would:

1. Move the player next to a villager (`G.ents.find(e => e.npc === 'tamsin')`), press E, and read `#dlgtext`.
2. When `#dlgchoices` is visible, press `Digit1`/`Digit2`, or Esc to back out.
3. Set counters directly for the slow parts (`G.side.pack.n = 8`, `G.stats.bounties += 3`, fog for exploration), but fight hunt targets and bosses for real.

Checked in 0.5: every quest from offer to reward; decline and re-offer; a hand-in without the items; a choice you can't afford (disabled); Esc at a choice (nothing advances, nothing is taken); save and reload mid-quest; a choice carried into a later quest (the Thorne Brooch); every perk's effect; a Warden echo appearing after the kill; the full post-game from the Elder's hook to stage 3.

## Controllers in headless tests (0.7)

Playwright can't plug in a gamepad, so the co-op tests stub `navigator.getGamepads` with an init script and press buttons on fake pads:

```js
// added with context.addInitScript before the page loads
window.__pads = [null, null];
window.mkPad = (i) => { window.__pads[i] = { index: i, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; };
window.btn = (i, b, on) => { window.__pads[i].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
window.stick = (i, x, y) => { window.__pads[i].axes[0] = x; window.__pads[i].axes[1] = y; };
navigator.getGamepads = () => window.__pads;
```

Then `mkPad(0); btn(0, 9, true)` presses Start on a controller player 1 hasn't used, which joins player 2.

## Balance bot

Used for the 0.3 Warden tuning ([GAMEPLAY](GAMEPLAY.md#balance-notes)). It is injected into the page and runs every 70 ms:

```mermaid
flowchart TD
  T[tick] --> D{inside a foe marker with under 0.55 s left,<br/>or a projectile within 60?}
  D -- yes --> R[move away + roll]
  D -- no --> H{HP under 40% and a draught left?}
  H -- yes --> F[drink]
  H -- no --> B{boss burrowed?}
  B -- yes --> W[wait]
  B -- no --> M[close to 62 · slash under 95 ·<br/>whirl when close · bolt at 95–300]
```

It reports boss health, player health, potions used, deaths and companion status every 5 s.

## Playtest checklist

Run before every PR that changes gameplay, UI or rendering. Check the browser console for errors throughout.

- [ ] Title loads; **New journey** with seed `42` starts in Hearthmoor
- [ ] Move, slash combo, Firebolt, Whirlwind, roll, draught
- [ ] Talk to the Elder; dialogue advances and closes
- [ ] Buy a horse; whistle; ride; gallop; allies ride along
- [ ] Recruit an ally; orders 1 / 2 / 3 behave
- [ ] Provoke and tame a beast
- [ ] Take a bounty; gather a node; brew at the market
- [ ] Open Pack, Party, Skills, Map; travel to an awakened shrine
- [ ] Night falls (or set `__G.clock = 0.95`); lights and spawns look right
- [ ] Phone size (390×844) with `?touch`: buttons work, panels fit
- [ ] Break a den, descend, and climb back out
- [ ] Talk to a villager with a **!**, accept, and see the quest in the tracker and Journal (O)
- [ ] Make a choice in dialogue; check the Journal records it
- [ ] Give an ally a weapon from the Party menu, switch their stance, and buy a saddle at a stable
- [ ] Press C to play as an ally, then switch back
- [ ] With a second controller: press Start, play a fight together, press Back
- [ ] Menu → *Copy save code*, then *Load from code* restores it
- [ ] Reload and **Continue**: progress intact
