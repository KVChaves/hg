import { VIEW } from '../config.js';
import { ctxText, textWidth } from '../art/font.js';
import { chamferRect } from './panelKit.js';

// Arte em pixels do mapa de percurso (ui/voteScreen.js): papel de mapa rodoviário, medalhões das corridas,
// estradas entre eles e as placas de metal presas nas faixas escuras de cima e de baixo.

export const INK = '#17151a';
const BAND = '#26242a', BAND_TOP = 28, BAND_BOTTOM = 328;

// Sorteio com semente: o papel sai igual em toda partida.
function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function fill(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

export function disc(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  for (let dy = -radius; dy <= radius; dy++) {
    const half = Math.floor(Math.sqrt((radius + 0.5) ** 2 - dy * dy));
    ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

function stroke(ctx, from, to, size, color, dash = 0) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
  for (let i = 0; i <= steps; i++) {
    if (dash && Math.floor(i / dash) % 2) continue;
    fill(ctx, color, from.x + (to.x - from.x) * i / steps - size / 2, from.y + (to.y - from.y) * i / steps - size / 2, size, size);
  }
}

// Estrada entre dois medalhões, com um leve zigue-zague desenhado à mão.
export function drawRoad(ctx, from, to, color, { bend = 3, dash = 0 } = {}) {
  const middle = [0.33, 0.66].map((t, i) => ({
    x: Math.round(from.x + (to.x - from.x) * t),
    y: Math.round(from.y + (to.y - from.y) * t + (i ? -bend : bend)),
  }));
  const points = [from, ...middle, to];
  for (let i = 0; i + 1 < points.length; i++) stroke(ctx, points[i], points[i + 1], 3, color, dash);
}

let paper = null;
function paintPaper() {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d'), random = seeded(7);
  const between = (lo, hi) => Math.round(lo + random() * (hi - lo));

  fill(ctx, '#cfca9f', 0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 26; i++) {                     // manchas claras e escuras do papel velho
    disc(ctx, between(0, VIEW.width), between(BAND_TOP, BAND_BOTTOM), between(10, 30), i % 2 ? 'rgba(236,231,196,.28)' : 'rgba(150,135,90,.08)');
  }
  for (const [cx, cy, spread] of [[270, 130, 30], [70, 180, 22], [545, 250, 38], [440, 80, 20], [190, 290, 26], [600, 100, 18]]) {   // bosques
    for (let i = 0; i < 7; i++) disc(ctx, cx + between(-spread, spread), cy + between(-spread / 2, spread / 2), between(6, 15), '#b3bc8c');
  }
  const roads = [[0, 205, 1, -0.45], [0, 232, 1, 0.12], [120, BAND_BOTTOM, 1, -0.9], [380, BAND_TOP, 1, 0.8], [330, 260, 1, 0.2], [450, BAND_BOTTOM, 1, -0.7], [0, 90, 1, 0.05]];
  roads.forEach(([x, y, dx, dy], index) => {         // estradas secundárias
    let point = { x, y };
    for (let i = 0, length = between(7, 14); i < length; i++) {
      const next = { x: point.x + dx * between(14, 24), y: point.y + Math.round(dy * 18) + between(-7, 7) };
      stroke(ctx, point, next, index < 3 ? 3 : 2, '#a9a785');
      point = next;
    }
  });
  for (const y of [40, 312]) {                       // rios nas bordas
    fill(ctx, '#6f9c93', 0, y, VIEW.width, 5);
    fill(ctx, '#8db5a8', 0, y + 1, VIEW.width, 2);
  }
  for (const x of [160, 320, 480]) {                 // dobras do papel
    fill(ctx, 'rgba(90,76,46,.22)', x, 0, 1, VIEW.height);
    fill(ctx, 'rgba(255,250,220,.35)', x + 1, 0, 1, VIEW.height);
  }
  for (let i = 0; i < 900; i++) fill(ctx, random() < 0.5 ? 'rgba(90,70,40,.16)' : 'rgba(255,250,225,.3)', between(0, VIEW.width), between(0, VIEW.height), 1, 1);
  for (let step = 0; step < 6; step++) {             // bordas escurecidas
    const color = 'rgba(70,52,28,.07)', width = 4 + step * 4;
    fill(ctx, color, 0, 0, width, VIEW.height);
    fill(ctx, color, VIEW.width - width, 0, width, VIEW.height);
  }
  // Faixas de metal com a borda rasgada.
  for (let x = 0; x < VIEW.width; x += 4) {
    const top = BAND_TOP + (random() < 0.12 ? between(3, 8) : between(0, 2));
    const bottom = BAND_BOTTOM - (random() < 0.12 ? between(3, 8) : between(0, 2));
    fill(ctx, 'rgba(40,30,18,.35)', x, top, 4, 2);
    fill(ctx, BAND, x, 0, 4, top);
    fill(ctx, 'rgba(40,30,18,.35)', x, bottom - 2, 4, 2);
    fill(ctx, BAND, x, bottom, 4, VIEW.height - bottom);
  }
  for (const x of [258, 328, 450, 516]) fill(ctx, INK, x, 0, 3, 8);       // cabos das placas
  for (const x of [284, 352]) fill(ctx, INK, x, 318, 4, 20);
  return canvas;
}

export function drawPaper(ctx) {
  paper ??= paintPaper();
  ctx.drawImage(paper, 0, 0);
}

// Placa de metal com a face colorida (botão vermelho, visor preto ou chapa cinza). Devolve a face.
export function drawPlate(ctx, box, { face, light, shade }) {
  chamferRect(ctx, box, 4, INK);
  chamferRect(ctx, { x: box.x + 1, y: box.y + 1, width: box.width - 2, height: box.height - 2 }, 3, '#55535b');
  const inner = { x: box.x + 5, y: box.y + 4, width: box.width - 10, height: box.height - 9 };
  chamferRect(ctx, { x: inner.x - 1, y: inner.y - 1, width: inner.width + 2, height: inner.height + 3 }, 3, INK);
  chamferRect(ctx, inner, 2, face);
  fill(ctx, light, inner.x + 2, inner.y, inner.width - 4, 1);
  fill(ctx, shade, inner.x + 2, inner.y + inner.height - 3, inner.width - 4, 3);
  return inner;
}

// Chicote de fios entre as duas placas de cima.
export function drawWires(ctx, x, y, width) {
  ['#8a2a26', '#2c3566', '#2e5a3a'].forEach((color, i) => fill(ctx, color, x, y + i * 7, width, 3));
  const middle = x + Math.floor(width / 2);
  fill(ctx, INK, middle - 7, y - 4, 14, 24);
  fill(ctx, '#55535b', middle - 5, y - 2, 10, 20);
  fill(ctx, INK, middle - 2, y + 1, 4, 14);
}

const RINGS = {
  wood: { rim: '#b4682c', light: '#e09a50', face: '#b98f6a' },
  target: { rim: '#8c3c30', light: '#bd6450', face: '#b08474' },
  silver: { rim: '#a9a9ac', light: '#e4e4e6', face: '#8f8d90' },
  gold: { rim: '#e0a020', light: '#ffd860', face: '#b07c58' },
  done: { rim: '#4c4a50', light: '#76747a', face: '#38363c' },
};

function drawFlames(ctx, cx, cy, radius, time) {
  for (let i = 0; i < 9; i++) {
    const x = cx - radius + Math.round(i * radius / 4);
    const base = cy - Math.round(Math.sqrt(Math.max(0, radius ** 2 - (x - cx) ** 2)));
    const height = 6 + Math.round(3 * Math.sin(time * 11 + i * 2.1));
    fill(ctx, INK, x - 3, base - height - 1, 6, height + 4);
    fill(ctx, '#f08a20', x - 2, base - height, 4, height + 3);
    fill(ctx, '#ffe060', x - 1, base - Math.floor(height / 2), 2, Math.floor(height / 2) + 3);
  }
}

// Medalhão de uma corrida. `kind` escolhe o aro; o miolo (ícone ou marca) quem desenha é a tela.
export function drawMedal(ctx, { x, y }, kind, { radius = 16, face, halo = null, flames = false, time = 0 } = {}) {
  const ring = RINGS[kind];
  disc(ctx, x, y + 2, radius + 1, 'rgba(60,45,20,.3)');
  if (flames) drawFlames(ctx, x, y, radius, time);
  if (halo) disc(ctx, x, y, radius + 4, halo);
  if (kind === 'gold') {                              // argola da medalha final
    fill(ctx, INK, x - 5, y - radius - 7, 10, 7);
    fill(ctx, ring.light, x - 4, y - radius - 6, 8, 5);
    fill(ctx, INK, x - 2, y - radius - 4, 4, 2);
  }
  disc(ctx, x, y, radius + 1, INK);
  disc(ctx, x, y, radius, ring.rim);
  disc(ctx, x - 1, y - 1, radius - 1, ring.light);
  disc(ctx, x, y, radius - 2, ring.rim);
  disc(ctx, x, y, radius - 3, INK);
  disc(ctx, x, y, radius - 4, face ?? ring.face);
}

export function drawMark(ctx, { x, y }, kind) {
  if (kind === 'target') {                            // mira
    fill(ctx, '#5a241c', x - 8, y - 1, 17, 2);
    fill(ctx, '#5a241c', x - 1, y - 8, 2, 17);
    disc(ctx, x, y, 3, '#d8c8b0');
    disc(ctx, x, y, 1, '#a8301a');
  } else if (kind === 'gold') {                       // bandeira quadriculada
    fill(ctx, INK, x - 8, y - 8, 2, 17);
    for (let i = 0; i < 12; i++) fill(ctx, (i + Math.floor(i / 4)) % 2 ? INK : '#fff4d0', x - 6 + (i % 4) * 4, y - 8 + Math.floor(i / 4) * 4, 4, 4);
  } else ctxText(ctx, '?', x - Math.floor((textWidth('?', 2) - 2) / 2), y - 7, '#3a383e', 2);
}

// Ponto de partida: um bloco de motor.
export function drawEngine(ctx, { x, y }) {
  disc(ctx, x, y + 2, 15, 'rgba(60,45,20,.3)');
  disc(ctx, x, y, 14, INK);
  for (const dx of [-9, 3]) { fill(ctx, '#77757c', x + dx, y - 13, 7, 6); fill(ctx, '#a5a3aa', x + dx, y - 13, 7, 2); }
  fill(ctx, '#55535b', x - 10, y - 7, 21, 8);
  fill(ctx, '#8c8a92', x - 10, y - 7, 21, 2);
  for (let i = 0; i < 5; i++) fill(ctx, '#8c8a92', x - 8 + i * 4, y + 2, 2, 8);
}

const CAR = [
  '.........#########..........',
  '........#oo#oooo#o#.........',
  '.......#ooo#oooo#oo#........',
  '..######ooo#oooo#ooo######..',
  '.#xxxxxxxxxxxxxxxxxxxxxxxx#.',
  '#xxxxxxxxxxxxxxxxxxxxxxxxxx#',
  '#xxx####xxxxxxxxxxx####xxxx#',
  '####oooo###########oooo####.',
  '....oooo...........oooo.....',
  '.....##.............##......',
];
const CAR_COLORS = { '#': INK, o: '#55535b', x: '#d8d4c8' };

export function drawCar(ctx, cx, bottom) {
  CAR.forEach((row, j) => [...row].forEach((pixel, i) => {
    if (pixel !== '.') fill(ctx, CAR_COLORS[pixel], cx - 14 + i, bottom - CAR.length + j, 1, 1);
  }));
}
