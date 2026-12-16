import { loadPng, pngNow } from '../cabin/pngPixels.js';

// Desenhos de interface vindos de PNG (assets/ui, assets/mapicons e assets/road). Cada função não desenha nada
// enquanto a imagem não carregou.

const SILHOUETTES = ['chassis', 'consumable', 'engine', 'external', 'gun', 'medium', 'passive', 'servo', 'tires', 'transmission'];
const MAPS = ['random', 'dinoValley', 'hauntedVillage', 'fireFactory', 'neonTokyo', 'stadium', 'winterMountain', 'desert', 'beach', 'space', 'windCanyon', 'candyLand', 'stormSwamp', 'kingsRoad', 'piratePort', 'ashVolcano', 'fjord', 'marsColony', 'outback', 'stormPolder', 'toxicRefinery', 'coalMine', 'alps', 'amusementPark', 'worldsEnd', 'inferno', 'elAlamein', 'bocage', 'ruhrDam', 'dDay', 'stalingrad', 'pacificIsland'];
const LOCK_FRAMES = 8;

const ui = name => `assets/ui/${name}.png`;
const mapIcon = id => `assets/mapicons/${id}.png`;
const road = name => `assets/road/${name}.png`;
const paths = [
  ...SILHOUETTES.map(name => ui(`slot-${name}`)), ...MAPS.map(mapIcon), ...['card', 'card-selected', 'card-locked', 'cell-locked', 'lock'].map(ui),
  ...Array.from({ length: LOCK_FRAMES }, (_, i) => ui(`ammolock${i + 1}`)), ...['start-panel', 'start-red', 'start-yellow', 'start-green'].map(road),
];
for (const path of paths) loadPng(path).catch(() => {});

function draw(ctx, path, x, y, width, height, alpha = 1) {
  const image = pngNow(path);
  if (!image) return false;
  const smooth = ctx.imageSmoothingEnabled, before = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(image, Math.round(x), Math.round(y), width ?? image.width, height ?? image.height);
  ctx.globalAlpha = before;
  ctx.imageSmoothingEnabled = smooth;
  return true;
}

// Silhueta da categoria (pretas no original), pintada na cor pedida.
const tinted = new Map();
export function drawSilhouette(ctx, name, x, y, size, color) {
  const image = pngNow(ui(`slot-${name}`));
  if (!image) return;
  const key = `${name}:${color}`;
  if (!tinted.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const paint = canvas.getContext('2d');
    paint.drawImage(image, 0, 0);
    paint.globalCompositeOperation = 'source-in';
    paint.fillStyle = color;
    paint.fillRect(0, 0, canvas.width, canvas.height);
    tinted.set(key, canvas);
  }
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tinted.get(key), Math.round(x), Math.round(y), size, size);
  ctx.imageSmoothingEnabled = smooth;
}

// Silhueta no canto direito do cabeçalho de um painel.
export const panelMark = (ctx, panel, name, color) => drawSilhouette(ctx, name, panel.x + panel.width - 15, panel.y + 2, 12, color);

// Célula travada (sem saldo, arma sorteada): escurece com a trama do original e põe o cadeado.
export function drawLocked(ctx, box, bottom = 0) {
  const inner = { x: box.x + 1, y: box.y + 1, width: box.width - 2, height: box.height - 2 };
  if (!draw(ctx, ui('cell-locked'), inner.x, inner.y, inner.width, inner.height, 0.62)) {
    ctx.fillStyle = 'rgba(10, 10, 14, 0.62)';
    ctx.fillRect(inner.x, inner.y, inner.width, inner.height);
  }
  draw(ctx, ui('lock'), box.x + Math.floor(box.width / 2) - 6, box.y + Math.floor((box.height - bottom) / 2) - 6, 12, 12);
}

// Cadeado grande: `progress` 0 é fechado e 1 é aberto.
export function drawAmmoLock(ctx, centerX, y, progress) {
  const frame = 1 + Math.round(Math.max(0, Math.min(1, progress)) * (LOCK_FRAMES - 1));
  draw(ctx, ui(`ammolock${frame}`), centerX - 10, y, 20, 32);
}

// Fundo de carta do sorteio: `kind` é 'card', 'card-selected' ou 'card-locked'.
export const drawCardBack = (ctx, box, kind) => draw(ctx, ui(kind), box.x + 1, box.y + 1, box.width - 2, box.height - 2);

// Ícone redondo do mapa (12 x 12 vezes `scale`); 'random' é a bandeira.
export const drawMapIcon = (ctx, id, x, y, scale = 2) => draw(ctx, mapIcon(id), x, y, 12 * scale, 12 * scale);

// Semáforo da largada, centrado em `centerX`: `lamps` são as luzes acesas ('red', 'yellow', 'green').
export function drawStartLights(ctx, centerX, y, lamps, scale = 2) {
  const size = 32 * scale, x = centerX - size / 2;
  if (!draw(ctx, road('start-panel'), x, y, size, size)) return;
  for (const lamp of lamps) draw(ctx, road(`start-${lamp}`), x, y, size, size);
}
