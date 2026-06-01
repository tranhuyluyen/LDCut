# Phase 1 — Audio Completeness: Implementation Report

**Branch:** feat/windows-port-render-engine  
**Commit:** 3e0b1ea  
**Date:** 01/06/2026

## Files Changed

| File | Change | Lines |
|------|--------|-------|
| `src/Render/audio-playback.ts` | Created | +154 |
| `src/Render/media-source.ts` | Added `dbToLinear()` export | +10 |
| `src/Render/clip-mesh.ts` | Use `dbToLinear`, add `isAudible` param | +4 / -3 |
| `src/Render/draw-frame.ts` | Import + call `syncAudioPlayback`, thread audibleIds | +25 / -4 |

## Tasks Completed

- [x] `audio-playback.ts`: module-level `Map<clip.id, HTMLAudioElement>`, DOM-attached off-screen, mirrors `syncVideo` drift heuristic (>0.3 s while playing, exact seek while paused), play/pause/volume/speed per frame, dispose on clip leaving audible set, `disposeAllAudio()` export.
- [x] `dbToLinear(db)` added to `media-source.ts`, imported in both `clip-mesh.ts` and `audio-playback.ts` (DRY — removed inline `Math.pow(10, db/20)` from clip-mesh).
- [x] `draw-frame.ts` wired: builds `audibleIds` Set from `topAudios.current`, calls `syncAudioPlayback` before `renderer.render`, threads `isAudible` into `updateClipGroup`.
- [x] `clip-mesh.ts`: `updateClipGroup` accepts `isAudible: boolean = true`; sets `video.muted = !isAudible` (track-mute/clip-mute gate unified via topAudios).
- [x] Export signatures of `drawFrame` and `renderAudioOffline` unchanged.
- [x] `syncAudioPlayback` called with `isPlaying=false` during export (topAudiosRef = `{ current: [] }` in renderBridge) — no audio elements created during frame export.

## Type Check

- `npx tsc --noEmit`: **0 errors in `src/Render/`**
- Total project errors: **178** (identical to pre-existing baseline — no regression)

## Manual Test Steps (run in the app)

1. **Standalone audio — basic playback**
   - Open a project. Drag a `.mp3` file onto any audio track.
   - Press Play. Expected: audio is heard.
   - Press Pause. Expected: audio stops immediately.
   - Scrub the playhead while paused. Expected: audio seeks in sync.

2. **Audio fade in/out**
   - Add a Fade In / Fade Out to the `.mp3` clip via the properties panel.
   - Press Play. Expected: volume ramps up at start and down at end.

3. **Volume keyframes**
   - Add a Volume keyframe at, e.g., −12 dB mid-clip.
   - Press Play. Expected: noticeably lower volume at that point.

4. **Clip mute (audio clip)**
   - With the `.mp3` clip playing, click the clip's mute button.
   - Expected: audio silences immediately (clip leaves `topAudios`).
   - Unmute. Expected: audio resumes on next Play.

5. **Track mute (audio track)**
   - Mute the entire track containing the `.mp3`.
   - Press Play. Expected: no audio.

6. **Video clip — audio gating**
   - Place a `.mp4` with spoken audio on a video track.
   - Press Play. Expected: video plays with sound.
   - Mute the track or clip. Expected: video still plays (visually) but audio is silent (`video.muted=true`).
   - Unmute. Expected: audio returns.

7. **No double audio / no stuck audio**
   - Move the playhead past a `.mp3` clip end, then back inside it, then Play.
   - Expected: audio plays once, no looping artifact.
   - Delete the clip or move it fully off timeline. Expected: no audio continues playing.

## Unresolved Questions

None — implementation matches spec exactly. Phase 2 (standalone audio offline export via OfflineAudioContext) is the next dependency.
