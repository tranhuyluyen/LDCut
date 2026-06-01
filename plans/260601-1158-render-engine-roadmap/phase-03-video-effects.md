# Phase 3 — Video Effects

**Priority:** Medium-high · **Status:** Not started · **Depends:** —

## Overview
Apply per-clip video effects from `clip.effects` (category `video`): `blur`, `glitch_rgb`, `glitch_flash`, `camera_shake`, `chromatic_aberration`, `film_grain`, `film_grain_dust`. Each effect carries an `intensity` (0–100) and may have extra params (shake: `vIntensity`/`hIntensity`/`frequency`).

## Approach
- Replace the clip plane's `MeshBasicMaterial` with a custom `ShaderMaterial` when `clip.effects` (video) is non-empty; otherwise keep the cheap basic material.
- Single fragment shader sampling the clip texture with uniforms per effect (toggled by intensity=0). Chain effects in the shader: blur → chromatic aberration → glitch RGB/flash → grain.
- `camera_shake`: not a texture effect — offset `group.position` by per-frame pseudo-noise (seeded by time × frequency), applied in `transform.ts`.
- Time-based effects (glitch flash, grain animation, shake) need a `uTime` uniform updated each render (the rAF loop already re-renders; pass elapsed time).
- Keep parity with export: effects run in `drawFrame`, so the offscreen export path applies them automatically.

## Files
- Create: `src/Render/effects/effect-shader.ts` (GLSL + uniform builder), `src/Render/effects/apply-effects.ts` (map `clip.effects` → uniforms).
- Modify: `clip-mesh.ts` (choose shader vs basic material, set uniforms), `transform.ts` (camera shake offset), `draw-frame.ts` (pass time).

## Success criteria
- Drag each effect onto a clip → visible in preview, intensity slider scales it, multiple effects stack, and the exported video shows the same result.

## Risks
- Shader complexity/perf with many clips — gate by intensity, compile one reusable program.
- Matching the original look is guesswork (engine withheld) — aim for plausible, tunable results; expose intensity mapping clearly.
