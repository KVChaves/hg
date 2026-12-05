import { pngNow } from '../../cabin/pngPixels.js';
import { useImage } from '../textures.js';

// Camadas de horizonte pintadas no céu do bioma (assets/horizon): linhas de árvores e silhueta de cidade.
// Chame dentro de `paintSky`; sem a imagem carregada, o céu fica como era.

const path = name => `assets/horizon/${name}.png`;
for (const name of ['trees-far', 'trees-close', 'city', 'city-lights']) useImage(path(name));

// Repete a imagem em volta do céu inteiro, com a base logo abaixo do horizonte. `lift` sobe a camada, `shift` desloca
// de lado e `tint` ([cor, força]) puxa a imagem para a cor do ar daquele mapa.
function paintLine(ctx, width, height, name, { size, lift = 0, shift = 0, tint, alpha = 1, mode = 'source-over' }) {
  const image = pngNow(path(name));
  if (!image) return;
  const copies = Math.max(1, Math.round(width / (image.width * size / image.height))), step = width / copies;
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = size;
  const paint = layer.getContext('2d');
  paint.imageSmoothingEnabled = false;
  const offset = ((shift % step) + step) % step;
  for (let i = -1; i < copies; i++) paint.drawImage(image, Math.round(offset + i * step), 0, Math.ceil(step), size);
  if (tint) {
    paint.globalCompositeOperation = 'source-atop';
    paint.globalAlpha = tint[1];
    paint.fillStyle = tint[0];
    paint.fillRect(0, 0, width, size);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = mode;
  ctx.drawImage(layer, 0, Math.round(height / 2 + 2 - size - lift));
  ctx.restore();
}

// Duas fileiras de árvores: a de trás mais baixa de contraste, quase na cor do ar.
export function paintTreeLine(ctx, width, height, { far, near }) {
  paintLine(ctx, width, height, 'trees-far', { size: 14, lift: 7, shift: 37, tint: far });
  paintLine(ctx, width, height, 'trees-close', { size: 17, tint: near });
}

// Prédios em duas distâncias, com as janelas acesas por cima.
export function paintCityLine(ctx, width, height, { far, near, lights = true }) {
  paintLine(ctx, width, height, 'city', { size: 50, lift: 4, shift: 61, tint: far, alpha: 0.85 });
  paintLine(ctx, width, height, 'city', { size: 34, tint: near });
  if (lights) paintLine(ctx, width, height, 'city-lights', { size: 34, mode: 'lighter' });
}
