# Swapping vector placeholders for sprite art

Every drawable in Sigilward has a key. At startup the game reads `assets/sprites/manifest.json`. Any key listed there is drawn from its sprite sheet, and everything else keeps its vector placeholder. You can switch over one character at a time.

## Manifest format

```json
{
  "sprites": {
    "hero": {
      "src": "hero.png",
      "frameW": 48, "frameH": 48,
      "anchorX": 24, "anchorY": 44,
      "scale": 0.75,
      "pixel": true,
      "dirs": 4,
      "anims": {
        "idle":   { "row": 0,  "frames": 4, "fps": 6 },
        "walk":   { "row": 4,  "frames": 6, "fps": 10 },
        "attack": { "row": 8,  "frames": 4, "fps": 16, "loop": false },
        "hurt":   { "row": 12, "frames": 2, "fps": 10, "loop": false },
        "roll":   { "row": 16, "frames": 4, "fps": 14, "loop": false },
        "ride":   { "row": 20, "frames": 2, "fps": 4 },
        "down":   { "row": 24, "frames": 1, "fps": 1 }
      }
    }
  }
}
```

| Field | Meaning |
| --- | --- |
| `src` | PNG path relative to `assets/sprites/` |
| `frameW`, `frameH` | Size of one frame in pixels |
| `anchorX`, `anchorY` | Pixel in the frame that sits on the ground (usually the feet) |
| `scale` | World units per pixel. 1 world unit ≈ 1 px at zoom 1; a person is about 34 units tall |
| `pixel` | `true` turns off smoothing for crisp pixel art |
| `dirs` | `4`: each animation uses 4 consecutive rows in the order **down, left, right, up**. `1`: one side-view row, mirrored for left (add `"facesLeft": true` if your art faces left) |
| `anims.*.row` | First row of that animation |
| `anims.*.loop` | `false` holds on the last frame |

Animation names the game asks for: `idle`, `walk`, `attack`, `hurt`, `roll` (player), `ride` (a rider on a mount), `down` (knocked-out companion). A missing animation falls back to `idle`.

## Keys

**Characters:** `hero`, `knight`, `ranger`, `cleric`, `rogue`, `bandit`, `banditArcher`, `skeleton`, `elder`, `villager0` to `villager3`

**Wardens (bosses):** `treant`, `wyrm`, `matriarch`, `hydra`, `titan`. These are big: aim for 128–192 px frames. Useful animations are `idle`, `walk` and `attack` (played during wind-ups).

**Creatures and pets:** `slime`, `wolf`, `boar`, `owl`, `lynx`, `scorpion`, `lurker`, `imp`, `golem`

**Mounts:** `horse`, `goat`, `turtle`, `gryphon`. When someone is riding, the mount sprite is drawn first and the rider sprite is drawn on top using its `ride` animation (rider offset per mount is set in `SEAT` in `src/art.js`).

**Props** (one frame is fine, `dirs: 1`): `prop_1` tree, `prop_2` pine, `prop_3` palm, `prop_4` cactus, `prop_5` rock, `prop_6` bush, `prop_7` flowers, `prop_8` dead tree, `prop_9` snowy pine, `prop_10` reeds, `prop_11` brazier, `prop_12` crystals, `prop_13` bones, `prop_14` glowing mushrooms, `prop_15` crate

**Named villagers (0.5):** `npc_tamsin`, `npc_oswin`, `npc_wren`, `npc_hollis`, `npc_corwin`, `npc_sela`, `npc_edda`, `npc_ilse`, `npc_gideon`, `npc_nell`, `npc_rook`, `npc_aldric` (humanoid sheets, like `villager0`). **Pets (0.6):** `toad`, `ram`, `crab`. **Post-game:** `hollowmaw` (about 112 units tall, hovers) and `proj_shadow`.

**Dungeons:** `entrance` (open den entrance), `entrance_sealed` (cleared), `exit` (way up), `trap` (`idle` and `attack` anims)

**Buildings:** `bld_inn`, `bld_stable`, `bld_shop`, `bld_house`, `bld_well`, `bld_board`. Anchor on the bottom-centre of the front wall.

**Dens:** `den_camp`, `den_lair`, `den_bog`, `den_tomb`, `den_ice`, `den_crag`, `den_pit`

**Objects:** `chest`, `chest_open`, `shrine`, `shrine_on`

**Projectiles:** `proj_arrow`, `proj_fire`, `proj_ice`, `proj_holy`, `proj_feather`, `proj_acid` (drawn rotated to the flight direction; art should point right)

**Gathering nodes:** `node_sunleaf`, `node_frostcap`, `node_bogroot`, `node_emberbloom`, `node_ironore` (drawn faded while regrowing)

**Ground tiles:** `tile_deep`, `tile_shallow`, `tile_sand`, `tile_grass`, `tile_forest`, `tile_swamp`, `tile_desert`, `tile_snow`, `tile_rock`, `tile_peak`, `tile_cave` (dungeon floor), `tile_cavewall` (dungeon wall tops). Each frame is stretched to one tile (32 × 24 on screen at zoom 1, because the ground is tilted). Put variations side by side in one row and add `"variants": 4`; the game picks one per tile so the ground doesn't look like a grid. Elevation tinting is applied on top. Roads, the village plaza and cliff faces are still drawn in code.

```json
"tile_grass": { "src": "tiles/grass.png", "frameW": 32, "frameH": 24, "variants": 4, "pixel": true }
```

## Dungeon pieces (0.9)

| Key | Drawn as | Animations used |
| --- | --- | --- |
| `stairs_down` | The way to a dungeon's lower floor | `idle` |
| `gate` | One tile of vault bars | `idle` (shut), `attack` (open) |
| `lever` | A wall lever | `idle`, `attack` (pulled) |
| `plate` | A pressure plate | `idle`, `attack` (pressed) |

## Making sheets with ComfyUI (0.11)

The intended way to make these sheets is to **repaint the game's own pose guides** with a local ComfyUI: [art/README.md](../../art/README.md) and [ADR-0024](../../docs/adr/0024-pose-guides-and-sprite-forge.md). `node tools/pose-guides.mjs <key>` measures each key's frame size and anchor from the vector art and writes a guide for every frame; the comfyui-sprites skill's `guide_sheets.py` paints and builds the sheet and writes its manifest entry, so you never type one by hand.

The **Sprite Workshop** (F9 in the game) shows any sheet in the live world, tunes `anchorX`, `anchorY`, `scale` and each animation's `fps` while you watch, touches up pixels, repaints a single frame with ComfyUI, and saves the PNG and entry into the repo. **Bake from vector** turns any key's vector art into a working sheet in a second, which is handy for testing the sprite path.

### Fields added in 0.11

| Field | Meaning |
| --- | --- |
| `swap` | Hero only. `{ "base": { "cape": "#b8343a", … }, "colours": { "cape": ["#74483b", "#b8343a"], … } }`: the sheet's colours for each part the Wardrobe can recolour. Each colour keeps its distance in lightness and saturation from the part's base colour. `guide_sheets.py build` finds them by checking which pixels the vector art draws as that part |
| `sigil` | Hero only. `{ "size": 8.75, "at": { "walk": [[x, y], …], … } }`: the middle of the cape in each back-view (up) frame, in frame pixels, and the sigil's size. The player's sigil is stamped there. Written by the pose guides |

## Art styles and tools (0.8)

Sheets show only in the **Sprites** art style. Press **V** to cycle Classic, Polished and Sprites; the game picks Sprites by itself when the manifest lists sheets and no style was saved. Any key without a sheet draws in Polished vector, so a half-finished set still looks consistent.

| Tool | What it does |
| --- | --- |
| Sprite Workshop (F9, 0.11) | In the game: live preview and tuning, pixel touch-up, one-frame ComfyUI repaint, save to the repo |
| `node tools/pose-guides.mjs` (0.11) | Pose guides and a vector-baked sheet per key, for ComfyUI |
| [`tools/sprite-studio.html`](../../tools/sprite-studio.html) | For images made elsewhere. Background removal, baseline alignment, even scaling, palette reduction, 1 px outline, 4-direction preview; exports the PNG and its manifest entry. Kinds: `char` (4 directions), `side` (left/right, mirrored), `tile` (variants in a row), `single` (a building or prop) |
| `node tools/lint-sprites.mjs` | Checks each entry: file exists, PNG size matches `frame × columns/rows`, every animation row is in range, anchor inside the frame. Errors exit 1; unknown keys or animation names, odd tile ratios and missing walk cycles are warnings |

For the art slice, the exact sheets, prompts and Studio settings are in [docs/art/SLICE.md](../../docs/art/SLICE.md).

## Tips for AI-generated sheets

- Ask for a fixed grid ("4 columns × 4 rows, 48×48 px cells, transparent background, character centred, feet on the bottom 4 px").
- Keep the light from the top-left so it matches the vector shading.
- Characters read best at 32–48 px tall; creatures can go up to 64 px.

## Co-op markers (0.7)

The engine draws the gold P1 and cyan P2 ground rings and tags over whoever a player drives, so sprites need no extra palettes or tinted copies for co-op ([ADR-0020](../../docs/adr/0020-art-direction-slice.md)).
