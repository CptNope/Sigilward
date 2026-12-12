# The First Light art slice

The sprite pass starts by making the same small set of art in two styles and judging them in the game ([ADR-0020](../adr/0020-art-direction-slice.md)):

| Style | Who makes it | How to see it |
| --- | --- | --- |
| **D · Polished vector** | Built into the game (0.8) | Press **V** until it says *Polished vector* |
| **B · AI-assisted sprites** | Jeremy generates; the [Sprite Studio](../../tools/sprite-studio.html) cuts and cleans them | Add the sheets, then press **V** until it says *Sprites* |

## B the new way: repaint the pose guides (0.11)

Since 0.11 the B half doesn't need the prompts below: the game draws its own pose guides and a local ComfyUI repaints them ([ADR-0024](../adr/0024-pose-guides-and-sprite-forge.md)). The guides for the slice's hero and wolf are already in [`art/guides/`](../../art/guides/). On the ComfyUI computer, with the comfyui-sprites skill:

```bash
python guide_sheets.py ref  --repo . hero          # 4 hero-image candidates → art/refs/hero/candidates.png
python guide_sheets.py pick --repo . hero 2        # the one you like
python guide_sheets.py run  --repo . hero          # paints 51 frames (about 25 min on 8 GB) and builds the sheet
# the same for wolf; then press V in the game until it says Sprites
```

The guides measure the frames from the vector art, so the sheets come out **64 × 64** for the hero (the sword swing needs the room) and **80 × 48** for the wolf (the lunge), not the 48 × 48 and 64 × 48 in the table below. The grass tiles and the inn still use the prompts and the Studio. Judge with the same scorecard.

**Done (2026-12-12):** the hero and wolf sheets are in `assets/sprites/`. What's left for B is the grass tiles and the inn, then the scorecard below.

The rest of this page is the original kit, kept for tools that can't take a guide image.

## What to make (about 60 frames)

| Sheet | Studio kind | Layout | Frames | Frame size |
| --- | --- | --- | ---: | --- |
| `hero` idle | Character, 4 directions | 4 columns × 4 rows (down, left, right, up) | 16 | 48 × 48 |
| `hero` walk | same sheet key, second strip | 6 × 4 | 24 | 48 × 48 |
| `hero` attack | third strip | 4 × 4 | 16 | 48 × 48 |
| `hero` hurt | fourth strip | 2 × 4 | 8 | 48 × 48 |
| `wolf` idle, walk, attack | Creature, one side view | 4, 6 and 4 columns × 1 row, facing right | 14 | 64 × 48 |
| `tile_grass` | Ground tile | 4 variants side by side | 4 | 32 × 24 |
| `bld_inn` | Single image | 1 | 1 | about 160 × 140 |

**Why these:** the hero is on screen all the time and needs 4 directions; the wolf tests a four-legged animal (side view is how the game draws quadrupeds); grass covers most of the screen; the inn tests a building at the game's 3/4 angle.

## Prompts

Paste the **style block** at the start of every prompt so the sheets match each other. Ask for a **flat magenta background (#FF00FF)**: most generators can't do transparency, and the Studio keys magenta out cleanly.

**Style block**

```text
16-bit era pixel art sprite sheet for a top-down 3/4 view action RPG (the camera looks down at about 45 degrees, like classic SNES RPGs). Clean pixel art, limited palette, dark 1-pixel outline, soft light from the top-left, no anti-aliasing blur, no text, no UI. Flat solid magenta background (#FF00FF) behind everything. Every cell the same size, the character centred in each cell with the feet on the same line near the bottom.
```

**Hero, idle**

```text
[style block] A grid of 4 columns and 4 rows. A young adventurer: brown hair, light skin, blue tunic with gold trim, dark grey trousers, brown boots, a red cape, a short steel sword in the right hand. Row 1 faces the camera (down), row 2 faces left, row 3 faces right, row 4 faces away (up). Each row is a 4-frame idle loop with gentle breathing.
```

**Hero, walk** (attach the idle sheet as a reference image if your tool allows it)

```text
[style block] Same character as the reference: brown hair, blue tunic with gold trim, red cape, short sword. A grid of 6 columns and 4 rows: a 6-frame walk cycle. Row 1 walking toward the camera, row 2 walking left, row 3 walking right, row 4 walking away. Legs and cape move; the head stays level.
```

**Hero, attack**

```text
[style block] Same character as the reference. A grid of 4 columns and 4 rows: a 4-frame sword slash (wind-up, swing, follow-through, recover). Row 1 slashing toward the camera, row 2 slashing left, row 3 slashing right, row 4 slashing away. Show a short white swoosh on the swing frame.
```

**Hero, hurt**

```text
[style block] Same character as the reference. A grid of 2 columns and 4 rows: a 2-frame flinch (recoil, recover). Rows: down, left, right, up.
```

**Wolf**

```text
[style block] A grey wolf (light grey fur, darker back, pale belly), seen from the side, facing right. One row each, as three separate images: (a) 4-frame idle, breathing, tail sways; (b) 6-frame trot cycle; (c) 4-frame bite lunge.
```

**Grass tiles**

```text
16-bit pixel art ground texture, top-down. A row of 4 square tiles of meadow grass, each a slightly different variation (a few tufts, one or two tiny flowers on some), the same base green (#72b04f to #69a647) so they tile together without visible seams. No outline, no shadows, no objects.
```

**Inn**

```text
[style block] A single medieval village inn seen from the front at a 3/4 top-down angle: cream plaster walls with dark timber framing, a red tiled roof with the ridge running left to right (the near roof slope faces the camera), a wooden door in the centre, two windows with shutters and flower boxes, a stone foundation, a hanging sign with a mug, a barrel by the door. The building's front wall bottom edge is straight and horizontal. Centred, with magenta all around.
```

**If a result drifts:** generate the idle sheet until the character looks right, then use it as the reference for every other sheet. Regenerate single rows rather than whole sheets when one direction is wrong. The Studio takes separate images per row too (choose *only down*, *only left*… for each).

## Studio settings

Open `tools/sprite-studio.html` from the repo (it works from the local server or GitHub Pages).

| Sheet | Kind | Frame | Background | Palette | Outline |
| --- | --- | --- | --- | --- | --- |
| hero (4 strips) | Character, 4 directions | 48 × 48 | Auto | 24 colours | On |
| wolf (3 strips) | Creature, one side view | 64 × 48 | Auto | 24 colours | On |
| tile_grass | Ground tile | 32 × 24 | Keep | none | Off |
| bld_inn | Single image | 160 × 140 | Auto | 32 colours | On |

Name each strip's animation (idle, walk, attack, hurt), press **Build sheet**, check every direction in the preview, then **Download PNG** and **Copy manifest entry**.

## Putting it in the game

1. Save the PNGs to `assets/sprites/slice-b/` (the Studio's entries already point there).
2. Paste each entry into `assets/sprites/manifest.json` inside `"sprites": { … }`.
3. Run `node tools/lint-sprites.mjs`. Fix anything marked ✗.
4. Start the game; with sheets in the manifest it opens in *Sprites*. **V** flips between Classic, Polished and Sprites on the same scene.

## Before anything is committed

Check the generator's terms: the output must be usable **commercially**, and publishable in a **public repository**. If either is unclear, keep `slice-b/` out of git until it's settled.

## Scorecard

Judge both styles in the same places: Hearthmoor by the inn at midday, the meadow west of it, and one fight with two wolves. Do it on a laptop and on a phone.

| Criterion | Weight | D · Polished vector | B · AI-assisted | Notes |
| --- | ---: | :---: | :---: | --- |
| Directions match (same character from all 4 sides) | 3 | | | |
| Walk cycle reads as walking, no jitter | 3 | | | |
| Readable at phone zoom | 2 | | | |
| Matches the rest of the world (props, buildings, UI) | 2 | | | |
| One more character takes an afternoon or less | 3 | | | |
| Licence is clear for a public repo | must pass | ✅ | | |
| Frame time on the phone | must pass | | | `G.renderMs` in the console |

Score 1–5, multiply by the weight. **The higher total wins**; on a tie or a failed must-pass, D wins because it's already consistent. Record the result in a new ADR with the winning sheet conventions (frame size, anchor, palette), and that's what `tools/lint-sprites.mjs` will enforce from then on.
