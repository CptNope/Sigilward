# Save format

Sigilward saves one JSON object to `localStorage` under `sigilward.save.v1` ([ADR-0007](adr/0007-localstorage-saves-and-migration.md)). The world isn't stored: it is regenerated from `seed`, and the save overlays what changed. A typical save is about 18 KB, most of it fog of war.

## Lifecycle

```mermaid
sequenceDiagram
  participant P as Player
  participant G as game.js
  participant LS as localStorage
  P->>G: New journey (seed)
  G->>G: newGame(seed): generate world, fresh party
  loop every 40 s, and on key events
    G->>LS: saveGame() → JSON
  end
  P->>G: Continue
  G->>LS: migrateSave(), then read
  G->>G: newGame(d.seed), then overlay player, party, sets, quests
  G->>G: syncParty() rebuilds companion entities
```

**Not in the save:** settings. They live under their own key, `sigilward.settings.v1`, owned by `src/settings.js`, so loading a save or a save code never changes your settings, and clearing a save keeps them. 0.8 stored only `art`; 0.10 adds the rest, each validated against its default on load:

```json
{ "art": "polished", "textScale": 1.15, "shake": 0.5, "flash": false, "cbTelegraph": true, "holdAttack": true,
  "captions": true, "p2keys": true, "keys": { "attack": ["KeyU"] }, "pad": { "attack": [3] }, "pad2": {}, "p2kb": {} }
```

**Saved on:** autosave every 40 s; buying a mount; recruiting; taming; opening a chest; destroying a den; resting at an inn or shrine; finishing a bounty or breaking a Warden; finishing the story; accepting a bounty; tab hidden or page closed; "Save now" in the menu.

## Schema (v1)

```mermaid
erDiagram
  SAVE ||--|| PLAYER : player
  SAVE ||--|| PARTY : party
  SAVE ||--o{ DEN_HP : dens
  SAVE ||--o{ BOUNTY : bounties
  SAVE ||--|| STORY : story
  PLAYER ||--o{ ITEM : bag
  PLAYER ||--o| ITEM : "gear.weapon / armor / charm"
  PARTY ||--o{ PET : pets
  SAVE {
    object side
    object flags
    string[] lore
    object stats
    int[] delved
    int v
    int seed
    float clock
    int day
    string cmd
    int[] cleared
    int[] opened
    int[] shrines
    int[] villages
    int[] seenDens
    int[] seenShrines
    string fog
    object quests
    object respawn
    object talents
    int tp
    string[] wardens
    object harvested
    string[] bountyTaken
    object buffs
  }
  PLAYER {
    float x
    float y
    int lv
    int xp
    int hp
    float mp
    int gold
    int potions
    int treats
    string riding
    object mats
    object elix
  }
  ITEM {
    int id
    string slot
    string name
    int lvl
    int rar
    int atk
    int def
    int hp
    int mp
    int spd
    int value
    int plus
  }
  PARTY {
    string[] mounts
    string activeMount
    object mountHp
    float mountCd
    string[] allies
    string[] active
    int activePet
  }
  PET {
    string key
    string name
    int bond
  }
  BOUNTY {
    string id
    string type
    int vid
    int n
    int goal
    object reward
  }
  STORY {
    int stage
  }
  DEN_HP {
    int id
    int hp
  }
```

| Field | Type | Since | Notes |
| --- | --- | --- | --- |
| `v` | number | 0.1 | Schema version, currently `1` |
| `seed` | number | 0.1 | Regenerates the world |
| `clock`, `day` | number | 0.1 | 0–1 time of day, day counter |
| `cmd` | string | 0.1 | Party order: follow, engage, hold |
| `player` | object | 0.1 | Position, level, XP, HP, MP, gold, potions, Treats, gear, bag, riding |
| `player.mats`, `player.elix` | object | 0.3 | Materials and elixirs, keyed by id |
| `party` | object | 0.1 | Mounts, active mount, mount HP, cooldown, pets, active pet, allies, active allies |
| `party.pets[].bond` | number | 0.2 | Bond XP |
| `cleared`, `opened`, `shrines`, `villages`, `seenDens`, `seenShrines` | number[] | 0.1 | Ids into the world's lists |
| `dens` | `[id, hp][]` | 0.1 | Partly damaged dens |
| `quests` | object | 0.1 | `{ id: { n, done } }` |
| `respawn` | object | 0.1 | `{ x, y, name }` |
| `fog` | string | 0.1 | 102,400 tiles bit-packed into 12,800 bytes, base64 |
| `story` | object | 0.2 | `{ stage: 0 / 1 / 2 }` |
| `talents`, `tp` | object, number | 0.2 | Ranks by id, unspent points |
| `wardens` | string[] | 0.2 | Broken Warden ids |
| `harvested` | object | 0.3 | `{ nodeId: day }` |
| `bounties`, `bountyTaken` | array, string[] | 0.3 | Active jobs with progress; ids already taken today |
| `buffs` | object | 0.3 | Remaining elixir seconds (might, ward, swift) |
| `delved` | number[] | 0.4 | Den ids whose dungeon is cleared |
| `side` | object | 0.5 | Side quest state by id: `{ s, n, base, choice, x, y, killed, done, t }`. Unknown ids are dropped on load |
| `flags` | object | 0.5 | Perks and world flags from quests ([STORY](STORY.md#the-quests)) |
| `lore` | string[] | 0.5 | Echoes heard. On load, every broken Warden is added, so pre-0.5 saves can replay them |
| `stats` | object | 0.5 | `{ bounties, banter }`: bounties completed (read by *Names on the Board*) and banter already heard this cycle (0.6) |
| `party.loyalty` | object | 0.6 | Loyalty XP per ally key |
| `party.allyGear` | object | 0.6 | `{ ally: { weapon, armor } }`, full item objects (they leave your pack) |
| `party.stance` | object | 0.6 | `balanced`, `focus` or `guard` per ally (missing means `balanced`) |
| `party.mountUp` | object | 0.6 | `{ mount: { saddle: 0–3, barding: 0–3 } }` |
| `opened` (strings) | string[] | 0.4 | Dungeon hoard chests use string ids (`d24-hoard`) alongside numeric overworld ids |

## Saving underground

Saving inside a dungeon writes your **surface position** (just south of the den), the surface fog and the surface den health, and drops `riding`. Reloading always puts you outside. The dungeon regenerates identically from the seed, but its brood respawns, because progress below ground is only recorded once the Den Lord falls (`delved`).

From 0.9 the same holds for floors, bars, levers and cracked walls: they reset when you leave. Two things do persist, through existing fields:

| What | Where | Example |
| --- | --- | --- |
| A looted vault or secret chest | `opened` | `d14-f1-vault`, `d14-f2-secret` |
| Secret walls broken, secret chests opened (counters) | `stats.secrets`, `stats.secretChests` | `{ "bounties": 3, "secrets": 2, "secretChests": 2 }` |

A `delved` den can be entered again: there's no Den Lord, and a way out stands where it fell.

## The Wardrobe look (0.11)

`look` holds the player's colours and sigil. Every field is optional; a save without `look` (anything before 0.11) loads with the hero's original colours.

```json
"look": { "tunic": "#8a3d2f", "cape": "#2f5a94", "hair": "#e8c060", "sigil": "0000000…(256 digits)" }
```

| Field | Values | Checked on load |
| --- | --- | --- |
| `tunic`, `cape`, `hair`, `skin`, `trim`, `pants` | `#rrggbb` | Anything else is dropped |
| `sigil` | 256 digits, row by row, 16 × 16: `0` clear, `1`–`8` the sigil colours | Wrong length or characters: no sigil |

## Save codes

*Copy save code* in the menu produces `SIGILWARD1:` followed by the base64 of the save JSON. *Load from code* accepts that, plain base64, or raw JSON, checks `v === 1` and that `seed` and `player` are present, writes it to `localStorage` and loads it.

## Compatibility rules

| Rule | Why |
| --- | --- |
| Only **add** fields, with defaults on load (`d.mats \|\| {}`) | Older saves stay valid |
| Never reuse or reorder ids in world lists | Ids in `cleared` and `opened` must keep pointing at the same den or chest ([ADR-0006](adr/0006-separate-rng-streams.md)) |
| Back-fill derived values | 0.2 gave old saves `tp = level − 1` |
| Bump `v` only when a field changes meaning | Then write a `v1 → v2` converter in `loadGame` |
| Keep old keys in `OLD_SAVE_KEYS` | The rename migration ([ADR-0013](adr/0013-rename-to-sigilward.md)) |

## Compatibility matrix

| Save from | Loads in 0.2 | 0.3 | 0.3.1 | Notes |
| --- | --- | --- | --- | --- |
| 0.1.0 | ✅ tested | ☑️ by design | ☑️ by design | Talent points back-filled; Wardens and nodes appear in the same world |
| 0.2.0 | — | ✅ tested | ✅ tested (via key migration) | Materials and bounties start empty |
| 0.3.0 | — | — | ☑️ by design | Key copied from `kinbound.save.v1` |
| 0.3.1 → 0.4.0 | | | ✅ tested | `delved` starts empty; level, story, materials and cleared dens intact |
| 0.3.1 → 0.5.0 | | | ✅ tested | No side quests; the Thornback echo is replayable |
| 0.4.0 → 0.5.0 | | | ✅ tested | Save captured from the 0.4.0 release with the story finished: offered the post-game at once, all five echoes replayable |
| 0.5.0 → 0.6.0 | | | ✅ tested | Save from the 0.5.0 release with allies, a mount, a pet and a quest in progress: loyalty, gear and upgrades start empty, the quest continues |
| 0.4.0, 0.3.1 → 0.6.0 | | | ✅ tested | Load with empty party progression |
| 0.5.0, 0.4.0, 0.3.1 → 0.7.0 | | | ✅ tested | No new fields. Who controls what isn't saved: loading gives player 1 the hero |
| 0.10.0 → 0.11.0 | | | ✅ tested | Save made on the 0.10.0 build: gold and level intact, the hero keeps the original colours, no crest; `look` is written on the next save |

✅ tested means a save captured from that version was loaded in the newer build and checked (level, story, party, cleared dens). ☑️ by design means the change only added fields with defaults, but it wasn't loaded directly. See [TESTING](TESTING.md#save-compatibility-check).
