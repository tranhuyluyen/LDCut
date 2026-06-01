# WannaCut Render Engine (`src/Render/`) — Design Spec

**Date:** 01/06/2026
**Status:** Approved (v1 scope)
**Context:** `src/Render/*` is gitignored/withheld (open-core). The published repo cannot run because `src/renderBridge.tsx` imports `drawFrame` + `renderAudioOffline` from `./Render/Render` (missing). License is AGPLv3 → we rewrite the missing engine.

---

## 1. Contract (verified against source)

Consumers: `src/renderBridge.tsx` (preview + export) and `src/App.tsx` (preview loop).

The module **must export**:

```ts
// drawFrame: update the THREE scene to represent `time`, then render.
export async function drawFrame(ctx: RenderEngineContext): Promise<void>;
// renderAudioOffline: mix audio to WAV for export (v1: stub).
export async function renderAudioOffline(
  audioClips: any[], duration: number, currentProjectPath: string,
  getInterpolatedValueWithFades: (t: number, clip: any, prop: string) => any
): Promise<void>;
```

`RenderEngineContext` (renderBridge.tsx:7-21): `{ time, projectConfig{width,height}, currentProjectPath, sceneRef, rendererRef, cameraRef, topClips, groupsRef:Map<string,Group>, getInterpolatedValueWithFades, invoke, topAudios, isPlaying?, settingsFolder? }`.

### Verified facts
- **drawFrame MUST call `renderer.render(scene, camera)`** — App.tsx `newDrawFrame` (App.tsx:1794-1819) does not. Export calls render itself (renderBridge.tsx:128) so drawFrame should render only when an on-screen renderer is present; in export the offscreen renderer is passed and drawFrame's render is harmless/expected.
- **Audio playback in preview = App.tsx's `updateAudio()`** (App.tsx:1838), NOT drawFrame. v1 drawFrame ignores `topAudios`/`isPlaying`.
- **Scene/camera created by App.tsx** (App.tsx:1743-1773): WebGLRenderer(alpha,antialias), PerspectiveCamera fov45 at `(W/2, -H/2, zPos)`, `zPos=(H/2)/tan(fov·π/360)`, lookAt `(W/2,-H/2,0)`. drawFrame must not recreate them.
- **Coordinate system:** pixels. x∈[0,W] (0=left), y∈[0,-H] (0=top, -H=bottom). Frame center = `(W/2, -H/2, 0)`.
- **`getInterpolatedValueWithFades(timeFull, clip, type)`** (App.tsx:1444-1560), type ∈ `opacity|volume|speed|zoom|position|rotation3d`. Returns: opacity 0-1 (fade applied), volume dB, speed num(1), zoom num(1), position `{x,y}`px(def 0,0), rotation3d `{rot,rot3d}`(def 0,0). Clip-local time = `timeFull - clip.start`.
- **Clip type:** by name extension — image `.jpg/.jpeg/.png/.webp`, audio `.mp3/.wav/.ogg`, video `.mp4/.mkv/.avi/.mov`; else `clip.type==='text'`.
- **Clip fields used:** `id, name, start, duration, beginmoment, type, dimensions{x,y}, keyframes{opacity,volume,speed,zoom,position,rotation3d}, fadein/fadeout/fadeinAudio/fadeoutAudio, mute`. Text: `name(content), font, font_size, font_color, font_bgcolor, bg_dimetions{x,y}, font_shine`.
- **Backend cmds available:** `get_video_frame(path,time_ms)→data:jpeg;b64`, `get_preview_frame(path,time_ms,width)`, `get_image_data(path)→b64`, `get_waveform_data`, `save_export_frame`, `assemble_exported_video` (Rust+ffmpeg, no Python needed). `convertFileSrc` + assetProtocol(scope `*/**`) enabled → `<video>`/`<img>` can load asset files.

---

## 2. v1 Scope

**In:** display video/image/text per timeline; playback; transforms (position/zoom/rotation/opacity); fades; keyframes (via the provided interpolator). Preview video via HTML5 `<video>` + `THREE.VideoTexture` (hardware decode, smooth) using `convertFileSrc`.

**Out (deferred):** shader effects (glitch RGB, blur, camera shake, film grain, chromatic aberration); audio effects (pitch/alien/mic); full `renderAudioOffline`/export audio; blend modes; text shine shader.

---

## 3. Modules (each <200 lines)

| File | Responsibility |
|---|---|
| `Render/Render.tsx` | Public entry; re-export `drawFrame`, `renderAudioOffline` |
| `Render/draw-frame.ts` | Orchestrate: reconcile `groupsRef` with `topClips` (create/remove by `clip.id`); update each; `renderer.render()` |
| `Render/clip-mesh.ts` | Create/update `Mesh(PlaneGeometry, MeshBasicMaterial{map,transparent})` per clip; route by type |
| `Render/media-source.ts` | Manage `<video>` elements + `VideoTexture` (convertFileSrc), seek to mediaTime; image texture cache; dispose on group removal |
| `Render/text-texture.ts` | Draw text→canvas→`CanvasTexture` (font/size/color/bg box) |
| `Render/transform.ts` | Apply position/zoom/rotation/opacity from interpolator onto group + material; default contain-fit, centered |
| `Render/audio-offline.ts` | `renderAudioOffline` v1 stub (console.warn, resolve) |

### draw-frame flow
1. Guard scene/renderer/camera present.
2. Remove groups whose id ∉ topClips (dispose textures/video).
3. For each clip in `topClips.current`: get/create group keyed by `clip.id`; resolve type; build/update mesh via clip-mesh; for video compute `mediaTime = beginmoment + (time-clip.start)*speed`, seek `<video>`.
4. transform.ts applies transforms + opacity.
5. `renderer.render(scene, camera)`.

### Defaults (engine withheld → chosen)
- Media plane: **contain-fit** to frame preserving aspect, centered at `(W/2,-H/2)`.
- `position` = pixel offset (x right+, y up+ → subtract from screen-y). `zoom` = scale multiplier. `rot`/`rot3d` = **degrees** (rot→Z axis, rot3d→Y axis). `opacity`→material.opacity.

---

## 4. Git & Test

- Remove `/src/Render/*` and `/src/renderBridge.tsx` from `.gitignore` so the new engine is tracked.
- Test: `npm run tauri dev` (MSVC toolchain, `bin/` on PATH via `run-dev.ps1`), create project, add 1 video + 1 image + 1 text clip, verify preview render + playback.

---

## 5. Open questions / risks
- `topClips` population (visibility window) is App.tsx's `updatePreview` — assumed to contain only currently-visible clips. Verify at integration.
- `rotation3d` exact axis mapping & units not in source — chosen degrees; adjust if visual mismatch.
- Default media sizing (contain vs native dimensions) not specified by original — chosen contain-fit; revisit if clips look wrong.
- Video seek latency in `<video>` during fast scrub may lag; acceptable for v1 (preview loop is 10 FPS).
