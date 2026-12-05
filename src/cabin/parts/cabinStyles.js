import { CABIN_STYLES } from '../styles.js';

// Tipo de cabine, escolhido na garagem como as outras peças. A miniatura é a frente pintada do estilo, reduzida,
// com céu e pista atrás do vidro.

const THUMB = { width: 160, height: 90 };
const thumbs = {};

function paintThumb(id) {
  const canvas = document.createElement('canvas');
  canvas.width = THUMB.width;
  canvas.height = THUMB.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#8cb4d8';
  ctx.fillRect(0, 0, THUMB.width, THUMB.height * 0.6);
  ctx.fillStyle = '#4a4440';
  ctx.fillRect(0, THUMB.height * 0.6, THUMB.width, THUMB.height * 0.4);
  ctx.drawImage(CABIN_STYLES[id].paintFront(), 0, 0, THUMB.width, THUMB.height);
  return canvas;
}

const option = (id, name) => ({ name, image: () => (thumbs[id] ??= paintThumb(id)) });

export const CABIN_STYLE_OPTIONS = {
  modern: option('modern', 'Moderna'),
  classic: option('classic', 'Classica'),
};
