import * as THREE from "three";

/**
 * Aplica as transformações de um clip ao seu grupo/mesh, lendo os valores
 * interpolados (com fades) fornecidos pelo App.
 *
 * Sistema de coordenadas (definido em App.tsx): pixels, x∈[0,W] (0=esquerda),
 * y∈[0,-H] (0=topo, -H=base). Centro do quadro = (W/2, -H/2).
 */

const DEG2RAD = Math.PI / 180;

type Interp = (time: number, clip: any, prop: string) => any;

export interface FrameSize {
  width: number;
  height: number;
}

/** Escala "contain": cabe a mídia no quadro preservando o aspecto. */
export function containFit(
  mediaW: number,
  mediaH: number,
  frame: FrameSize,
): { w: number; h: number } {
  if (mediaW <= 0 || mediaH <= 0) return { w: frame.width, h: frame.height };
  const scale = Math.min(frame.width / mediaW, frame.height / mediaH);
  return { w: mediaW * scale, h: mediaH * scale };
}

/**
 * Posiciona/escala/rotaciona o grupo e ajusta opacidade do material.
 * @param mesh plano unitário (PlaneGeometry 1×1) cujo scale define o tamanho.
 */
export function applyTransform(
  group: THREE.Group,
  mesh: THREE.Mesh,
  material: THREE.MeshBasicMaterial,
  clip: any,
  time: number,
  interp: Interp,
  frame: FrameSize,
  mediaW: number,
  mediaH: number,
): void {
  const zoom = Number(interp(time, clip, "zoom")) || 1;
  const opacity = Number(interp(time, clip, "opacity"));
  const pos = interp(time, clip, "position") || { x: 0, y: 0 };
  const rot = interp(time, clip, "rotation3d") || { rot: 0, rot3d: 0 };

  // Tamanho base "contain" no quadro; o mesh é um plano unitário escalado.
  const fit = containFit(mediaW, mediaH, frame);
  mesh.scale.set(fit.w, fit.h, 1);

  // Posição: centro do quadro + offset em pixels (y positivo = para baixo).
  group.position.set(
    frame.width / 2 + (Number(pos.x) || 0),
    -frame.height / 2 - (Number(pos.y) || 0),
    0,
  );

  // Zoom multiplica a escala do grupo; rotações em graus (rot→Z 2D, rot3d→Y 3D).
  group.scale.set(zoom, zoom, 1);
  group.rotation.set(
    0,
    (Number(rot.rot3d) || 0) * DEG2RAD,
    -(Number(rot.rot) || 0) * DEG2RAD,
  );

  material.opacity = Number.isFinite(opacity) ? opacity : 1;
  material.transparent = true;
}
