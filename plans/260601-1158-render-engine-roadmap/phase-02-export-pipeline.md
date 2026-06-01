# Phase 2 — Export Pipeline

**Priority:** High (the point of an editor) · **Status:** Not started · **Depends:** Phase 1

## Overview
`renderBridge.exportVideo` already orchestrates 3 phases: (1) render each frame via `drawFrame` + `save_export_frame`, (2) `renderAudioOffline`, (3) `assemble_exported_video`. Phase 1 (video frames) works with our engine. **`renderAudioOffline` is a v1 stub** — implement it so the Download button produces a real video with sound. No Python needed; the assemble step is Rust+ffmpeg.

## Key insights (verified, main.rs)
- `save_export_frame(projectPath, frameIndex, pngBase64)` → writes `export_frames/NNNNNN.png`.
- `save_export_audio(projectPath, wavBase64)` → writes `export_audio_mix.wav`. **`renderAudioOffline` must build the WAV and call this itself** (exportVideo does not).
- `assemble_exported_video(projectPath, targetPath, fps, duration, width, height)` → ffmpeg: PNGs → silent video, then mux with WAV (via `.sidecar("ffmpeg")`, present on Windows).
- exportVideo passes `audioClips` (extension-filtered, not muted), `duration`, `currentProjectPath`, `getInterpolatedValueWithFades`.

## Approach — implement `renderAudioOffline` (`src/Render/audio-offline.ts`)
1. `OfflineAudioContext(2, sampleRate*duration, sampleRate)` (sampleRate from project, e.g. 48000).
2. For each audio-bearing clip: `readFile` (plugin-fs) `<projectPath>/videos/<name>` → `ctx.decodeAudioData`.
3. Schedule a `BufferSourceNode` at `clip.start`, offset `beginmoment`, `playbackRate = speed` (or speed automation later), through a `GainNode`.
4. Automate gain over time from `getInterpolatedValueWithFades(t, clip, 'volume')` (dB→linear) sampled every ~10ms (matches preview), incl. fades. Respect mute.
5. `startRendering()` → `AudioBuffer` → encode 16-bit PCM WAV → base64 → `invoke('save_export_audio', {projectPath, wavBase64})`.
6. Reuse the same dB→linear + interpolation as preview for parity (Phase 1 shared helper).

## Also verify
- Download button (top-right) is wired to `exportVideo` with correct `opts` (targetPath via save dialog, fps, projectConfig, clips). Find handler in `App.tsx`.
- During export `isPlaying=false` → engine rAF loop stays stopped; offscreen renderer used; restore preview after.
- `assemble_exported_video` ffmpeg args produce correct fps/dimensions; test a short clip end-to-end.

## Files
- Modify: `src/Render/audio-offline.ts` (real implementation). Maybe `src/Render/wav-encode.ts` (AudioBuffer→WAV, small).
- Verify/modify: `App.tsx` export handler + progress UI; `src-tauri` assemble if args need tweaks.

## Success criteria
- Click Download → choose path → progress 0→100 → output plays in an external player with correct video + synced audio + fades.
- Audio mix matches preview loudness/fades.

## Risks
- Large videos: per-frame PNG export is slow/disk-heavy — show progress, allow cancel (`cancel_export` exists).
- `decodeAudioData` memory for long audio; OK for typical clips.
- Frame timing vs fps rounding; reuse exportVideo's `totalFrames = ceil(duration*fps)`.
