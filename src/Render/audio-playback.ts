import { clipMediaPath, convertFileSrc, dbToLinear } from "./media-source";
import { resolveClipType } from "./clip-mesh";

/**
 * Pool de HTMLAudioElement para clips de áudio standalone (.mp3/.wav/…).
 *
 * Um elemento por clip.id; criado na primeira vez que o clip entra no conjunto
 * audível, descartado quando sai. Espelha o ciclo de vida de createVideoElement
 * em media-source.ts mas sem textura (áudio puro).
 *
 * WebView2 (Windows): o elemento precisa estar conectado ao DOM para decodificar,
 * por isso fazemos appendChild (mesmo truque do vídeo).
 */

type Interp = (time: number, clip: any, prop: string) => any;

// Mapa global: clip.id → <audio>
const audioPool = new Map<string, HTMLAudioElement>();

const DRIFT_THRESHOLD = 0.3; // segundos — mesmo critério do syncVideo

/** Cria e conecta um <audio> ao DOM. */
function createAudioElement(url: string): HTMLAudioElement {
  const el = document.createElement("audio");
  el.src = url;
  el.crossOrigin = "anonymous";
  el.loop = false;
  el.preload = "auto";

  // Fora da tela mas conectado ao DOM (WebView2 exige conexão ao DOM).
  el.style.cssText =
    "position:fixed;left:-99999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  document.body.appendChild(el);

  el.addEventListener("error", () => {
    console.error(`[Render] Falha ao carregar áudio: ${url}`, el.error);
  });

  el.load();
  return el;
}

/** Remove o <audio> do DOM e libera o recurso. */
function destroyAudioElement(el: HTMLAudioElement): void {
  el.pause();
  el.removeAttribute("src");
  el.load();
  el.remove();
}

/**
 * Sincroniza um elemento <audio> com o tempo da timeline.
 * Mesmo heurístico do syncVideo: drift-correct >0.3s durante playback,
 * seek exato enquanto pausado.
 */
function syncAudioElement(
  el: HTMLAudioElement,
  mediaTime: number,
  isPlaying: boolean,
  speed: number,
  volume: number,
): void {
  if (el.readyState < 1) return; // metadados ainda não carregados

  el.volume = volume;
  el.playbackRate = speed > 0 ? speed : 1;

  const target = Math.max(0, mediaTime);

  if (isPlaying) {
    if (Math.abs(el.currentTime - target) > DRIFT_THRESHOLD) {
      try { el.currentTime = target; } catch { /* fora de faixa */ }
    }
    if (el.paused) void el.play().catch(() => { /* autoplay bloqueado */ });
  } else {
    if (!el.paused) el.pause();
    if (Math.abs(el.currentTime - target) > 0.001) {
      try { el.currentTime = target; } catch { /* fora de faixa */ }
    }
  }
}

/**
 * Ponto de entrada principal — chamado por draw-frame.ts a cada quadro.
 *
 * @param audibleClips  topAudios.current (já filtrado pelo App: sem imagens/texto,
 *                      respeitando track-mute + clip-mute).
 * @param time          Tempo atual da timeline (segundos).
 * @param isPlaying     Estado de playback.
 * @param projectPath   Caminho base do projeto (para construir a URL do arquivo).
 * @param interp        getInterpolatedValueWithFades do App.
 */
export function syncAudioPlayback(
  audibleClips: any[],
  time: number,
  isPlaying: boolean,
  projectPath: string,
  interp: Interp,
): void {
  // Filtra apenas clips de tipo "áudio" (vídeo fica no <video> via clip-mesh).
  const audioClips = audibleClips.filter(
    (c) => resolveClipType(c) === "audio",
  );

  const liveIds = new Set(audioClips.map((c) => String(c.id)));

  // Descarta elementos cujo clip saiu do conjunto audível.
  for (const [id, el] of audioPool) {
    if (!liveIds.has(id)) {
      destroyAudioElement(el);
      audioPool.delete(id);
    }
  }

  // Cria/sincroniza cada clip de áudio ativo.
  for (const clip of audioClips) {
    const id = String(clip.id);
    let el = audioPool.get(id);

    if (!el) {
      const url = convertFileSrc(clipMediaPath(projectPath, clip.name));
      el = createAudioElement(url);
      audioPool.set(id, el);
    }

    const speed = Number(interp(time, clip, "speed")) || 1;
    const db = Number(interp(time, clip, "volume"));
    const volume = dbToLinear(db);
    const mediaTime =
      (Number(clip.beginmoment) || 0) + (time - clip.start) * speed;

    syncAudioElement(el, mediaTime, isPlaying, speed, volume);
  }
}

/** Libera todos os elementos de áudio (ex.: ao fechar projeto). */
export function disposeAllAudio(): void {
  for (const el of audioPool.values()) {
    destroyAudioElement(el);
  }
  audioPool.clear();
}
