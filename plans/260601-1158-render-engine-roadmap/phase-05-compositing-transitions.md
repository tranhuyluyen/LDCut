# Phase 5 — Compositing & Transitions

**Priority:** Medium · **Status:** Not started · **Depends:** —

## Overview
Compositing polish: blend modes, clip transitions, and text shine — bringing the preview closer to a finished look.

## Scope
1. **Blend modes** (`clip.blendmode`: normal/overlay/screen/multiply/lineardodge):
   - Map to `THREE.Blending` / custom blend in the clip material. `multiply`/`screen`/`additive(lineardodge)` map to built-in blending; `overlay` needs a shader blend against the framebuffer (render-to-texture of layers below).
2. **Transitions** (`clip.transitions`; README roadmap: fade, cross dissolve, slide, zoom):
   - Implement at clip edges: drive opacity/position over the transition duration, or cross-fade overlapping clips. Start with fade-in/out and cross-dissolve.
3. **Text shine** (`clip.font_shine`: size/intensity/color):
   - Animated shimmer sweep over text via a shader overlay on the text plane; time-driven.

## Files
- Modify: `clip-mesh.ts` (blend mode on material; text shine pass), `transform.ts` (transition opacity/position), maybe `src/Render/transitions.ts`.

## Success criteria
- Blend modes visibly composite stacked clips; fade/cross-dissolve play smoothly at clip boundaries; text shine animates.

## Risks
- `overlay` and cross-dissolve need layered render-to-texture — more renderer plumbing; consider an `EffectComposer`/RT only when a clip actually needs it (keep simple clips cheap).
- Ordering interactions with Phase 3 effects (apply transition opacity after effects).
