import * as THREE from 'three';
import { loadPng, pngNow } from '../cabin/pngPixels.js';

export function pixelTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function noiseTexture(base, variation, size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = (Math.random() - 0.5) * variation;
      ctx.fillStyle = `rgb(${base[0] + k | 0},${base[1] + k * 0.6 | 0},${base[2] + k * 0.5 | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = pixelTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Textura de chão ou estrada tirada de um PNG do jogo original. Declare no bioma com `image: useImage(caminho)`:
// a imagem começa a carregar ao abrir o jogo e, se ainda não chegou quando o mapa é montado, o bioma usa o ruído de sempre.
export const useImage = path => { loadPng(path).catch(() => {}); return path; };

// Troca as cores da imagem pelas do bioma: fica o desenho (claros e escuros) em volta da cor `base`.
function recolorize(canvas, base) {
  const ctx = canvas.getContext('2d'), data = ctx.getImageData(0, 0, canvas.width, canvas.height), px = data.data;
  const light = i => px[i] * 0.3 + px[i + 1] * 0.6 + px[i + 2] * 0.1;
  let mean = 0;
  for (let i = 0; i < px.length; i += 4) mean += light(i);
  mean /= px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    const k = 1 + (light(i) / mean - 1) * 0.6;
    px[i] = base[0] * k; px[i + 1] = base[1] * k; px[i + 2] = base[2] * k;
  }
  ctx.putImageData(data, 0, 0);
}

// `shade` escurece (menor que 1) ou clareia a imagem para combinar com a luz do bioma.
export function imageCanvas(path, size = 64, shade = 1, tint = null) {
  const image = pngNow(path);
  if (!image) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, size, size);
  if (tint) {                                        // multiplica a cor: a mesma imagem serve a mapas diferentes
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (shade !== 1) {
    ctx.globalCompositeOperation = shade < 1 ? 'source-atop' : 'lighter';
    ctx.fillStyle = shade < 1 ? `rgba(0,0,0,${1 - shade})` : `rgba(255,255,255,${shade - 1})`;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

export function surfaceTexture({ base, variation, image, shade, tint, recolor, size = 64 }) {
  const canvas = image && imageCanvas(image, size, shade, tint);
  if (!canvas) return noiseTexture(base, variation);
  if (recolor) recolorize(canvas, base);
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
