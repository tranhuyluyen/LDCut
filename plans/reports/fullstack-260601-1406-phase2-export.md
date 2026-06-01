# Phase 2 Export Pipeline — Implementation Report

**Date:** 01/06/2026  **Branch:** feat/windows-port-render-engine  **Commit:** bcaed7e

## Files Modified
| File | Action | Lines |
|---|---|---|
| `src/Render/audio-offline.ts` | Replaced stub with full implementation | 130 |
| `src/Render/wav-encode.ts` | Created (new) | 115 |
| `src/App.tsx` | No change needed — handler already correct (lines 1057-1106) |

## Tasks Completed
- [x] `OfflineAudioContext(2, ceil(48000*duration), 48000)` created per export
- [x] Per-clip: `readFile` → `decodeAudioData` → `BufferSourceNode` + `GainNode`
- [x] `source.start(clip.start, clip.beginmoment||0, clip.duration)` scheduling
- [x] Gain automation every 10ms via `setValueAtTime` (dB→linear from `getInterpolatedValueWithFades` — matches preview fades)
- [x] `playbackRate` set to speed sampled at `clip.start` (constant, v1)
- [x] Per-clip try/catch — bad file skips without aborting mix
- [x] Silent WAV written when no clips decode (assemble always has audio track)
- [x] `audioBufferToWavBase64` — pure 16-bit stereo PCM RIFF/WAVE encoder in `wav-encode.ts`
- [x] Chunk-based `btoa` (8 KB chunks) avoids stack overflow on large buffers
- [x] `invoke('save_export_audio', { projectPath, wavBase64 })` called inside `renderAudioOffline`
- [x] `dbToLinear` and interpolator reused from existing modules (DRY)
- [x] App.tsx `startExport` confirmed wired: save dialog → `exportVideo` → progress 0→100

## TypeScript Status
- New files: **0 errors**
- Total project errors: **178** (identical to pre-existing baseline in App.tsx; no new errors added)

## Rust
- No changes to `src-tauri/src/main.rs` — `save_export_audio` and `assemble_exported_video` signatures match exactly
- `cargo check` skipped (Rust not touched)

---

## Manual Test Steps

1. Open WannaCut, open or create a project.
2. Add at least one video clip (with audio) and one standalone .mp3/.wav clip to the timeline.
3. Set keyframes on volume of one clip (e.g., fade in from 0s to 2s) to verify fades are baked.
4. Click the **Export** button (Import icon, top-right toolbar).
5. A save dialog opens — choose a destination and filename (e.g., `test_export.mp4`).
6. Observe the progress bar: should advance 0% → 70% (frames) → 85% (audio mix) → 100% (assemble).
7. Open `test_export.mp4` in VLC or Windows Media Player.
8. Confirm: video plays correctly, audio is present and synced, volume fades match what was heard in preview.
9. (Optional) Inspect `<projectPath>/export_audio_mix.wav` directly in Audacity to verify stereo mix and fade shape.

---

## Limitations / Unresolved Questions

1. **Speed automation (v1 limitation):** `playbackRate` is sampled once at `clip.start`. If a clip has speed keyframes that change over time, the exported audio will use the initial speed only. Full speed-automation via `AudioParam` detune scheduling is deferred to Phase 4.
2. **Large file memory:** `decodeAudioData` loads the entire file into memory. For clips longer than ~10 min at 48kHz stereo this may cause OOM in WebView2. Mitigation (streaming decode) is out of scope for Phase 2.
3. **OfflineAudioContext channel count:** Fixed at 2 (stereo). Mono source files are automatically up-mixed by the Web Audio API. 5.1/surround source files will be down-mixed to stereo by the browser engine.
4. **assemble missing-WAV case:** Rust already handles `has_audio = audio_wav_path.exists()` — if `save_export_audio` is never called (e.g., `startRendering` throws), assemble produces a silent video. This is the safe fallback.
5. **App.tsx pre-existing 178 TS errors:** Unrelated to this phase; no action taken.
