# ADR-0024: Make sprites by repainting the game's own pose guides, with a Workshop in the game

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Version** | 0.11.0 |
| **Deciders** | Jeremy, Claude |

## Context

The art slice ([ADR-0020](0020-art-direction-slice.md)) waits on the AI-assisted half (B). Jeremy has ComfyUI on an 8 GB laptop GPU and a Claude skill (comfyui-sprites) that already generates and cleans sprites for his other games. Text-prompted sprite sheets have two known weak spots, which the slice's scorecard tests first: the four directions don't match, and walk or attack strips barely move from frame to frame. A full set is about 1,600 frames.

Sigilward is unusual: every actor is already drawn in code, with correct poses for every direction and animation (the vector placeholders, [ADR-0004](0004-vector-placeholders-sprite-override.md)).

## Decision

**1. The vector art becomes the pose source.** `src/guides.js` draws every frame the sprite path will ask for (key × animation × direction × frame), measures the frame size and anchor so nothing clips, and writes a guide per frame: a 1024² image on magenta with a dark outline, plus its box in sprite pixels. `tools/pose-guides.mjs` runs it headless for any key or `--all`; the Workshop exports the same files.

| Saving | How |
| --- | --- |
| Right-facing rows of 4-direction characters | Mirrored from the left (the vector art is mirrored too) |
| Frames that only breathe (idle, riding) | One painting, fitted to each frame's own guide box, so the breathing survives |
| Effects (the sword swoosh) | Left out of guides; the engine can draw them |
| Creatures with no vector attack pose | The guide adds a crouch, lunge and recovery |

That brings the cast from 1,587 frames in sheets to 792 to paint.

**2. ComfyUI repaints; it doesn't invent.** The skill's new `guide_sheets.py` makes hero-image candidates from the turnaround (the user chooses one), then paints each frame from image 1 = hero image, image 2 = guide, image 3 = the previous frame of the strip, with FLUX.2 klein 4B or Qwen-Image-Edit-2511 (both Apache 2.0, both fit 8 GB). The build fits every painting back onto its guide's box at one scale per key, shrinks by majority colour, locks to the palette in OKLab, keeps 24 colours per sheet, outlines light edges, packs the manifest layout, and writes the sheet and its entry. A frame not painted yet falls back to the vector-baked frame, so a half-finished sheet still plays.

**3. A Sprite Workshop inside the game** (F9, the menu, `?workshop`): preview every direction on the anchor next to the vector art, tune anchor, scale and fps live in the world, touch up pixels (pencil, eraser, fill, picker, mirror drawing, onion skin, undo), repaint one frame from its guide with ComfyUI on localhost, and save by download or straight into the repo folder (File System Access). It's loaded on demand, so players never download it unless they open it.

**4. A Wardrobe for players.** The hero's colours and a 16 × 16 sigil are saved with the journey (`look` in the save). Vector styles repaint from them. Sprite sheets are recoloured through `swap` ramps that the build finds by voting with the vector-baked sheet (it knows which pixel is cape, tunic or hair), and the sigil is stamped where the guides say the cape is in back views (`sigil` in the entry).

```mermaid
flowchart LR
  A[art.js vector] --> G[guides.js]
  G --> T[pose-guides.mjs] --> F[art/guides]
  G --> W[Workshop]
  F --> S[guide_sheets.py on the ComfyUI PC] --> M[assets/sprites + manifest]
  W --> M
  M --> R[drawSprite: swap + sigil]
```

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **Repaint guides from the vector art** | **Chosen:** directions and motion come from one drawing; layout and anchors are exact |
| Text prompts per sheet (the slice's original prompts) | Kept as a fallback in [SLICE.md](../art/SLICE.md); weakest exactly where the scorecard looks |
| Turnaround with the Multiple-angles LoRA, poses from text | Needs 16 GB for the best results and still invents poses |
| ControlNet (OpenPose / depth) on SDXL | Pose only, not the silhouette; SDXL's licence and pixel quality are worse than klein's |
| Paint whole strips in one image | Faster, but frames come out alike; kept as a future option |
| Workshop as a separate page (like `tools/sprite-studio.html`) | Can't show the sheet in the real world, at the real zoom, beside the real props |
| Recolour by colour distance alone | Tried: dark cape shading was taken for hair, boots for hair. Voting with the vector sheet fixed both |

## Consequences

**Good:** "one more character in an afternoon" (a scorecard criterion) becomes about 25 minutes of GPU time plus choosing a hero image. The pipeline runs unattended through the skill's queue. Players get a customisation feature that works in every art style. Sprite Studio stays for images made elsewhere.

**Bad:** the vector art is now load-bearing for the sprite pass, so its poses deserve care (it was going to be dead weight, [ADR-0004](0004-vector-placeholders-sprite-override.md)). Guides are about 70 KB per frame, so only the slice's guides are committed. The ComfyUI graphs were checked against a stand-in server, not yet on Jeremy's GPU: the first real run is the trial in [art/README.md](../../art/README.md).

**Follow-ups:** run the trial and fill in the slice scorecard; regenerate the palette from approved sprites; let the engine draw the swoosh and hit sparks on sprites (pixelfx is a candidate); guides for buildings, props and tiles.

## Update after the first real run (2026-12-12)

On Jeremy's GPU, hero images took about 11 s each and frames about 30 s. With the whole hero sheet as image 1, most frames came back with 2–4 copies of the character: the model copied the sheet's layout, as Rotline's pipeline had found with reference grids. Frames are now painted from **image 1 = the pose guide** (the picture being edited, so its single-figure composition wins), **image 2 = the matching view** cropped from the hero image, and image 3 = the previous frame. A painting with more than one figure is redrawn with a new seed, and painted ground shadows are removed in the build. After the change every trial frame came back as one figure on the first try. The skill's script is now `guide_sheets.py`: `sheets.py` clashed with the comic tools' script in the shared `sprite-tools/` folder.

The full slice run then showed a second problem: **walk cycles didn't animate**. The painted walk frames all had about the same stride (head height and foot spread barely changed across 6 frames, where the vector walk varies), because the model read the subtle vector legs as "walking" and drew its own generic stride, and the previous-frame reference pulled each pose toward the last one. Fixes: guides exaggerate the stride (`e.stride`, guides only); each frame's prompt names its pose ("a long stride…", "the passing pose…"); the previous frame is only shown for idle, ride and down; and walk frames start from their guide (image-to-image) instead of from noise. Painted one at a time from the guide, frames moved but varied in finish (some kept flat vector faces or stick legs, which flickers in motion). The answer was to paint **each walk direction as one strip**: the six guides side by side in one image, sampled from the guides at denoise 0.92. One image gives one look across the cycle, and the legs still follow the guides. At 0.72 and 0.85 some cells stayed flat; at 0.92 none did. A strip costs one generation (about 20 s) instead of six.

## Update: sizes and one-shot animations (2026-12-13)

- **Scale per painting group.** Strips and single frames come out of the model at different resolutions (a walk figure about 310 px tall, a single frame about 740), so one median scale per key drew the single-frame animations twice too big. The build now fits each animation in each direction to its own guide boxes (median within the group) and never lets a frame leave its cell.
- **Attack, roll and hurt are strips too** (`strips` in the art bible, all at 0.92). Painted frame by frame they showed one pose four times.
- **One-shot frames follow the action.** The game sets `animProg` (0–1 through the swing, roll or flinch) and `drawSprite` picks the frame from it, so combo swings restart and short or long swings show every frame.
- Hand fix: the hero's attack-down wind-up kept getting a second, horizontal sword in three seeds; its extra blade was erased in the raw painting (grey pixels inside a mask) before the build.
