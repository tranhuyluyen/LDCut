# Phase 1 — Audio Completeness

**Priority:** High (foundation) · **Status:** Not started · **Depends:** —

## Overview
v1 only plays a video clip's *own* audio (via the `<video>` element, unmuted with volume from dB keyframes). Standalone audio clips (.mp3/.wav) produce no sound, and audio gating isn't unified with App's `topAudios` (which already respects track-mute + clip-mute). This phase makes all audible clips play, consistently.

## Key insights (verified)
- `App.tsx updateAudio()` sets `topAudios` = clips audible now (filters out image/text, respects `track.mute` + `clip.mute`). Passed to `drawFrame` via ctx. App's `audioPlayersRef` Map is **never populated** (`.set` absent) — original engine owned audio playback.
- `drawFrame` currently ignores `topAudios`/`isPlaying` for audio.
- Volume keyframes come from `getInterpolatedValueWithFades(t, clip, 'volume')` in dB (0 = unity, −100 = silence, fades applied). Convert linear = `10^(dB/20)`.
- Media files: `<projectPath>/videos/<clip.name>`; load via `convertFileSrc`.

## Approach
New module `src/Render/audio-playback.ts` managing one `HTMLAudioElement` per **audio-type** clip (keyed by `clip.id`), mirroring the video-sync logic in `media-source.ts`:
- create (DOM-attached, like video), sync `currentTime = beginmoment + (t−start)*speed`, `playbackRate = speed`, `volume = dbToLinear(interp volume)`, play/pause by `isPlaying`, drift-correct.
- Drive audio membership from `topAudios` (the audible set): a clip plays audio only if present in `topAudios`.
- For **video** clips: keep audio on the `<video>` element, but gate `video.muted` by whether the clip is in `topAudios` (so track/clip mute works uniformly).
- Reconcile/dispose audio elements when clips leave `topAudios` (same lifecycle pattern as groups).

## Files
- Create: `src/Render/audio-playback.ts` (audio element pool + sync). Extract a shared `dbToLinear` helper (move from `clip-mesh.ts` to `media-source.ts` or a small `audio-util.ts`, DRY).
- Modify: `src/Render/draw-frame.ts` — call `syncAudioPlayback(topAudios, time, isPlaying, projectPath, interp)`; pass `topAudios.current`.
- Modify: `src/Render/clip-mesh.ts` — gate `video.muted` by `topAudios` membership (pass the audible-id set in).

## Success criteria
- Drag a .mp3 onto an audio track → audible on Play, stops on Pause, scrubbing seeks audio.
- Track-mute / clip-mute silences both video and audio clips.
- VOLUME slider + audio fade in/out change loudness for both clip types.
- No double audio for video clips; no stuck/looping audio after a clip ends or is removed.

## Risks
- Many overlapping audio elements → CPU; pool and dispose promptly.
- Autoplay policy: first Play is a user gesture (OK); ensure `play()` rejections are caught.
- Drift between audio and the rAF-driven visual clock; reuse the >0.3s drift-correct heuristic.
