# Story and quests

Everything a player reads (the Elder, twelve named villagers, eleven side quests, the Warden echoes and the post-game) lives in [`src/story.js`](../src/story.js). This page is the map of that file and the guide to adding to it. The design behind it is [ADR-0016](adr/0016-data-driven-side-quests.md).

## The story in one paragraph

Five Wardens guarded the land until something beneath it fed on them and turned them. Elder Maren sends you to break the Wardens and take their sigils. Each Warden's **echo** speaks as it falls, and together they point downward. After the ending, Maren admits the ground under Hearthmoor has gone cold. Gideon Hart, an old Warden-hunter, knows where the Wardens were drawn: **Hollowmaw, the Hunger Beneath**. Break it, and Hearthmoor starts calling you *Sigilward*.

```mermaid
flowchart LR
  S0([Stage 0<br/>Seek the Elder]) -->|talk to Maren| S1([Stage 1<br/>The Five Wardens])
  S1 -->|5 sigils, talk to Maren| S2([Stage 2<br/>Quiet, for Now])
  S2 -->|talk to Maren| H1[The Hunger Beneath:<br/>find Gideon]
  H1 --> H2[Defeat Hollowmaw<br/>at its lair]
  H2 --> H3[Return to Maren]
  H3 --> S3([Stage 3<br/>Epilogue])
  S1 -. each Warden .-> E[Echo scene<br/>replayable in the Journal]
```

## The cast

Villages are numbered by generation order, and village 0 is always Hearthmoor. Every world has six villages, but their names change by seed and biome, so story text uses `{v0}` … `{v5}`.

| Village | Villager | Role | Quest |
| --- | --- | --- | --- |
| 0 · Hearthmoor | Elder Maren | Elder | Main story, *The Hunger Beneath* |
| 0 · Hearthmoor | Tamsin Hale | Smith | Ore for the Forge |
| 0 · Hearthmoor | Brother Oswin | Archivist | The Warden Annals |
| 1 | Wren Ashdown | Huntress | The Grey Pack |
| 1 | Hollis Brann | Innkeeper | A Debt in {v3} |
| 2 | Corwin Vale | Alchemist | The Apprentice's Test |
| 2 | Sela Marsh | Fisher | Slime in the Nets |
| 3 | Edda Thorne | Weaver | Red Garrick's Toll |
| 3 | Ilse Varrow | Cartographer | Edges of the Map |
| 4 | Gideon Hart | Old Hunter | (post-game guide) |
| 4 | Nell Briar | Beekeeper | Honey from the Hollows |
| 5 | Rook | Informant | Names on the Board (and Thorne's quest) |
| 5 | Aldric Stone | Mason | Stone for the Wall |

Generic villagers still wander every village. 40% of the time they share a **rumour** that points at one of the named villagers; otherwise they give a gameplay tip.

## The quests

| Quest | Giver | Unlocks | Steps | Reward | Choice |
| --- | --- | --- | --- | --- | --- |
| Ore for the Forge | Tamsin | Story stage 1 | Hand in 6 Iron Ore | 60g, 200 XP | **Blade** (rare weapon, +1) or **Forge** (reforging 25% cheaper for good) |
| The Warden Annals | Oswin | Story stage 1 | Wake 3 shrines → talk → hold 2 sigils → talk | 150g, 320 XP, **+1 skill point** | — |
| The Grey Pack | Wren | — | 8 wolves → talk → hunt **Old Notch** → talk | 120g, 280 XP, 3 Treats | — |
| A Debt in {v3} | Hollis | — | Talk to Edda → talk to Hollis | 220 XP, plus 40g (paid) or 140g (brooch) | **Pay her debt** (costs 100g) or **Take the brooch** |
| Red Garrick's Toll | Edda | *A Debt* done | Hunt **Red Garrick** near the nearest bandit camp → talk | 340 XP, plus the epic **Thorne Brooch** (paid) or 160g (brooch) | Inherits the debt choice |
| The Apprentice's Test | Corwin | — | Hand in a Swiftness Brew and a Frostward Tonic | 100g, 240 XP, 2 draughts, **Healing Draughts need 1 Sunleaf** | — |
| Slime in the Nets | Sela | — | 10 slimes → talk | 90g, 190 XP, herbs | — |
| Edges of the Map | Ilse | — | Explore 12% of the land → talk | 150g, 300 XP, **every shrine marked** | — |
| Honey from the Hollows | Nell | — | Clear 2 dungeons → talk | 200g, 380 XP, 4 draughts, a rare item | — |
| Names on the Board | Rook | — | Finish 3 bounties → talk | 120g, 280 XP, **bounties pay 25% more** | — |
| Stone for the Wall | Aldric | — | Break 3 dens → hand in 4 Iron Ore | 220g, 320 XP, rare armour | — |
| The Hunger Beneath | Maren | Story stage 2 | Talk to Gideon → defeat Hollowmaw → talk to Maren | 600g, 1,200 XP, +1 skill point, epic item | — |

Bold rewards are permanent **perks**, stored as flags:

| Flag | Set by | Effect | Checked in |
| --- | --- | --- | --- |
| `smith` | Ore for the Forge → Forge | Reforging costs 25% less ore and gold | `forgeCost()` |
| `alchemist` | The Apprentice's Test | Healing Draught recipe needs 1 Sunleaf instead of 2 | `recipeNeeds()` |
| `rook` | Names on the Board | Bounty gold × 1.25 | `completeBounty()` |
| `cartographer` | Edges of the Map | Every shrine is added to the map once | `finishSide()` |
| `hunger` | Hollowmaw's death | Ends the post-game fight | `sideCheck()` |

```mermaid
flowchart TD
  subgraph Hearthmoor
    ore[Ore for the Forge]
    annals[The Warden Annals]
  end
  debt[A Debt in v3] -->|choice carries over| toll[Red Garrick's Toll]
  stage1([Story stage 1]) --> ore & annals
  annals -. needs 2 sigils .-> wardens([Wardens])
  hollows[Honey from the Hollows] -. needs dungeons .-> dens([Broken dens])
  wall[Stone for the Wall] -. needs dens .-> dens
  marked[Names on the Board] -. needs bounties .-> boards([Bounty boards])
  stage2([Story stage 2]) --> hunger[The Hunger Beneath]
```

## Your allies' stories (0.6)

Each ally has a personal quest that opens at **loyalty 2** ([GAMEPLAY](GAMEPLAY.md#companions-06)). A gold **!** floats over them when they want to talk. Stand beside them and press E, or use **Talk** in the Party menu (which works for allies who are resting too). Their quests use the same engine with `ally:<key>` as the giver.

| Quest | Ally | Steps | Reward |
| --- | --- | --- | --- |
| The Oath Unbroken | Bran | Clear a dungeon → talk → hunt **Sir Caddoc, the Hollow Knight** near the nearest tomb → talk | Bran wears **Oathkeeper's Plate** (epic armour), +160 loyalty |
| The Long Shot | Isla | 10 bandit archers → talk → hunt **Corvin Blackfeather** near a bandit camp → talk | Isla carries the **Blackfeather Longbow**, +160 loyalty |
| Light for the Lost | Mira | 12 skeletons and 5 shrines awake → talk | Mira wears **Dawnlight Vestments**, 3 draughts, +160 loyalty |
| A Debt of Shadows | Thorne | Talk to Rook → **choice** → (hunt **the Ninth Knife**) → talk | **Pay** (300g): skips the fight, +220 loyalty. **Fight**: Thorne carries the **Ninth Knife**, +160 loyalty |

Thorne's quest is the first to use `skip` on a choice option: paying jumps over the hunt step.

**Travel banter.** Fourteen short exchanges in `BANTER` play as speech bubbles when the party is calm: six between pairs of allies, four between an ally and your pet, and one solo line per ally. Speakers are ally keys or `pet`.

## How talking works

When you press E beside a named villager, the first match wins:

```mermaid
flowchart TD
  T[Talk] --> A{Is any active quest's current step<br/>a talk or hand step at this villager?}
  A -- yes, hand step without the items --> N[Idle line + what you still need]
  A -- yes --> R[Step lines, optional choice → advance]
  A -- no --> B{Does this villager have an unlocked,<br/>unstarted quest?}
  B -- yes --> O[Offer: I'll do it / Not now]
  B -- no --> C{Is their own quest in progress?}
  C -- yes --> M[Idle line + reminder]
  C -- no --> D{Quest done?}
  D -- yes, 60% --> F[Afterword, by choice]
  D -- otherwise --> I[Idle line]
```

Over a villager's head, a gold **!** means they have work for you and a blue **?** means you can hand something in or report back. The Journal button shows how many quests are ready to hand in.

**Esc in a dialogue** skips to the end, but stops at an unanswered choice and counts it as "not now": the step doesn't advance and nothing is taken. Options you can't afford are shown but disabled.

## Hollowmaw

| | |
| --- | --- |
| Lair | Placed per world from its own RNG stream (`seed·43 + 17`) without changing the map: a clear, reachable spot at least 90 tiles from the start, 36 from any village and 42 from any Warden. Crowded seeds fall back to the reachable open tile farthest from every village. Checked on 60 seeds: every world has one |
| Level | Your level + 1, or the area level + 3, whichever is higher |
| Brain | The Warden brain ([AI](AI.md#wardens)); its patterns borrow a move from each Warden it fed on |
| Look | A floating maw with five orbiting sigil-lights; one goes dark per phase |
| Balance | Same bot, same level-13 build: Kharros 47 s, Hollowmaw 64 s, about 1.5× the damage taken. Bot-tested only |

## Adding a quest

1. Pick a giver from `NPCS` (or add one: `id`, `name`, `role`, `vid`, `at`, `look`, `idle`). A new villager's `look` uses the same fields as the `HUM` table in `art.js`.
2. Add an entry to `SIDE`:

```js
{ id: 'lantern', name: 'Lights on the Road', giver: 'aldric', req: { quest: 'wall' },
  offer: ['The road lamps went dark when the dens woke.', 'Bring me three Emberbloom and I’ll light them again.'],
  steps: [
    { type: 'hand', npc: 'aldric', items: { mats: { emberbloom: 3 } }, desc: 'Bring Aldric Stone in {v5} three Emberbloom.',
      lines: ['That’ll burn for a year.'] },
  ],
  reward: { gold: 80, xp: 160 },
  done: ['Every lamp lit. Even the one nobody likes.'] },
```

3. Write every `desc` as an instruction to the player ("Bring…", "Defeat…"); it shows in the tracker and the Journal.
4. A choice goes on a `talk` or `hand` step: `choice: { text, options: [{ key, label, cost?, reply: [] }] }`. Use `byChoice` on the step for different lines, on the quest for different rewards, and `choiceFrom` on a later quest to read an earlier quest's pick.
5. Run `node tools/gen-data-tables.mjs`, then play it: [TESTING](TESTING.md#story-and-quests) has the headless script pattern.

**Rules of thumb:** one quest per villager until all of them have one; no step that needs a single specific den or chest (seeds differ); rewards around 1.5× a bounty of the same effort; and a perk only if it changes how you play.
