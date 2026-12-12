# ADR-0021: Make the art style a per-browser setting, and render polished vector through caches

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.8.0 |
| **Deciders** | Jeremy, Claude |

## Context

The First Light slice compares two styles in the game: D, polished vector, and B, AI-assisted sprites ([ADR-0020](0020-art-direction-slice.md)). Judging them fairly means flipping between them on the same scene, on the same device. Until now, a sprite in the manifest always replaced its vector art, and there was only one vector style.

## Decision

**Three styles, one setting.** `ART.mode` in `art.js` is `classic`, `polished` or `sprites`:

| Mode | Characters and props | Ground | Buildings |
| --- | --- | --- | --- |
| `classic` | Original vector | Flat colours | Original |
| `polished` | Vector, cel-shaded, with a dark outline | Painted textures, 4 variants per biome | Shingles, foundation, shutters, outlines, eave shadow |
| `sprites` | Manifest sheets where they exist, polished elsewhere | Sheets where they exist, painted elsewhere | Sheets where they exist, polished elsewhere |

**V** cycles the modes, and the menu has buttons for them. The choice is saved under its own key, **`sigilward.settings.v1`**, separate from the save, so a save code never carries display settings. With no saved choice, the game starts in `sprites` if the manifest has sheets (the pre-0.8 behaviour) and in `classic` otherwise.

**Polished rendering goes through caches**, because outlining vector art means drawing it off-screen first:

| What | Cache | Refreshed |
| --- | --- | --- |
| Each actor | Its own outlined canvas (`e._oc`) | At most every 66 ms, and at most 4 actors per frame (the hero always); otherwise the cached image is reused. Position updates every frame |
| Props | 4 variant buckets × 3 sway poses × day/night, per zoom level | When the zoom settles at a new level |
| Ground | A painted atlas per biome, plus a copy pre-scaled to the on-screen tile size | When the tile size changes |

Ground shadows are drawn live, never into a cache, so they don't get outlined.

## Measured

Time spent in `render()` in headless Chrome (software rendering), village scene at the default zoom:

| | Classic | Polished, first try | Polished, shipped |
| --- | ---: | ---: | ---: |
| `render()` | 1.7–2.2 ms | 5.8 ms | 4.0 ms |
| Phone viewport (390 × 844 at 2×) | — | — | 6.3 ms |

The first try redrew every outline every frame. Three changes brought it down: a zoom tolerance (the camera eases continuously, so exact-match caching never hit), the per-frame budget, and caching props, which made them cheaper than drawing vector trees every frame.

## Alternatives considered

| Option | Verdict |
| --- | --- |
| **A setting with three modes** | **Chosen:** the slice can be judged on one scene; players on slow devices keep Classic |
| Replace Classic with Polished outright | Rejected until the slice decides; Classic is also the fast option |
| `ctx.filter` drop-shadow outlines | Rejected: blurs, and costs more per draw than a cached image |
| Outline at draw time with no cache | Rejected: 5.8 ms, measured |

## Consequences

**Good:** you can see the change with one key press. The settings key is in place for 0.11's settings panel (key remapping, accessibility). The Sprite Studio's output appears the moment the manifest lists it.

**Bad:** polished characters animate at about 15 fps (like sprites), and up to a frame late when many are on screen. `G.renderMs` and `ART.noOutline` / `noTiles` / `noBld` exist for profiling and stay in the code.

**Follow-ups:** whichever style wins the slice becomes the default. If it's B, Polished remains the fallback for any key without a sheet.
