# Making Sigilward's sprites with ComfyUI

Sigilward already draws every character, creature, mount and boss in code. The sprite pass reuses those drawings: the game exports a **pose guide** for every frame of every animation, in every direction, at the exact size and anchor of the final sheet, and a local ComfyUI only **repaints** them in the art style ([ADR-0024](../docs/adr/0024-pose-guides-and-sprite-forge.md)).

```mermaid
flowchart LR
  V[Vector art<br/>src/art.js] -->|tools/pose-guides.mjs<br/>or the Workshop| GD[art/guides/key/<br/>a guide per frame]
  GD -->|guide_sheets.py ref| RC[Hero image candidates]
  RC -->|you choose<br/>guide_sheets.py pick| RF[art/refs/key.png]
  RF --> P[guide_sheets.py paint<br/>hero image + guide + previous frame]
  GD --> P
  P --> RAW[art/raw/key/*.png]
  RAW -->|guide_sheets.py build<br/>fit · shrink · palette · outline · pack| SH[assets/sprites/key.png<br/>+ manifest entry]
  SH --> GAME[The game, Sprites style]
  SH --> WS[Sprite Workshop<br/>touch up · repaint one frame]
  WS --> SH
```

**Why it works better than prompting each frame:** the directions match because they're one drawing turned around; walk and attack cycles really move, because the guide moves; and every painted frame is fitted back onto its guide's box, so nothing changes size or jitters between frames. The model only decides what things look like.

## What's here

| Path | What | In git |
| --- | --- | --- |
| `art-bible.yaml` | Style line, palette, colour cap, outline, edit model, words for directions and animations, one line per character, the hero's recolourable parts | yes |
| `palette.png`, `palette.gpl` | 107 colours: every colour the vector cast uses, each with a cool shadow and a warm light step. Each sheet keeps its 24 most-used | yes |
| `guides/<key>/` | `guide.json` (layout, every frame's box, repeats and mirrors), `hi/*.png` (1024² guides on magenta), `turnaround.png`, `vector-sheet.png` | hero and wolf (the slice); make the rest with `--all` |
| `workflows/` | The exact ComfyUI graphs `guide_sheets.py` sends (FLUX.2 klein and Qwen-Image-Edit), to open and tweak in ComfyUI | yes |
| `refs/<key>.png` | The chosen hero image for a key | yes, once chosen |
| `refs/<key>/`, `raw/`, `build/` | Candidates, paintings, previews | no (`.gitignore`) |

## Doing a character

You need: this repo on the computer that runs ComfyUI, ComfyUI running, and the **comfyui-sprites** skill's scripts (`guide_sheets.py`, `pipeline.py`, `comfy.py`, `pixel_clean.py`). Claude can drive all of this for you; these are the steps it runs.

1. **Guides.** `node tools/pose-guides.mjs hero` (needs Node and Chrome: set `CHROME_PATH` if Playwright can't find one). Or in the game: **F9** → choose the key → **Guides (.zip)** or **Write guides**.
2. **Describe it.** Add or check the character's line under `characters:` in `art-bible.yaml`.
3. **Hero image.** `python guide_sheets.py ref --repo . hero` makes 4 candidates of the turnaround in `art/refs/hero/` and a `candidates.png` to compare them. Choose one: `python guide_sheets.py pick --repo . hero 2`.
4. **Trial.** `python guide_sheets.py paint --repo . hero --anims walk --dirs left` then `python guide_sheets.py build --repo . hero`, and look at `art/build/hero/preview.png` (frames still in vector have a red corner). Try `--model qwen` against the default `klein` on the same strip.
5. **The rest.** `python guide_sheets.py run --repo . hero` paints whatever is missing and builds. It resumes where it stopped. `python guide_sheets.py status --repo .` shows what's left and roughly how long.
6. **In the game.** Reload, press **V** until the style says *Sprites*. For a frame that came out wrong: `python guide_sheets.py paint --repo . hero --redo walk_left_2` then build again, or fix it by hand in the Workshop (F9).
7. **Commit** `assets/sprites/hero.png`, `assets/sprites/manifest.json` and `art/refs/hero.png`. `node tools/lint-sprites.mjs` must pass (CI runs it).

Unattended: copy this repo inside `sprite-tools/` (as `sprite-tools/Sigilward`), put a job file in `art/jobs/`, such as `art/jobs/slice-run.guides.json` with `{"repo": "../..", "action": "run", "keys": ["hero", "wolf"]}`, and queue `{"cmd": "pipeline", "config": "Sigilward/art/jobs/slice-run.guides.json"}`. The skill's `pipeline.py` hands `.guides.json` files to `guide_sheets.py` (not the comic tools' `sheets.py`, a different script).

## Numbers (8 GB RTX 3070 Ti laptop)

| | Frames in sheets | Frames to paint | Time at about 30 s a frame |
| --- | ---: | ---: | ---: |
| Hero | 88 | 51 | about 25 min |
| Wolf | 17 | 14 | about 7 min |
| Whole cast (47 keys) | 1,587 | 792 | about 6½ h |

"To paint" is smaller than "in sheets" because right-facing rows of 4-direction characters are mirrored from the left, and frames that only breathe (idle, riding) reuse one painting fitted to each frame's guide.

## Licences

Both edit models the bible offers are Apache 2.0 (FLUX.2 klein 4B, Qwen-Image-Edit-2511 with its Lightning LoRA), so the sheets can go in this public, MIT-licensed repo. Don't switch to FLUX.2 klein 9B or FLUX.1 dev for anything you commit: they're non-commercial. If you add a LoRA, check its card first.

## When the style is settled

After a few characters are approved, regenerate the palette from them (`python pixel_clean.py palette assets/sprites/*.png --colors 48 --out art/palette.png`), bump `version` in the bible, and rebuild. Then record the conventions in the ADR the slice asks for ([ADR-0020](../docs/adr/0020-art-direction-slice.md)).
