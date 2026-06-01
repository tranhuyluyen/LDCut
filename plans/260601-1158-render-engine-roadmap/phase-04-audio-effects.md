# Phase 4 — Audio Effects

**Priority:** Medium · **Status:** Not started · **Depends:** Phase 1, 2

## Overview
Apply per-clip audio effects from `clip.effects` (category `audio`): `pitch` (intensity = semitones −24..+24), `alien` (toggle), `microphone` (toggle). Must work in **preview** and **offline export** with matching results.

## Approach
- **Preview:** route each playing media element through Web Audio: `MediaElementAudioSourceNode` → effect chain → destination. Effects:
  - pitch: `Tone.PitchShift` (project already depends on `tone`) or a phase-vocoder node.
  - alien: ring-modulation / detune chain; microphone: band-pass EQ + slight distortion/compressor.
  - Build the chain from `clip.effects`; bypass when absent.
- **Offline:** in `renderAudioOffline`, insert the same effect nodes into the OfflineAudioContext graph per clip (Tone.js supports offline rendering) so export matches preview.
- Unify volume/fade (Phase 1) with the effect chain (effects before the gain automation).

## Files
- Create: `src/Render/effects/audio-effects.ts` (build Web Audio / Tone chain from `clip.effects`).
- Modify: `src/Render/audio-playback.ts` (preview chain), `src/Render/audio-offline.ts` (offline chain).

## Success criteria
- Toggle pitch/alien/microphone on a clip → audible change in preview; exported file has the same processed audio.

## Risks
- `MediaElementSource` ties an element to one AudioContext permanently — manage lifecycle carefully (recreate element if needed).
- Tone.js + raw Web Audio interop; keep one shared AudioContext.
- Latency/glitches when toggling during playback.
