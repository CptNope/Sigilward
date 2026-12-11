# ADR-0014: Work in branches and PRs; deploy GitHub Pages from `main`

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Version** | 0.3.1 |
| **Deciders** | Jeremy |

## Context

The repo is public and deploys to GitHub Pages. Every push to `main` is a release to players. Changes are made both by hand and by an AI assistant, so every change needs a review point.

## Decision

- `main` is always playable, and Pages serves it from the root (`.nojekyll`, no build).
- All work happens in branches (`feature/`, `fix/`, `docs/`, `balance/`) and lands through a PR.
- Each themed milestone gets a tag (`v0.4.0`…) and a changelog section.
- The playable artifact on claude.ai mirrors the latest build as a preview.

```mermaid
flowchart LR
  Branch[feature branch] --> PR[Pull request<br/>review + playtest] --> Main[main]
  Main --> Pages[GitHub Pages<br/>cptnope.github.io/Sigilward]
  Main --> Tag[tag vX.Y.Z]
  Branch -. preview .-> Artifact[claude.ai artifact]
```

## Consequences

**Good:** every change has a review point, and history reads as releases.

**Bad:** a PR for small fixes is a little slower than pushing straight to `main`.

**Follow-ups:** a GitHub Actions workflow that runs the smoke tests on every PR (see [TESTING](../TESTING.md)), and back-fill tags `v0.1.0`–`v0.3.1` on the import commit if wanted.
