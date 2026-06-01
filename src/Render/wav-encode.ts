/**
 * wav-encode.ts — Codifica um AudioBuffer em WAV PCM de 16-bit (estéreo).
 *
 * Puro/standalone: sem dependências externas.
 * Saída: string base64 (sem prefixo data-URI) do arquivo WAV.
 */

const WAV_HEADER_SIZE = 44;

/**
 * Escreve um cabeçalho WAV PCM (RIFF/WAVE/fmt/data) no DataView fornecido.
 */
function writeWavHeader(
  view: DataView,
  numChannels: number,
  sampleRate: number,
  numSamples: number,
): void {
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const chunkSize = 36 + dataSize;

  let o = 0;

  // ChunkID "RIFF"
  view.setUint8(o++, 0x52); view.setUint8(o++, 0x49);
  view.setUint8(o++, 0x46); view.setUint8(o++, 0x46);
  // ChunkSize
  view.setUint32(o, chunkSize, true); o += 4;
  // Format "WAVE"
  view.setUint8(o++, 0x57); view.setUint8(o++, 0x41);
  view.setUint8(o++, 0x56); view.setUint8(o++, 0x45);
  // Subchunk1ID "fmt "
  view.setUint8(o++, 0x66); view.setUint8(o++, 0x6d);
  view.setUint8(o++, 0x74); view.setUint8(o++, 0x20);
  // Subchunk1Size = 16 (PCM)
  view.setUint32(o, 16, true); o += 4;
  // AudioFormat = 1 (PCM linear)
  view.setUint16(o, 1, true); o += 2;
  // NumChannels
  view.setUint16(o, numChannels, true); o += 2;
  // SampleRate
  view.setUint32(o, sampleRate, true); o += 4;
  // ByteRate
  view.setUint32(o, byteRate, true); o += 4;
  // BlockAlign
  view.setUint16(o, blockAlign, true); o += 2;
  // BitsPerSample
  view.setUint16(o, bitsPerSample, true); o += 2;
  // Subchunk2ID "data"
  view.setUint8(o++, 0x64); view.setUint8(o++, 0x61);
  view.setUint8(o++, 0x74); view.setUint8(o++, 0x61);
  // Subchunk2Size
  view.setUint32(o, dataSize, true);
}

/**
 * Converte Float32 normalizado [-1, 1] para inteiro PCM de 16-bit com clamping.
 */
function floatTo16BitPCM(sample: number): number {
  const clamped = Math.max(-1, Math.min(1, sample));
  return clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
}

/**
 * Codifica um AudioBuffer (N canais, qualquer sampleRate) em WAV PCM 16-bit estéreo.
 * - Se o buffer tiver apenas 1 canal, duplica para L+R.
 * - Se tiver mais de 2 canais, usa apenas os dois primeiros.
 *
 * @returns Base64 puro (sem prefixo data-URI).
 */
export function audioBufferToWavBase64(buffer: AudioBuffer): string {
  const numChannels = 2; // sempre estéreo na saída
  const sampleRate = buffer.sampleRate;
  const numSamples = buffer.length;

  // Canais de origem (duplica mono; trunca se >2)
  const chL = buffer.getChannelData(0);
  const chR = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : chL;

  const dataSize = numSamples * numChannels * 2; // 2 bytes por amostra
  const totalSize = WAV_HEADER_SIZE + dataSize;

  const arrayBuf = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuf);

  writeWavHeader(view, numChannels, sampleRate, numSamples);

  // Escrita interleaved L, R
  let offset = WAV_HEADER_SIZE;
  for (let i = 0; i < numSamples; i++) {
    view.setInt16(offset, floatTo16BitPCM(chL[i]), true); offset += 2;
    view.setInt16(offset, floatTo16BitPCM(chR[i]), true); offset += 2;
  }

  // ArrayBuffer → base64 em chunks (evita stack overflow em buffers grandes)
  const bytes = new Uint8Array(arrayBuf);
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
