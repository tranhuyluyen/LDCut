# Phase 6 — Performance & Robustness

**Priority:** Ongoing/last · **Status:** Not started · **Depends:** 1–5

## Overview
Harden the engine for real projects: precise sync, resource hygiene, and resolving carry-over warnings.

## Scope
- **Video sync:** use `video.requestVideoFrameCallback` to render exactly on new decoded frames (instead of a free-running rAF), reducing wasted renders and improving smoothness/sync. Fall back to rAF where unsupported.
- **Resource pooling / dispose audit:** ensure textures, geometries, materials, `<video>`/`<audio>` elements are disposed when clips leave (no leaks across long edits); pool video/image textures by source to avoid re-decode on scrub.
- **Render only when needed:** stop the rAF loop when paused (done) and when no video is visible; avoid rendering identical frames.
- **Multi-clip performance:** profile many overlapping clips; share a single shader program; cap concurrent `<video>` decoders.
- **React warning:** investigate "Expected static flag was missing" in `App.tsx` (conditional hooks / HMR artifact); confirm it's absent in a production build (`npm run tauri build`).
- **Memory:** verify long playback / repeated project open-close doesn't grow memory (DevTools heap).

## Files
- Modify: `media-source.ts` (rVFC + texture pooling), `draw-frame.ts` (render-when-needed), possibly `App.tsx` (React warning).

## Success criteria
- Smooth playback with several clips; flat memory over a long session; no console errors in a production build; export unaffected.

## Risks
- rVFC interacts with the export path (offscreen, no real playback) — keep export on the deterministic per-frame loop, use rVFC only for live preview.
