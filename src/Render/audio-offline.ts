/**
 * audio-offline.ts — Fase de áudio da exportação via OfflineAudioContext.
 *
 * Replica exatamente a cadeia de volume/fades do preview (syncAudioPlayback),
 * garantindo paridade entre preview e exportação.
 *
 * Limitação v1: playbackRate é constante (speed amostrado em clip.start).
 * Automação de speed ao longo do clipe está reservada para Phase 4.
 */

import { invoke } from "@tauri-apps/api/core";
import { readFile } from "@tauri-apps/plugin-fs";
import { dbToLinear } from "./media-source";
import { audioBufferToWavBase64 } from "./wav-encode";

const SAMPLE_RATE = 48_000;
// Intervalo de amostragem de volume (segundos) — paridade com preview 10ms.
const GAIN_SAMPLE_INTERVAL = 0.01;

type Interp = (time: number, clip: any, prop: string) => any;

/**
 * Lê um arquivo de mídia do disco via plugin-fs e decodifica como AudioBuffer.
 * Retorna null se o arquivo não puder ser lido ou decodificado.
 */
async function decodeMediaFile(
  ctx: OfflineAudioContext,
  filePath: string,
): Promise<AudioBuffer | null> {
  try {
    const bytes = await readFile(filePath);
    // readFile retorna Uint8Array; decodeAudioData precisa de ArrayBuffer.
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    return await ctx.decodeAudioData(arrayBuffer);
  } catch (err) {
    console.warn(`[AudioOffline] Não foi possível decodificar: ${filePath}`, err);
    return null;
  }
}

/**
 * Programa a automação de ganho (volume + fades) de um clip no GainNode.
 * Amostra getInterpolatedValueWithFades a cada GAIN_SAMPLE_INTERVAL segundos
 * no intervalo [clip.start, clip.start + clip.duration], exatamente como o
 * preview faz no syncAudioPlayback.
 */
function scheduleGainAutomation(
  gainNode: GainNode,
  clip: any,
  interp: Interp,
): void {
  const start: number = clip.start ?? 0;
  const dur: number = clip.duration ?? 0;
  const end = start + dur;

  // Limpa valor padrão antes de começar a automação.
  gainNode.gain.cancelScheduledValues(0);
  gainNode.gain.setValueAtTime(0, 0);

  for (let t = start; t <= end + GAIN_SAMPLE_INTERVAL; t += GAIN_SAMPLE_INTERVAL) {
    const tClamped = Math.min(t, end);
    const db = Number(interp(tClamped, clip, "volume"));
    const linear = dbToLinear(db);
    gainNode.gain.setValueAtTime(linear, tClamped);
  }
}

/**
 * renderAudioOffline — mixagem offline de todos os clips de áudio.
 *
 * Contrato (fixo, importado por renderBridge.tsx):
 *   renderAudioOffline(audioClips, duration, currentProjectPath, getInterpolatedValueWithFades)
 *
 * O próprio função persiste o WAV via invoke('save_export_audio').
 * exportVideo NÃO chama save_export_audio separadamente.
 */
export async function renderAudioOffline(
  audioClips: any[],
  duration: number,
  currentProjectPath: string,
  getInterpolatedValueWithFades: Interp,
): Promise<void> {
  if (duration <= 0) {
    console.warn("[AudioOffline] Duração inválida, pulando fase de áudio.");
    return;
  }

  const totalSamples = Math.ceil(SAMPLE_RATE * duration);
  const ctx = new OfflineAudioContext(2, totalSamples, SAMPLE_RATE);

  let anyDecoded = false;

  for (const clip of audioClips) {
    const filePath = `${currentProjectPath}/videos/${clip.name}`;

    const audioBuffer = await decodeMediaFile(ctx, filePath);
    if (!audioBuffer) continue; // arquivo com problema — não aborta o mix

    anyDecoded = true;

    // --- GainNode para automação de volume + fades ---
    const gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);

    scheduleGainAutomation(gainNode, clip, getInterpolatedValueWithFades);

    // --- BufferSourceNode ---
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;

    // v1: playbackRate constante (speed amostrado no início do clip).
    // TODO Phase4: implementar automação de speed com detune/playbackRate ao longo do clipe.
    const speed = Number(getInterpolatedValueWithFades(clip.start ?? 0, clip, "speed")) || 1;
    source.playbackRate.value = speed > 0 ? speed : 1;

    source.connect(gainNode);

    // Posicionamento na timeline:
    //   - when   = clip.start (início na timeline do projeto)
    //   - offset = clip.beginmoment (ponto inicial dentro do arquivo de mídia)
    //   - duration = clip.duration (duração do clip na timeline)
    const when: number = Math.max(0, clip.start ?? 0);
    const offset: number = Math.max(0, clip.beginmoment ?? 0);
    const clipDuration: number = clip.duration ?? 0;

    try {
      source.start(when, offset, clipDuration > 0 ? clipDuration : undefined);
    } catch (err) {
      console.warn(`[AudioOffline] source.start falhou para ${clip.name}:`, err);
    }
  }

  // Se nenhum clip decodificou, ainda escrevemos um WAV silencioso para que
  // assemble_exported_video tenha sempre um audio track (comportamento definido
  // em main.rs: has_audio = audio_wav_path.exists()).
  if (!anyDecoded) {
    console.warn("[AudioOffline] Nenhum clip de áudio decodificado. Escrevendo WAV silencioso.");
  }

  let rendered: AudioBuffer;
  try {
    rendered = await ctx.startRendering();
  } catch (err) {
    console.error("[AudioOffline] startRendering falhou:", err);
    // Não propaga — faz exportação continuar sem áudio (Rust trata has_audio=false).
    return;
  }

  const wavBase64 = audioBufferToWavBase64(rendered);

  await invoke("save_export_audio", {
    projectPath: currentProjectPath,
    wavBase64,
  });

  console.log("[AudioOffline] WAV salvo com sucesso.");
}
