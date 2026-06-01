import * as THREE from "three";

/**
 * Renderiza clips de texto para um <canvas> 2D e expõe como THREE.CanvasTexture.
 * Suporta: conteúdo (clip.name), fonte (clip.font/font_size), cor (font_color),
 * fundo opcional (font_bgcolor + bg_dimetions). O efeito "shine" fica para depois.
 */

const PADDING = 24; // margem ao redor do texto quando não há caixa de fundo

/** Chave de cache: muda quando qualquer propriedade visível do texto muda. */
export function textStyleKey(clip: any): string {
  return [
    clip.name,
    clip.font,
    clip.font_size,
    clip.font_color,
    clip.font_bgcolor,
    clip.bg_dimetions?.x,
    clip.bg_dimetions?.y,
  ].join("|");
}

/** Desenha o texto do clip num canvas dimensionado para caber no conteúdo. */
export function drawTextCanvas(clip: any): HTMLCanvasElement {
  const text = String(clip.name ?? "");
  const fontSize = Number(clip.font_size) || 48;
  const fontFamily = clip.font || "sans-serif";
  const color = clip.font_color || "#FFFFFF";
  const bgColor = clip.font_bgcolor || null;
  const box = clip.bg_dimetions || null;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const fontSpec = `${fontSize}px "${fontFamily}"`;

  // Mede o texto para dimensionar o canvas (a menos que haja caixa explícita).
  ctx.font = fontSpec;
  const metrics = ctx.measureText(text || " ");
  const textW = Math.ceil(metrics.width);
  const lineH = Math.ceil(fontSize * 1.3);

  canvas.width = box ? Math.max(1, Math.ceil(box.x)) : textW + PADDING * 2;
  canvas.height = box ? Math.max(1, Math.ceil(box.y)) : lineH + PADDING * 2;

  // Re-aplica o estado após redimensionar (o resize limpa o contexto).
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  return canvas;
}

/** Cria uma CanvasTexture a partir do canvas de texto. */
export function createTextTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
