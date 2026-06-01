/**
 * Ponto de entrada do motor de render do WannaCut.
 *
 * Este módulo (open-core, antes ausente no repositório público) foi reescrito
 * sob a licença AGPLv3. Expõe exatamente o que renderBridge.tsx importa:
 *   - drawFrame: desenha/atualiza a cena Three.js para um instante da timeline.
 *   - renderAudioOffline: fase de áudio da exportação (v1: stub).
 *
 * Ver docs/superpowers/specs/2026-06-01-render-engine-design.md.
 */
export { drawFrame } from "./draw-frame";
export type { RenderEngineContext } from "./draw-frame";
export { renderAudioOffline } from "./audio-offline";
