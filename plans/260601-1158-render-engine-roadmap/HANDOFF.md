# HANDOFF — WannaCut render engine work

**Updated:** 01/06/2026 14:33 · **Branch:** `feat/windows-port-render-engine` (NOT pushed)
**Repo:** `t:\TOOL_PYTHON\LDCut` (Windows, PowerShell). Run app: `.\run-dev.ps1`

## What this project is
WannaCut = open-core (AGPLv3) Tauri 2 + React 19 + Three.js video editor. The public repo withholds `src/Render/*` (engine) and the `wannacut-core` Python export submodule (404). We ported it to Windows and **rewrote the missing engine** ourselves. Full background: `docs/superpowers/specs/2026-06-01-render-engine-design.md`.

## Done & verified working (commits on the branch)
- `1c8168e` chore: Windows build (MSVC). build.rs rpath gated to Linux; `tauri.conf.json` `dragDropEnabled:false` (else WebView2 blocks in-app HTML5 drag-drop); `run-dev.ps1` puts ffmpeg/ffprobe on PATH. Rust uses MSVC toolchain (`rustup override`); Windows SDK 22621/26100 installed into VS BuildTools 2022. ffmpeg sidecar = `src-tauri/bin/ffmpeg-x86_64-pc-windows-msvc.exe`.
- `68925ad` feat(render): engine v1 — `src/Render/` (Render.tsx, draw-frame, clip-mesh, media-source, transform, text-texture, audio-offline). Video(`<video>`+VideoTexture, DOM-attached), image, text; transforms+fades; rAF render loop for smooth playback.
- `4e88465` fix: real GPU detect (PowerShell CIM), resilient `check_notifications`, notification effect runs once, workspace-set reload (fixes project create).
- `3e0b1ea` feat(render): **Phase 1** — standalone audio clips via `audio-playback.ts` (HTMLAudioElement pool); video mute gated by `topAudios`.
- `90d811c` fix: normalize `topAudios` (App passes a useState VALUE array|null in preview, renderBridge passes a REF in export) — restored audio.
- `bcaed7e` feat(render): **Phase 2** — `renderAudioOffline` (OfflineAudioContext mix → `wav-encode.ts` → `save_export_audio`). App export handler was already wired (save dialog + progress).
- `4123cb0` docs: roadmap (this folder).

**Confirmed by user:** preview renders video/image/text, smooth playback, audio (video + standalone), drag-drop, project create, GPU shows RTX 2060. Export runs (produces frames/audio/assembles) but see issues below.

## Open issues (next session)
1. **Export is very slow.** Cause: per-frame `canvas.toDataURL('image/png')` + `invoke('save_export_frame')` for EVERY frame at full res (192s clip ≈ 4600 frames). Optimization ideas: (a) send raw RGBA bytes (or JPEG) to Rust and encode PNG there instead of `toDataURL`; (b) batch/parallelize; (c) lower export resolution option. This is the priority perf item — consider a dedicated "export performance" task before/within Phase 6. Test exports with a SHORT timeline (~5s) meanwhile.
2. **React dev warning** `Internal React error: Expected static flag was missing` (react-dom-client.development.js:7710). Dev-only; likely conditional hooks in `App.tsx` or HMR artifact. Non-blocking (app works). Investigate in Phase 6 / confirm absent in `npm run tauri build`.

## Roadmap status (see plan.md)
- Phase 1 Audio ✅ · Phase 2 Export ✅ (works, needs perf) · Phase 3 Video effects ⬜ · Phase 4 Audio effects ⬜ · Phase 5 Compositing/transitions ⬜ · Phase 6 Performance ⬜ (fold in export-speed + React warning).

## Key contract facts (so you don't re-derive)
- Engine entry: `src/Render/Render.tsx` exports `drawFrame(ctx)` + `renderAudioOffline(...)` — signatures FIXED (renderBridge.tsx imports them).
- `ctx.topClips` is a REF (`.current`); `ctx.topAudios` is a VALUE in preview but a REF in export → `draw-frame.ts` normalizes both. `getInterpolatedValueWithFades(t,clip,prop)` props: opacity|volume(dB)|speed|zoom|position{x,y}|rotation3d{rot,rot3d}. Media at `${projectPath}/videos/${clip.name}`; URL via `convertFileSrc`. dB→linear via `dbToLinear` (media-source.ts).
- drawFrame MUST call `renderer.render` (App doesn't). Coord: px, x∈[0,W], y∈[0,−H], center (W/2,−H/2). Camera = PerspectiveCamera.
- Rust export cmds: `save_export_frame(projectPath,frameIndex,pngBase64)`, `save_export_audio(projectPath,wavBase64)`, `assemble_exported_video(projectPath,targetPath,fps,duration,width,height)` (ffmpeg sidecar). `cancel_export` exists.

## Workflow notes
- Each `src/Render/*` < 200 lines. Keep preview/export in parity. No mocks.
- Compile-check: `npx tsc --noEmit` then grep for `src/Render` (App.tsx has ~178 pre-existing errors — ignore). Vite build is transpile-only (won't catch TS types).
- `Cargo.toml` shows modified = CRLF only; ignore. `.claude/` is gitignored (local).
- Phases delegated to `fullstack-developer` subagents with the verified contract; reports in `plans/reports/`.
