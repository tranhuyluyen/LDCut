import * as THREE from "three";
import { convertFileSrc } from "@tauri-apps/api/core";

/**
 * Nguồn media cho engine de preview.
 *
 * Vídeo: usa um elemento <video> nativo (decodificação por hardware) exposto
 * como THREE.VideoTexture. Imagem: carrega via THREE.TextureLoader. Os arquivos
 * de mídia ficam em `<projectPath>/videos/<name>` e são servidos pelo asset
 * protocol do Tauri (convertFileSrc).
 */

/** Caminho do arquivo de mídia de um clip dentro do projeto. */
export function clipMediaPath(projectPath: string, name: string): string {
  return `${projectPath}/videos/${name}`;
}

/** Cria um <video> pronto para servir de textura (sem áudio: o App cuida do som). */
export function createVideoElement(url: string): HTMLVideoElement {
  const video = document.createElement("video");
  video.src = url;
  video.crossOrigin = "anonymous";
  video.muted = true;          // áudio do preview é tratado pelo App (updateAudio)
  video.loop = false;
  video.playsInline = true;
  video.preload = "auto";

  // O WebView2 só decodifica frames de um <video> conectado ao DOM. Mantemos o
  // elemento fora da tela (não display:none, que pausaria a decodificação).
  video.style.cssText = "position:fixed;left:-99999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(video);

  video.addEventListener("error", () => {
    console.error(`[Render] Falha ao carregar vídeo: ${url}`, video.error);
  });

  video.load(); // carrega o primeiro frame (evita textura preta antes do seek)
  return video;
}

/** Remove o <video> do DOM e libera o recurso. */
export function destroyVideoElement(video: HTMLVideoElement): void {
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.remove();
}

/** Textura de vídeo que se atualiza a cada render enquanto o vídeo decodifica. */
export function createVideoTexture(video: HTMLVideoElement): THREE.VideoTexture {
  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

const DRIFT_THRESHOLD = 0.3; // segundos de tolerância antes de re-sincronizar

/**
 * Sincroniza o <video> com o tempo da timeline.
 * - Tocando: deixa o vídeo correr (playbackRate = speed) e só corrige se houver
 *   desvio grande, evitando "stutter" por seeks contínuos.
 * - Pausado/scrubbing: faz seek direto para o frame alvo.
 */
export function syncVideo(
  video: HTMLVideoElement,
  mediaTime: number,
  isPlaying: boolean,
  speed: number,
): void {
  if (video.readyState < 1) return; // metadados ainda não carregados

  const target = Math.max(0, mediaTime);

  if (isPlaying) {
    video.playbackRate = speed > 0 ? speed : 1;
    if (Math.abs(video.currentTime - target) > DRIFT_THRESHOLD) {
      try { video.currentTime = target; } catch { /* fora de faixa */ }
    }
    if (video.paused) void video.play().catch(() => { /* autoplay bloqueado */ });
  } else {
    if (!video.paused) video.pause();
    if (Math.abs(video.currentTime - target) > 0.001) {
      try { video.currentTime = target; } catch { /* fora de faixa */ }
    }
  }
}

/** Carrega uma textura de imagem (cacheável pelo chamador via group.userData). */
export function loadImageTexture(url: string): THREE.Texture {
  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** Dimensões naturais conhecidas da textura, ou null se ainda não carregou. */
export function textureNaturalSize(
  texture: THREE.Texture | null,
): { w: number; h: number } | null {
  const img: any = texture?.image;
  if (!img) return null;
  const w = img.videoWidth ?? img.naturalWidth ?? img.width ?? 0;
  const h = img.videoHeight ?? img.naturalHeight ?? img.height ?? 0;
  return w > 0 && h > 0 ? { w, h } : null;
}

/**
 * Converte dB (0 = unidade, −100 = silêncio) para ganho linear [0..1].
 * Usado por audio-playback.ts e clip-mesh.ts (DRY).
 */
export function dbToLinear(db: number): number {
  if (!Number.isFinite(db)) return 1;
  return Math.max(0, Math.min(1, Math.pow(10, db / 20)));
}

export { convertFileSrc };
