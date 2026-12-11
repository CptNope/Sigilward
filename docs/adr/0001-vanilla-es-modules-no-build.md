# ADR-0001: Ship vanilla ES modules with no build step

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Version** | 0.1.0 |
| **Deciders** | Jeremy, Claude |

## Context

Sigilward has to run in three places with zero setup: GitHub Pages, a hosted claude.ai artifact (strict content security policy, no external fetches), and any static server on a laptop. The other games in this family (Nullstorm, Voltline, Iron Verdict) deploy straight from `main` to Pages. The game is a single-canvas 2D renderer that needs no framework features.

## Decision

Write the game as plain ES modules under `src/`, loaded by one `<script type="module" src="src/main.js">`. There is no bundler, transpiler, package.json or npm dependencies at runtime. The only external request is Google Fonts, which degrades to system fonts.

```mermaid
flowchart LR
  Edit[Edit a .js file] --> Reload[Reload the browser]
  Reload --> Play[Play]
  Edit -. no .-> Build[Build step]
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Vanilla ES modules | Zero setup; diffs are readable; works on any static host | No tree-shaking or minification; no TypeScript types | **Chosen** |
| Vite + TypeScript | Types, hot reload, minified output | Build step; Pages needs an Actions workflow; artifacts need a bundled copy | Rejected for now |
| Phaser / PixiJS | Sprites, physics and scenes built in | Large dependency; we'd fight its renderer to get the custom 2.5D row ordering | Rejected |
| Single-file HTML | Easiest to share | Unmaintainable past about 2,000 lines | Rejected |

## Consequences

**Good:** anyone can clone and run it in under a minute. Pages deploys on merge, and the artifact publishes the same files.

**Bad:** no type checking. Shipping about 245 KB of unminified JavaScript (much less once Pages gzips it) is fine for now. Circular imports between modules need care ([ADR-0003](0003-shared-state-object.md)).

**Follow-ups:** if the codebase passes about 10k lines or gains contributors, revisit with JSDoc types and `// @ts-check` before reaching for a bundler.
