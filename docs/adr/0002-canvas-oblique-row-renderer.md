# ADR-0002: Draw the world with a Canvas 2D oblique renderer in row order

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Jeremy, Claude |

## Context

The brief was a "2.5D open-world action RPG" that starts with vector placeholders and later moves to AI-generated sprite art. Isometric views need 8-direction sprites and diamond tiles, which roughly doubles the art budget. Raised terrain (cliffs) must hide characters standing behind it, and characters standing in front of a cliff must draw over it.

## Decision

Use a **3/4 oblique** projection: the ground plane is squashed vertically by `YSQ = 0.74`, and height is drawn straight up the screen.

```
screenX = (x − camX) · zoom + W/2
screenY = (y − camY) · zoom · YSQ + H/2 − (level · LVL + z) · zoom
```

The frame is drawn **one tile row at a time**, back to front. For each row: first the ground tiles and their south-facing cliff faces, then every object whose feet are in that row (props, actors, buildings, loot, projectiles), sorted by `y`.

```mermaid
flowchart TB
  subgraph Row r
    T[Ground tiles of row r<br/>+ cliff faces toward the viewer] --> O[Objects with feet in row r<br/>sorted by y]
  end
  Row0[Row r−1] --> T
  O --> Row2[Row r+1]
```

This gives correct overlap with no depth buffer. A high tile in row r+1 is drawn after everything in row r, so it hides what stands behind it. An actor in row r+1 is drawn after the cliff face of row r, so it appears in front.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Oblique 3/4, row order | 4-direction sprites; simple tiles; correct cliff occlusion | Cliffs only face south; no rotating camera | **Chosen** |
| True isometric | Classic ARPG look | 8-direction art; diamond picking; harder collision maths | Rejected |
| Three.js with billboards | Real depth, free camera | WebGL dependency; sprite-art feel harder; heavier on phones | Rejected (Spearpoint already explores 3D) |
| Global y-sort only | Simplest | Cliffs and tall buildings draw in the wrong order | Rejected |

## Consequences

**Good:** the sprite spec stays small (4 directions). Elevation reads clearly, and the same renderer will draw dungeons.

**Bad:** it redraws about 800 tiles per frame with `fillRect` (fine on desktop, the most expensive part on phones). East and west cliff faces are only hinted with shading.

**Follow-ups:** cache ground and cliffs per 16×16 chunk into offscreen canvases (see the [roadmap](../../ROADMAP.md#backlog)).
