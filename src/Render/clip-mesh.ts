import * as THREE from "three";
import {
  clipMediaPath, convertFileSrc, createVideoElement, createVideoTexture,
  dbToLinear, destroyVideoElement, loadImageTexture, syncVideo, textureNaturalSize,
} from "./media-source";
import { drawTextCanvas, createTextTexture, textStyleKey } from "./text-texture";
import { applyTransform, FrameSize } from "./transform";

/**
 * Cria e mantém o mesh (plano texturizado) de cada clip dentro do seu grupo.
 * Os recursos (texture, <video>, etc.) vivem em group.userData e seguem o ciclo
 * de vida do grupo — criados aqui, liberados em disposeClipGroup.
 */

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "bmp", "gif"];
const AUDIO_EXT = ["mp3", "wav", "ogg", "m4a", "aac"];
const VIDEO_EXT = ["mp4", "mkv", "avi", "mov", "webm"];

type ClipType = "video" | "image" | "text" | "audio";
type Interp = (time: number, clip: any, prop: string) => any;

interface ClipRes {
  type: ClipType;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  texture: THREE.Texture;
  video?: HTMLVideoElement;
  canvas?: HTMLCanvasElement;
  srcKey: string;
}

/** Tipo do clip: pelo campo `type`, senão pela extensão do nome. */
export function resolveClipType(clip: any): ClipType {
  if (clip.type === "text") return "text";
  const ext = String(clip.name ?? "").split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXT.includes(ext)) return "image";
  if (AUDIO_EXT.includes(ext)) return "audio";
  if (VIDEO_EXT.includes(ext)) return "video";
  return (clip.type as ClipType) ?? "video";
}

function buildMesh(texture: THREE.Texture): {
  mesh: THREE.Mesh; material: THREE.MeshBasicMaterial;
} {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, side: THREE.DoubleSide, depthTest: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, material };
}

function buildRes(clip: any, type: ClipType, projectPath: string, srcKey: string): ClipRes {
  let texture: THREE.Texture;
  let video: HTMLVideoElement | undefined;
  let canvas: HTMLCanvasElement | undefined;

  if (type === "video") {
    video = createVideoElement(convertFileSrc(clipMediaPath(projectPath, clip.name)));
    texture = createVideoTexture(video);
  } else if (type === "text") {
    canvas = drawTextCanvas(clip);
    texture = createTextTexture(canvas);
  } else {
    // image (e fallback). Áudio não tem visual, mas mantemos textura vazia.
    texture = loadImageTexture(convertFileSrc(clipMediaPath(projectPath, clip.name)));
  }

  const { mesh, material } = buildMesh(texture);
  return { type, mesh, material, texture, video, canvas, srcKey };
}

function disposeRes(res: ClipRes): void {
  res.texture.dispose();
  res.material.dispose();
  res.mesh.geometry.dispose();
  if (res.video) destroyVideoElement(res.video);
}

/** Cria/atualiza o mesh do clip e aplica suas transformações para `time`. */
export function updateClipGroup(
  group: THREE.Group,
  clip: any,
  time: number,
  isPlaying: boolean,
  interp: Interp,
  projectPath: string,
  frame: FrameSize,
  renderOrder: number,
  isAudible: boolean = true,
): void {
  const type = resolveClipType(clip);
  if (type === "audio") return; // sem visual

  const srcKey = type === "text" ? textStyleKey(clip) : String(clip.name ?? "");
  let res = group.userData.res as ClipRes | undefined;

  // (Re)constrói se ainda não existe ou se o tipo/fonte mudou.
  if (!res || res.type !== type || res.srcKey !== srcKey) {
    if (res) { group.remove(res.mesh); disposeRes(res); }
    res = buildRes(clip, type, projectPath, srcKey);
    group.add(res.mesh);
    group.userData.res = res;
  }

  res.mesh.renderOrder = renderOrder;

  // Atualização por tipo.
  if (type === "video" && res.video) {
    const speed = Number(interp(time, clip, "speed")) || 1;
    const mediaTime = (Number(clip.beginmoment) || 0) + (time - clip.start) * speed;
    syncVideo(res.video, mediaTime, isPlaying, speed);

    // Áudio do vídeo: silenciado se o clip não está no conjunto audível
    // (respeita track-mute + clip-mute via topAudios do App).
    // Volume em dB → linear via dbToLinear (DRY com audio-playback.ts).
    const db = Number(interp(time, clip, "volume"));
    res.video.muted = !isAudible;
    res.video.volume = dbToLinear(db);
  }

  // Dimensões naturais para o "contain fit" (fallback: clip.dimensions ou quadro).
  const natural = textureNaturalSize(res.texture)
    ?? (clip.dimensions ? { w: clip.dimensions.x, h: clip.dimensions.y } : null)
    ?? { w: frame.width, h: frame.height };

  applyTransform(group, res.mesh, res.material, clip, time, interp, frame, natural.w, natural.h);
}

/** Libera todos os recursos GPU/DOM de um grupo removido. */
export function disposeClipGroup(group: THREE.Group): void {
  const res = group.userData.res as ClipRes | undefined;
  if (res) disposeRes(res);
  group.userData.res = undefined;
}
