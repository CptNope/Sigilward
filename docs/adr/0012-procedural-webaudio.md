# ADR-0012: Generate placeholder sound and music with WebAudio

| | |
| --- | --- |
| **Status** | Accepted (placeholder) |
| **Date** | 2026-12-10 (music added 2026-12-11) |
| **Version** | 0.1.0, 0.3.0 |
| **Deciders** | Claude |

## Context

Silent games feel broken, but licensed or recorded audio adds files, licensing questions and load time. Hosting rules (artifact CSP) also block remote audio.

## Decision

All sound is synthesised at runtime in `audio.js`:

| Layer | How |
| --- | --- |
| SFX | Short oscillator tones and filtered noise bursts, rate-limited per sound |
| Weather beds | One looping noise buffer through low-pass (rain) and band-pass (wind) filters, gain set by weather intensity |
| Thunder | A filtered noise swell after each lightning flash |
| Music | A step sequencer on a 50 ms timer, scheduling 200 ms ahead: a pad chord every 2 bars, a bass note per bar, a random-walk melody on the mood's scale, drums for bosses |

```mermaid
flowchart LR
  W[updateWeather] -- setMood --> S[Sequencer]
  B[Boss engaged] -- boss --> S
  N[Night or village] -- night / village --> S
  S -- changes mood on 2-bar boundaries --> Out[musicGain] --> M[master]
  SFX[sfx key] --> M
  Rain[setRain] --> M
```

The audio context starts on the first user click (browser autoplay rules). N mutes everything; B mutes music only.

## Consequences

**Good:** zero audio assets and instant load, and the moods follow gameplay automatically.

**Bad:** it sounds thin. This is a deliberate placeholder.

**Follow-ups:** replace the music with real tracks per mood (0.5–0.8). The mood names become the track list.
