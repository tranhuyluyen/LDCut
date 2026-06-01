# WannaCut — Render Engine Roadmap (post-v1)

**Created:** 01/06/2026 · **Branch base:** `feat/windows-port-render-engine`
**Context:** v1 done — Windows port + reimplemented `src/Render/` engine. Preview renders video/image/text, smooth playback (rAF loop), video audio, drag-drop, project create, GPU detect. See `docs/superpowers/specs/2026-06-01-render-engine-design.md`.

Goal: complete the editor to feature parity with the open-core README, prioritizing foundation → output → creative features → polish.

## Phases

| # | Phase | Goal | Status | Depends |
|---|-------|------|--------|---------|
| 1 | [Audio completeness](phase-01-audio-completeness.md) | Standalone audio clips (.mp3/.wav) play; unified volume/fade/mute for video+audio via `topAudios` | ⬜ Not started | — |
| 2 | [Export pipeline](phase-02-export-pipeline.md) | Implement `renderAudioOffline`; make Download produce a real video (frames → WAV → ffmpeg assemble) | ⬜ Not started | 1 |
| 3 | [Video effects](phase-03-video-effects.md) | Shader effects per `clip.effects`: blur, glitch RGB, camera shake, chromatic aberration, film grain | ⬜ Not started | — |
| 4 | [Audio effects](phase-04-audio-effects.md) | pitch / alien / microphone via Web Audio, in preview + offline export | ⬜ Not started | 1, 2 |
| 5 | [Compositing & transitions](phase-05-compositing-transitions.md) | Blend modes, fade/cross-dissolve transitions, text shine | ⬜ Not started | — |
| 6 | [Performance & robustness](phase-06-performance.md) | `requestVideoFrameCallback` sync, resource pooling/dispose audit, React warning, multi-clip perf | ⬜ Not started | 1–5 |

## Principles
- Keep each `src/Render/*` module < 200 lines; one concern each (KISS/DRY/YAGNI).
- Preview and export must stay in parity (same interpolator, same effect math).
- Verify each phase live in the running app before moving on; no mocks.
- The engine is the only consumer-facing contract: keep `drawFrame` / `renderAudioOffline` signatures stable for `renderBridge.tsx`.

## Known carry-over issues
- React dev warning "Expected static flag was missing" (App.tsx hooks / HMR) — investigate in Phase 6; non-blocking.
- `Cargo.toml` shows modified due to CRLF only — ignore.
