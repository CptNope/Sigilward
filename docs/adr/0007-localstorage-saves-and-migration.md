# ADR-0007: Save to localStorage under a versioned key, with forward migration

| | |
| --- | --- |
| **Status** | Accepted |
| **Date** | 2026-12-10 (migration added 2026-12-11) |
| **Version** | 0.1.0, 0.3.1 |
| **Deciders** | Jeremy, Claude |

## Context

The game is a static site with no backend. Progress has to survive reloads on GitHub Pages and in the artifact viewer. Each origin gets its own localStorage, which can be missing or throw in sandboxed frames.

## Decision

- Store one JSON object under `SAVE_KEY` (`sigilward.save.v1`) with `v: 1`.
- Save the **delta from the seed**: player, party, ids of cleared, opened and activated things, quests, story, talents, bounties, materials, buffs, and fog bit-packed as base64.
- Autosave every 40 s, on important events (purchases, dens, chests, shrines, inns, quests, bosses), and on `visibilitychange` and `pagehide`.
- Wrap every storage call in try/catch; the game plays fine without storage.
- **Additive schema:** new fields load with defaults (`d.mats || {}`), so old saves stay valid.
- **Key migration:** `migrateSave()` copies from any key in `OLD_SAVE_KEYS` when the current key is empty (added for the rename, [ADR-0013](0013-rename-to-sigilward.md)).

```mermaid
sequenceDiagram
  participant T as Title screen
  participant M as migrateSave
  participant LS as localStorage
  participant L as loadGame
  T->>M: hasSave()
  M->>LS: get sigilward.save.v1
  alt empty
    M->>LS: get kinbound.save.v1
    M->>LS: set sigilward.save.v1
  end
  T->>L: Continue
  L->>L: newGame(seed), then overlay the saved delta
```

## Alternatives considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| localStorage JSON | Synchronous, simple, about 18 KB per save | About 5 MB cap; the browser may clear it | **Chosen** |
| IndexedDB | Bigger, async | More code; not needed yet | Later, if saves grow |
| Cloud saves | Cross-device | Needs a backend and accounts | Out of scope |
| Export string | User-owned backup | Manual | Planned for 0.8 |

## Consequences

**Good:** saves are tiny and forward-compatible, and the rename cost players nothing.

**Bad:** a cleared browser loses progress, and there's a single save slot.

**Follow-ups:** save export and import (0.8); bump `v` and write a converter the first time a field has to change meaning. Schema reference: [SAVE-FORMAT](../SAVE-FORMAT.md).
