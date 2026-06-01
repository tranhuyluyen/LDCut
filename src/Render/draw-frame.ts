import type * as React from "react";
import * as THREE from "three";
import { updateClipGroup, disposeClipGroup } from "./clip-mesh";
import { syncAudioPlayback } from "./audio-playback";

/**
 * drawFrame: atualiza a cena Three.js para representar a timeline em `ctx.time`
 * e renderiza. É o motor de preview (canvas em App.tsx) e também a fase de vídeo
 * da exportação (renderBridge passa um renderer offscreen).
 *
 * Contrato (verificado em App.tsx / renderBridge.tsx):
 * - A cena, o renderer e a câmera são criados pelo App; aqui só os usamos.
 * - O App NÃO chama renderer.render() — drawFrame deve renderizar.
 * - groupsRef: Map<clip.id, THREE.Group>; cada clip tem um grupo.
 * - Áudio: syncAudioPlayback gerencia HTMLAudioElement para clips de áudio
 *   standalone; áudio de vídeo é gateado pelo conjunto audível (topAudios).
 */

export interface RenderEngineContext {
  time: number;
  projectConfig: { width: number; height: number };
  currentProjectPath: string;
  sceneRef: React.MutableRefObject<THREE.Scene | null>;
  rendererRef: React.MutableRefObject<THREE.WebGLRenderer | null>;
  cameraRef: React.MutableRefObject<THREE.Camera | null>;
  topClips: React.MutableRefObject<any[]>;
  groupsRef: React.MutableRefObject<Map<string, THREE.Group>>;
  getInterpolatedValueWithFades: (time: number, clip: any, prop: string) => any;
  invoke: any;
  topAudios: React.MutableRefObject<any[]>;
  isPlaying?: boolean;
  settingsFolder?: string;
}

// ---------------------------------------------------------------------------
// Loop de render contínuo (rAF)
//
// O loop de preview do App chama drawFrame só ~10×/s (FPS_target=10). Isso deixa
// o vídeo travado. Enquanto está tocando, mantemos um requestAnimationFrame que
// re-renderiza a cena a ~60fps; a VideoTexture envia o frame mais recente do
// <video> a cada render, deixando o playback fluido. Pausado, o loop para e cada
// drawFrame (scrub) renderiza um quadro.
// ---------------------------------------------------------------------------
let rafId: number | null = null;
let loopTarget: { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.Camera } | null = null;

function startRenderLoop() {
  if (rafId !== null) return;
  const tick = () => {
    try {
      if (loopTarget) loopTarget.renderer.render(loopTarget.scene, loopTarget.camera);
    } catch { /* renderer pode ter sido descartado */ }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

function stopRenderLoop() {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
}

export async function drawFrame(ctx: RenderEngineContext): Promise<void> {
  const scene = ctx.sceneRef.current;
  const renderer = ctx.rendererRef.current;
  const camera = ctx.cameraRef.current;
  if (!scene || !renderer || !camera) return;

  const clips = ctx.topClips.current ?? [];
  const groups = ctx.groupsRef.current;
  const frame = { width: ctx.projectConfig.width, height: ctx.projectConfig.height };
  const isPlaying = !!ctx.isPlaying;

  // Conjunto de IDs audíveis (topAudios já filtrado pelo App: sem img/text,
  // respeita track-mute e clip-mute). Usado para gating de áudio de vídeo.
  // NOTA: no preview o App passa topAudios como VALOR (array|null, é um useState),
  // mas na exportação o renderBridge passa um ref ({current}). Normalizamos ambos.
  const rawAudios: any = ctx.topAudios as any;
  const audibleClips: any[] = Array.isArray(rawAudios) ? rawAudios : (rawAudios?.current ?? []);
  const audibleIds = new Set(audibleClips.map((c: any) => String(c.id)));

  // 1. Remove grupos de clips que não estão mais visíveis.
  const aliveIds = new Set(clips.map((c) => c.id));
  for (const [id, group] of groups) {
    if (!aliveIds.has(id)) {
      scene.remove(group);
      disposeClipGroup(group);
      groups.delete(id);
    }
  }

  // 2. Cria/atualiza um grupo por clip. A ordem em topClips define o empilhamento
  //    (clips posteriores ficam por cima via renderOrder).
  clips.forEach((clip, index) => {
    let group = groups.get(clip.id);
    if (!group) {
      group = new THREE.Group();
      groups.set(clip.id, group);
      scene.add(group);
    }
    try {
      updateClipGroup(
        group, clip, ctx.time, isPlaying,
        ctx.getInterpolatedValueWithFades, ctx.currentProjectPath, frame, index,
        audibleIds.has(String(clip.id)),
      );
    } catch (e) {
      console.error(`[Render] erro ao atualizar clip ${clip?.name}:`, e);
    }
  });

  // 3. Sincroniza áudio standalone (audio-type clips via HTMLAudioElement pool).
  //    isPlaying=false durante exportação → nenhum player iniciado (correto).
  try {
    syncAudioPlayback(
      audibleClips,
      ctx.time,
      isPlaying,
      ctx.currentProjectPath,
      ctx.getInterpolatedValueWithFades,
    );
  } catch (e) {
    console.error("[Render] erro em syncAudioPlayback:", e);
  }

  // 4. Renderiza o quadro.
  renderer.render(scene, camera);

  // 5. Mantém o loop contínuo só enquanto está tocando (vídeo fluido).
  loopTarget = { scene, renderer, camera };
  if (isPlaying) startRenderLoop();
  else stopRenderLoop();
}
