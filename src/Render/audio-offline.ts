/**
 * renderAudioOffline — fase de áudio da exportação.
 *
 * v1 (stub): a exportação completa (mixagem offline + efeitos pitch/alien/mic +
 * gravação WAV) ainda não está implementada. Mantemos a assinatura exigida por
 * renderBridge.tsx para que o import resolva e o app rode; a exportação de áudio
 * será adicionada numa fase posterior.
 */
export async function renderAudioOffline(
  _audioClips: any[],
  _duration: number,
  _currentProjectPath: string,
  _getInterpolatedValueWithFades: (time: number, clip: any, prop: string) => any,
): Promise<void> {
  console.warn(
    "[Render] renderAudioOffline: exportação de áudio não suportada nesta versão (v1).",
  );
}
