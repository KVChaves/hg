import { plotChampionStripe } from './championItems.js';
import { Raster } from '../../art/raster.js';
import { bayer, colorRamp, dither, hash, mix, vnoise } from '../../art/shade.js';
import { rasterText, textWidth } from '../../art/font.js';
import { ATLAS, frontPixel, REGION, rearPixel, sidePixel, topPixel } from './carAtlas.js';
import { CAR_SHAPES } from './carShapes.js';
import { factorySpec } from './carFactory.js';
import { SIGNATURE_PAINT } from './carSignaturePaint.js';
import { CLASSIC_PAINT } from './carClassicsPaint.js';

// Pintura dos carros em pixel art: padrão em blocos, vidros, caixas de roda, luzes e grafismos.

export const WHEEL_POSITIONS_Z = [-1.3, 1.35];
const WHEEL_ARCH_RADIUS = 0.45, WHEEL_ARCH_Y = 0.34;

function glassPalette({ color, level }) {
  const base = mix(color, 0, level);
  return [mix(base, 0, 0.62), mix(base, 0, 0.36), base, mix(base, 0xffffff, 0.12)];
}

// Pinturas dos adversários.
export const LIVERIES = [
  { primary: 0xc4c0b8, secondary: 0x98161e, rimColor: 0xb01820, pattern: 'digital', glyph: 0xe8e4dc },
  // Carros de assinatura (carShapes.js). Cada corrida sorteia quem veste o quê (game/opponents.js `dressField`).
  factorySpec('mach5'),
  factorySpec('bat89'),
  factorySpec('interceptor'),
  factorySpec('bat66'),
  factorySpec('herbie'),
  factorySpec('delorean'),
  factorySpec('db5'),
  factorySpec('f308'),
  factorySpec('deuce'),
  factorySpec('testarossa'),
  factorySpec('supra'),
  factorySpec('mcqueen'),
  { model: 'muscle', primary: 0x1c1f24, secondary: 0x2e8a2a, rimColor: 0x38a030, pattern: 'bands', glyph: 0xb8e040 },
  { model: 'wedge', primary: 0x24487e, secondary: 0xd0d4dc, rimColor: 0xd8d8e0, pattern: 'split', glyph: 0xe8c040 },
  { model: 'hatch', primary: 0xc89a20, secondary: 0x18181c, rimColor: 0xd0a020, pattern: 'bands', glyph: 0x18181c },
  { model: 'wagon', primary: 0x5e2472, secondary: 0xb0b0b8, rimColor: 0xc040d0, pattern: 'digital', glyph: 0xf0e0f8 },
  { model: 'muscle', primary: 0x8a8880, secondary: 0x6a3418, rimColor: 0xa05020, pattern: 'rust', glyph: 0xd8d0c0 },
  { model: 'wedge', primary: 0xd06420, secondary: 0x20140e, rimColor: 0xe07820, pattern: 'flames', glyph: 0xf8e0a0 },
];

const shades = colorRamp;

// Cada padrão diz se o pixel (x, y) da região usa a cor secundária. `region` é 'side' ou 'top'.
export const PATTERNS = {
  plain: () => false,
  digital: (x, y, seed) => vnoise((((x >> 2) << 2) + seed) / 18, ((y >> 1) << 1) / 9) > 0.54,
  bands: (x, y, seed) => Math.sin(((x >> 1) + (y >> 1) * 1.6 + seed) / 7) > 0.45,
  split: (x, y, seed) => (y >> 1) * 2 > 36 + Math.sin((x + seed) / 18) * 4,
  stripe: (x, y, seed, region) => (region === 'top' ? Math.abs(y - 24) < 8 : y > 46 && y < 52),
  checker: (x, y) => (((x >> 3) + (y >> 3)) & 1) === 1,
  rust: (x, y, seed) => vnoise((x + seed) / 7, y / 5) * 0.6 + vnoise((x + seed) / 26, y / 16) * 0.4 > 0.56,
  flames: (x, y, seed) => {
    const lick = Math.sin(x / 6 + seed) * 6 + Math.sin(x / 17) * 7;
    return y > 66 - (x / 256) * 44 + lick;
  },
  camo: (x, y, seed) => {
    const blocky = vnoise((((x >> 2) << 2) + seed * 3) / 22, ((y >> 2) << 2) / 11), fine = vnoise((x >> 1) / 6, (y >> 1) / 4 + seed);
    return blocky * 0.72 + fine * 0.28 > 0.55;
  },
  tiger: (x, y, seed) => {
    const wave = Math.sin((x + vnoise(x / 25 + seed, y / 8) * 28) / 6);
    return wave > 0.62 + vnoise(x / 9, y / 14 + seed) * 0.34;
  },
  racing: (x, y, seed, region) => (region === 'top' ? Math.abs(Math.abs(y - 24) - 6) < 3 : (y >= 39 && y < 43) || (y >= 46 && y < 50)),
  carbon: (x, y) => {
    const cell = ((x >> 2) + (y >> 2)) & 1;
    return cell ? ((x + y) & 2) === 0 : ((x - y + 64) & 2) === 0;
  },
  fade: (x, y) => bayer(x >> 1, y >> 1) < (x / 256 - 0.18) * 1.5,
  // As duas abaixo são lisas na base; o desenho entra por cima (plotStripes e plotVinyl).
  tricolor: () => false,
  vinyl: () => false,
};

// Acabamento da tinta: muda a paleta de tons e como o brilho se espalha pela lataria.
// `tone(x, y, brilho)` devolve o tom (0..1) e `dither` a força do pontilhado.
const FINISHES = {
  gloss: {
    palette: shades, dither: 0.6,
    tone: (x, y, b) => b + (hash(x >> 1, y >> 1) - 0.5) * 0.3,
  },
  matte: {
    palette: color => shades(mix(color, 0x7a7a7a, 0.1)), dither: 0.3,
    tone: (x, y, b) => 0.56 + (b - 0.56) * 0.4 + (hash(x >> 1, y >> 1) - 0.5) * 0.08,
  },
  metallic: {
    palette: shades, dither: 0.45,
    tone: (x, y, b) => b + (hash(x, y) - 0.5) * 0.46 + (hash(x * 7 + 3, y * 3 + 1) > 0.965 ? 0.55 : 0),
  },
  pearl: {
    palette: color => [mix(color, 0, 0.5), mix(color, 0, 0.24), color, mix(color, 0xfff8f0, 0.32), mix(color, 0xffffff, 0.62)], dither: 0.5,
    tone: (x, y, b) => b - 0.06 + Math.sin((x + y * 2) / 15) * 0.2 + (hash(x >> 1, y >> 1) - 0.5) * 0.14,
  },
  // Empoeirado: tinta fosca; a poeira e os riscos entram por cima (plotDust).
  dusty: {
    palette: color => shades(mix(color, 0x7a7a7a, 0.1)), dither: 0.3,
    tone: (x, y, b) => 0.56 + (b - 0.56) * 0.4 + (hash(x >> 1, y >> 1) - 0.5) * 0.08,
  },
  chrome: {
    palette: color => [mix(color, 0, 0.86), mix(color, 0, 0.55), mix(color, 0, 0.18), mix(color, 0xffffff, 0.38), mix(color, 0xffffff, 0.82)], dither: 0.5,
    tone: (x, y, b, ry) => 0.52 + 0.46 * Math.sin(ry / 4.5 + Math.sin(x / 38) * 1.3) + (b - 0.75) * 0.6,
  },
};

function paintedShade(spec, seed, brightness, region, regionY = 0) {
  const finish = FINISHES[spec.finish] ?? FINISHES.gloss;
  const primary = finish.palette(spec.primary), secondary = finish.palette(spec.secondary);
  const isSecondary = PATTERNS[spec.pattern] ?? PATTERNS.plain;
  return (x, y) => {
    const palette = isSecondary(x, y - regionY, seed, region) ? secondary : primary;
    return dither(x, y, finish.tone(x, y, brightness(x, y), y - regionY), palette, finish.dither);
  };
}

const DUST = 0x8a6a48, SCRATCH = 0x8a8886;

// Poeira subindo do assoalho: de `top` até `bottom` (pixels) ela vai fechando.
function dustBand(r, color, seed, width, top, bottom) {
  for (let x = 0; x < width; x++) {
    for (let y = top; y < bottom; y++) {
      const amount = (y - top) / (bottom - top);
      if (vnoise((x + seed) / 6, y / 4) < amount * 0.75) r.put(x, y, mix(color, DUST, 0.35 + amount * 0.3));
    }
  }
}

function plotDust(r, spec, seed) {
  dustBand(r, spec.primary, seed, REGION.side.width, REGION.side.y + 36, REGION.side.y + 56);
  for (const [z, y, length] of [[-1.7, 0.78, 0.28], [-0.2, 0.62, 0.4], [0.5, 0.82, 0.18], [1.8, 0.72, 0.24]]) {
    r.line(...sidePixel(z, y), ...sidePixel(z + length, y + 0.05), SCRATCH);
  }
}

// Faixas tricolores de corrida, do nariz à traseira, passando por fora dos vidros.
function plotStripes(r, spec) {
  const { front, roofFront, roofRear, rear } = CAR_SHAPES[spec.model].greenhouse;
  const open = CAR_SHAPES[spec.model].open;
  const spans = open ? [[-2.3, open.z0], [open.z1, 2.3]] : [[-2.3, front.z], [roofFront.z, roofRear.z], [rear.z, 2.3]];
  for (const [z0, z1] of spans) {
    for (const [x0, x1, color] of [[-0.22, -0.11, spec.secondary], [-0.11, 0.05, 0xf4f0e8], [0.05, 0.22, 0x2a58b0]]) {
      r.poly([topPixel(z0, x0), topPixel(z1, x0), topPixel(z1, x1), topPixel(z0, x1)], color);
    }
  }
}

// Adesivo de rua na lateral: respingos atrás, riscas de velocidade e o punho avançando para o nariz.
function plotVinyl(r, spec, seed) {
  const shape = points => points.map(([z, y]) => sidePixel(z, y));
  const [x0] = sidePixel(2.2, 0), [x1] = sidePixel(0.5, 0), [, y0] = sidePixel(0, 1.0), [, y1] = sidePixel(0, 0.4);
  for (let x = Math.floor(x0); x < x1; x++) {
    for (let y = Math.floor(y0); y < y1; y++) {
      if (vnoise((x + seed) / 5, y / 4) > 0.42 + (x - x0) / (x1 - x0) * 0.36) r.put(x, y, spec.secondary);
    }
  }
  const silver = 0xd0d4dc, shade = 0x6a7078, ink = 0x1a1a1e;
  for (const [y, from] of [[0.8, 0.75], [0.72, 0.95], [0.64, 0.85], [0.56, 0.65]]) r.line(...sidePixel(from, y), ...sidePixel(-0.75, y), silver, 2);
  r.poly(shape([[0.62, 0.7], [0.22, 0.46], [-0.1, 0.44], [-0.14, 0.64], [0.1, 0.66], [0.4, 0.82]]), shade);
  r.poly(shape([[0.1, 0.62], [-0.36, 0.64], [-0.44, 0.48], [-0.2, 0.42], [0.08, 0.46]]), silver);
  for (const z of [-0.36, -0.28, -0.2]) r.line(...sidePixel(z, 0.46), ...sidePixel(z, 0.62), ink);
  r.line(...sidePixel(-0.44, 0.56), ...sidePixel(-0.92, 0.62), silver, 2);
}

// Rosto de desenho no para-brisa: o vidro vira o branco dos olhos.
function plotEyes(r, spec) {
  const { front, roofFront } = CAR_SHAPES[spec.model].greenhouse, half = CAR_SHAPES[spec.model].glassHalf ?? 0.84;
  const z0 = front.z + 0.02, z1 = roofFront.z - 0.02, middle = z0 + (z1 - z0) * 0.5;
  r.poly([topPixel(z0, -half), topPixel(z1, -half), topPixel(z1, half), topPixel(z0, half)], 0xf4f4f0);
  r.poly([topPixel(z1 - 0.1, -half), topPixel(z1, -half), topPixel(z1, half), topPixel(z1 - 0.1, half), topPixel(z1 - 0.18, 0)], spec.primary);   // pálpebra
  for (const x of [-0.28, 0.28]) {
    const [cx, cy] = topPixel(middle, x);
    r.ellipse(cx, cy, 8, 4.2, 0x3a8ac8);
    r.ellipse(cx, cy, 4, 2.2, 0x08080a);
    r.put(cx + 2, cy - 2, 0xffffff);
  }
}

// Amostra do acabamento para a miniatura da garagem: uma chapa curva, clara em cima e escura embaixo.
export function paintFinishSample(r, finishId, color, width, height) {
  const finish = FINISHES[finishId] ?? FINISHES.gloss, palette = finish.palette(color);
  r.rect(0, 0, width, height, (x, y) => dither(x, y, finish.tone(x * 3, y * 2, 0.9 - y / (height * 1.4), y * 2), palette, finish.dither));
  if (finishId === 'dusty') dustBand(r, color, 3, width, Math.floor(height / 3), height);
}

function polygonFromSide(points) {
  return points.map(([z, y]) => sidePixel(z, y));
}

// Cada adesivo é desenhado em coordenadas locais, centrado em (0, 0), na escala `k` (1 = tamanho normal).
const DECALS = {
  crosses({ rect, k }) {
    for (const i of [-1, 0, 1]) { rect(i * 11 - 1, -5, 3, 11); rect(i * 11 - 4, -1, 9, 3); }
  },
  number({ text }) { text(); },
  bolt({ poly }) { poly([[2, -10], [-7, 1], [-1, 0], [-6, 11], [7, -2], [1, -1], [7, -10]]); },
  stars({ rect }) {
    for (const i of [-1, 0, 1]) { rect(i * 13 - 1, -5, 3, 11); rect(i * 13 - 5, -1, 11, 3); rect(i * 13 - 3, -3, 7, 7); }
  },
  bars({ poly }) {
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 7 - 5.5; poly([[x, 7.5], [x + 8, -7.5], [x + 11, -7.5], [x + 3, 7.5]]); }
  },
  skull({ rect, poly, dark }) {
    poly([[-7, -3], [-5, -8], [5, -8], [7, -3], [7, 2], [4, 2], [4, 7], [-4, 7], [-4, 2], [-7, 2]]);
    dark(-5, -4, 4, 4); dark(1, -4, 4, 4); dark(-1, 1, 2, 2); dark(-2, 4, 1, 3); dark(1, 4, 1, 3);
  },
  flag({ rect, dark }) {
    rect(-10, -9, 2, 19);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ((i + j) & 1 ? dark : rect)(-7 + i * 5, -9 + j * 5, 5, 5);
  },
  flame({ poly, light }) {
    poly([[0, -11], [5, -4], [7, 3], [0, 10], [-7, 3], [-5, -4], [-1, -5]]);
    light([[0, -2], [3, 3], [0, 8], [-3, 3]]);
  },
  chevrons({ poly }) {
    for (const i of [-1, 0, 1]) poly([[i * 9 - 6, -8], [i * 9, -8], [i * 9 + 6, 0], [i * 9, 8], [i * 9 - 6, 8], [i * 9, 0]]);
  },
  heart({ poly, light }) {
    poly([[0, 9], [-9, 0], [-10, -4], [-7, -8], [-3, -8], [0, -5], [3, -8], [7, -8], [10, -4], [9, 0]]);
    light([[-7, -5], [-4, -6], [-3, -3], [-6, -2]]);
  },
  crown({ poly, light, disc }) {
    poly([[-10, 7], [10, 7], [10, -6], [5, -1], [0, -9], [-5, -1], [-10, -6]]);
    light([[-10, 3], [10, 3], [10, 6], [-10, 6]]);
    for (const x of [-10, 0, 10]) disc(x, x === 0 ? -9 : -6, 2);
  },
  target({ disc }) {
    disc(0, 0, 10); disc(0, 0, 7.5, 'dark'); disc(0, 0, 5); disc(0, 0, 2.5, 'dark');
  },
  // Os quatro abaixo, no teto/capô, são pintados aqui; `roundel` e `bat` nas laterais viram placas (carSignature.js),
  // para o número não sair espelhado. `u` é a direita e `v` o pé do desenho.
  bigM({ poly, onTop }) {
    const points = [[-10, 9], [-7, -9], [-4, -9], [0, 0], [4, -9], [7, -9], [10, 9], [6, 9], [4, -1], [0, 7], [-4, -1], [-6, 9]];
    poly(onTop ? points.map(([u, v]) => [v, u]) : points);
  },
  roundel({ disc, text }) {
    disc(0, 0, 12);
    disc(0, 0, 9.5, 'gold');
    text(1);
  },
  bat({ poly, onTop, disc }) {
    const turn = points => poly(onTop ? points.map(([u, v]) => [-v, u]) : points);
    disc(0, 0, 11, 'light');
    turn([[-11, -1], [-5, -5], [-2, -2], [-1, -5], [0, -3], [1, -5], [2, -2], [5, -5], [11, -1], [7, 1], [4, 0], [2, 4], [0, 2], [-2, 4], [-4, 0], [-7, 1]]);
  },
  wings({ poly, light, disc }) {
    for (const side of [-1, 1]) {
      poly([[side * 2, -2], [side * 14, -8], [side * 13, -4], [side * 11, -1], [side * 12, 1], [side * 8, 4], [side * 2, 3]]);
      light([[side * 4, -1], [side * 12, -6], [side * 11, -4], [side * 4, 1]]);
    }
    disc(0, 0, 3);
  },
};

// Onde cada adesivo ficava antes da escolha de posição (modo "Padrão"): metros na lateral.
const AUTO_SPOT = {
  crosses: { z: 1.5, y: 0.74 }, number: { z: -0.2, y: 0.67 }, bolt: { z: 0.16, y: 0.65 }, stars: { z: 0.5, y: 0.69 }, bars: { z: 1.41, y: 0.7 },
  skull: { z: 0.2, y: 0.68 }, flag: { z: 0.2, y: 0.68 }, flame: { z: 0.2, y: 0.68 }, chevrons: { z: 1.4, y: 0.7 },
  lightning: { z: 0.3, y: 0.66 }, twin: { z: 0.17, y: 0.68 }, roundel: { z: 0.17, y: 0.68 }, bat: { z: 0.17, y: 0.65 }, bigM: { z: 0.1, y: 0.68 },
  heart: { z: 0.2, y: 0.68 }, crown: { z: 0.2, y: 0.69 }, target: { z: 0.15, y: 0.68 }, wings: { z: 0.15, y: 0.7 },
};
const SIDE_SPOTS = { door: { z: 0.1, y: 0.68 }, fender: { z: 1.5, y: 0.9 }, nose: { z: -1.5, y: 0.9 } };

export function decalSpot(spec) {
  if (spec.decal === 'lightning') return { region: 'side', ...AUTO_SPOT.lightning };
  const shape = CAR_SHAPES[spec.model].greenhouse;
  // O M gigante nasce no capô; no conjunto do Mach 5 ele fica sempre lá (o número vai nas portas).
  const spot = spec.decal === 'mach' || spec.decal === 'twin' || (spec.decal === 'bigM' && (spec.decalSpot ?? 'auto') === 'auto') ? 'hood' : spec.decalSpot ?? 'auto';
  if (spot === 'roof') return { region: 'top', z: (shape.roofFront.z + shape.roofRear.z) / 2 };
  if (spot === 'hood') return { region: 'top', z: (-2.1 + shape.front.z) / 2 };
  if (spot === 'trunk') return { region: 'top', z: (shape.rear.z + 2.2) / 2 };
  return { region: 'side', ...(SIDE_SPOTS[spot] ?? AUTO_SPOT[spec.decal]) };
}

// O M do Mach 5 cobrindo o capô inteiro, de pernas voltadas para o nariz.
const HOOD_M = [[-0.17, -2.05], [-0.6, -0.52], [-0.4, -0.52], [0, -1.18], [0.4, -0.52], [0.6, -0.52], [0.17, -2.05], [0.23, -1.02], [0, -1.62], [-0.23, -1.02]];
function plotHoodM(r, spec) {
  const windshield = CAR_SHAPES[spec.model].greenhouse.front.z + 0.03, k = spec.decalScale ?? 1;
  const along = z => windshield + (z + 0.52) / (2.05 - 0.52) * (windshield + 2.1);
  r.poly(HOOD_M.map(([x, z]) => topPixel(along(z), x * k)), spec.glyph ?? 0xd81c1c);
}

// Relâmpago varrendo a lateral da porta até a traseira, com contorno escuro.
function plotBolt(r, spec) {
  const color = spec.glyph ?? 0xf8c420;
  const bolt = [[-0.35, 0.34], [0.5, 0.72], [0.36, 0.76], [1.15, 0.98], [1.95, 0.9], [1.2, 0.82], [1.5, 0.68], [0.85, 0.66], [1.1, 0.46], [0.3, 0.52]];
  r.poly(bolt.map(([z, y]) => sidePixel(z, y)), color);
  for (let i = 0; i < bolt.length; i++) r.line(...sidePixel(...bolt[i]), ...sidePixel(...bolt[(i + 1) % bolt.length]), 0x14100c);
}

// Número no capô, em pé para quem olha o carro de frente. A textura do teto é deitada e tem outra escala em cada
// eixo, então o desenho é feito em metros e convertido ponto a ponto. O número das portas é placa (carSignature.js).
function plotHoodNumber(r, spec) {
  const k = spec.decalScale ?? 1, spot = decalSpot(spec), label = spec.decalNumber ?? '27';
  const [cx, cy] = topPixel(spot.z, 0), [zx] = topPixel(spot.z - 1, 0), [, xy] = topPixel(spot.z, 1);
  const perZ = zx - cx, perX = xy - cy, radius = 0.34 * k;
  const ink = spec.glyph ?? 0x14141a;
  r.ellipse(cx, cy, radius * perZ, radius * perX, ink);
  r.ellipse(cx, cy, (radius - 0.04) * perZ, (radius - 0.04) * perX, 0xf4f0e8);
  const step = 0.011 * k, fine = 4, width = textWidth(label, fine), tall = 7 * fine;
  rasterText({
    put(u, v) { r.rect(Math.round(cx + (v - tall / 2) * step * perZ), Math.round(cy - (u - width / 2) * step * perX), 1, 1, ink); },
  }, label, 0, 0, ink, fine, fine);
}

function plotDecal(r, spec) {
  if (spec.decal === 'lightning') { plotBolt(r, spec); return; }
  if (spec.decal === 'twin') { plotHoodNumber(r, spec); return; }
  if (spec.decal === 'mach' || (spec.decal === 'bigM' && decalSpot(spec).region === 'top' && spec.decalSpot !== 'roof' && spec.decalSpot !== 'trunk')) {
    plotHoodM(r, spec);
    return;
  }
  const draw = DECALS[spec.decal];
  if (!draw) return;
  const color = spec.glyph ?? mix(spec.secondary, 0xffffff, 0.75), k = spec.decalScale ?? 1;
  const spot = decalSpot(spec);
  const [ox, oy] = spot.region === 'top' ? topPixel(spot.z, 0) : sidePixel(spot.z, spot.y);
  const px = v => Math.round(v * k);
  if (spot.region === 'side' && (spec.decal === 'roundel' || spec.decal === 'bat')) return;
  const tools = {
    k,
    onTop: spot.region === 'top',
    rect: (x, y, w, h) => r.rect(Math.round(ox + x * k), Math.round(oy + y * k), Math.max(1, px(w)), Math.max(1, px(h)), color),
    dark: (x, y, w, h) => r.rect(Math.round(ox + x * k), Math.round(oy + y * k), Math.max(1, px(w)), Math.max(1, px(h)), 0x101012),
    poly: points => r.poly(points.map(([x, y]) => [ox + x * k, oy + y * k]), color),
    light: points => r.poly(points.map(([x, y]) => [ox + x * k, oy + y * k]), mix(color, 0xffffff, 0.55)),
    disc: (x, y, radius, tone) => r.disc(ox + x * k, oy + y * k, Math.max(1, radius * k), tone === 'dark' ? 0x101012 : tone === 'gold' ? 0xf8c828 : tone === 'light' ? 0xf4f0e8 : color),
    text(size = 2) {
      const scale = Math.max(1, Math.round(size * k)), label = spec.decalNumber ?? '27';
      rasterText(r, label, Math.round(ox - textWidth(label, scale) / 2), Math.round(oy - 3.5 * scale), color, scale, scale);
    },
  };
  draw(tools);
}

// Posições das janelas e colunas, derivadas da cabine de cada modelo.
function cabinLines({ front, roofFront, roofRear, rear }) {
  const pillar = (roofFront.z + roofRear.z) / 2 - 0.1;
  return { pillar, backOfFront: pillar + 0.12, roofY: roofFront.y - 0.05 };
}

// Friso na lateral, logo abaixo da linha de cintura.
function plotTrim(r, spec) {
  if (!spec.trim || spec.trim === 'none') return;
  const color = spec.trimColor ?? 0xe8e4dc;
  const [ax, ay] = sidePixel(-2.1, 0.5), [bx] = sidePixel(2.1, 0.5);
  if (spec.trim === 'line') r.line(ax, ay, bx, ay, color);
  else if (spec.trim === 'thick') r.line(ax, ay, bx, ay, color, 4);
  else if (spec.trim === 'double') { r.line(ax, ay - 3, bx, ay - 3, color); r.line(ax, ay + 2, bx, ay + 2, color); }
  else if (spec.trim === 'dashed') {
    for (let px = bx; px < ax; px += 14) r.rect(Math.round(px), Math.round(ay) - 1, 9, 3, color);
  } else if (spec.trim === 'zigzag') {
    for (let px = bx, up = true; px < ax; px += 6, up = !up) r.line(px, ay + (up ? -3 : 3), Math.min(ax, px + 6), ay + (up ? 3 : -3), color, 2);
  } else if (spec.trim === 'arches') {            // cintura, saia e o contorno das caixas de roda
    const shape = CAR_SHAPES[spec.model];
    const path = points => { for (let i = 0; i + 1 < points.length; i++) r.line(...sidePixel(...points[i]), ...sidePixel(...points[i + 1]), color, 2); };
    path(shape.stations.map(({ z, belt }) => [z, belt - 0.05]));
    path([[-2.2, 0.34], [2.2, 0.34]]);
    for (const z of WHEEL_POSITIONS_Z) {
      path(Array.from({ length: 9 }, (_, i) => [z - Math.cos(Math.PI * i / 8) * 0.5, 0.34 + Math.sin(Math.PI * i / 8) * 0.5]));
    }
  } else if (spec.trim === 'strakes') {           // tomada de ar com lâminas correndo pela porta
    r.poly(polygonFromSide([[0.5, 0.42], [0.95, 0.42], [0.95, 0.82], [0.62, 0.82]]), 0x08080a);
    for (const y of [0.46, 0.56, 0.66, 0.76]) {
      r.line(...sidePixel(-0.6, y - 0.03), ...sidePixel(0.62, y - 0.03), 0x1a1a1e, 2);
      r.line(...sidePixel(-0.6, y + 0.01), ...sidePixel(0.95, y + 0.01), color);
    }
  } else if (spec.trim === 'fade') {               // faixa grossa que se dissolve da frente para trás
    for (let px = Math.floor(bx); px < ax; px++) for (let py = Math.round(ay) - 3; py <= Math.round(ay) + 3; py++) {
      if (bayer(px >> 1, py >> 1) < (px - bx) / (ax - bx) * 1.2 - 0.1) r.put(px, py, color);
    }
  }
}

function paintSide(r, spec, seed) {
  const { x, y, width, height } = REGION.side;
  const shape = CAR_SHAPES[spec.model], { front, roofFront, roofRear, rear } = shape.greenhouse;
  const { pillar, backOfFront, roofY } = cabinLines(shape.greenhouse);
  const beltPixel = sidePixel(0, shape.beltAt(0))[1];
  r.rect(x, y, width, height, paintedShade(spec, seed, (_, py) => {
    const fromBelt = py - beltPixel;
    if (fromBelt < 0) return 0.82;                     // colunas e teto, mais iluminados
    return 0.74 - fromBelt / 58;
  }, 'side'));

  if (spec.finish === 'dusty') plotDust(r, spec, seed);
  if (spec.pattern === 'vinyl') plotVinyl(r, spec, seed);

  // vincos da carroceria
  const line = (z0, y0, z1, y1, color) => {
    const [ax, ay] = sidePixel(z0, y0), [bx, by] = sidePixel(z1, y1);
    r.line(ax, ay, bx, by, color);
  };
  const dark = mix(spec.primary, 0, 0.7);
  if (!shape.signature) line(-2.1, 0.72, 2.1, 0.74, mix(spec.primary, 0xffffff, 0.3));
  line(front.z + 0.03, 0.28, front.z + 0.03, front.y, dark);
  line(pillar + 0.06, 0.28, pillar + 0.06, shape.beltAt(pillar), dark);
  line(-2.2, 0.31, 2.2, 0.33, dark);
  line(0.05, 0.84, 0.25, 0.84, 0xa8a8a8);

  // vidros laterais
  const palette = glassPalette(spec.glass);
  const glass = (px, py) => dither(px, py, 0.72 - (py - 8) / 34, palette, 0.15);
  if (!shape.open) {
    r.poly(polygonFromSide([[front.z + 0.17, front.y + 0.04], [roofFront.z + 0.01, roofY], [pillar, roofY], [pillar, front.y + 0.04]]), glass);
    r.poly(polygonFromSide([[backOfFront, rear.y + 0.03], [backOfFront, roofY], [roofRear.z - 0.03, roofY], [rear.z - 0.23, rear.y + 0.03]]), glass);
  }

  plotTrim(r, spec);
  if (spec.champStripe) plotChampionStripe(r, spec.champStripe);
  const decalAtSide = decalSpot(spec).region === 'side';
  if (decalAtSide) plotDecal(r, spec);

  // caixas de roda
  for (const z of shape.noArches ? [] : WHEEL_POSITIONS_Z) {
    const [cx, cy] = sidePixel(z, WHEEL_ARCH_Y);
    const rx = WHEEL_ARCH_RADIUS / 4.7 * width, ry = WHEEL_ARCH_RADIUS / 1.35 * height;
    r.ellipse(cx, cy, rx, ry, 0x07070a);
  }

  // luzes laterais (os carros de assinatura têm as próprias)
  if (shape.signature) return;
  r.poly(polygonFromSide([[2.2, 0.72], [2.2, 0.9], [2.0, 0.92], [2.0, 0.74]]), 0xd81818);
  r.poly(polygonFromSide([[-2.18, 0.64], [-2.18, 0.72], [-1.98, 0.78], [-1.98, 0.7]]), spec.headlight);
}

function paintTop(r, spec, seed) {
  const { x, y, width, height } = REGION.top;
  r.rect(x, y, width, height, paintedShade(spec, seed, () => 0.86, 'top', y));

  const rect = (z0, z1, x0, x1, color) => {
    r.poly([topPixel(z0, x0), topPixel(z1, x0), topPixel(z1, x1), topPixel(z0, x1)], color);
  };
  const palette = glassPalette(spec.glass);
  const glass = (px, py) => dither(px, py, 0.5 + (px % 256) / 900, palette, 0.1);
  const { greenhouse: { front, roofFront, roofRear, rear }, open, glassHalf, signature } = CAR_SHAPES[spec.model];
  if (!open) {
    rect(front.z + 0.03, roofFront.z - 0.03, -(glassHalf ?? 0.84), glassHalf ?? 0.84, glass);
    rect(roofRear.z + 0.03, rear.z - 0.03, -(glassHalf ?? 0.8), glassHalf ?? 0.8, glass);
  }

  if (spec.front === 'face' && !open) plotEyes(r, spec);
  if (spec.pattern === 'tricolor') plotStripes(r, spec);
  if (spec.trim === 'arches') {
    for (const side of [-0.86, 0.86]) r.line(...topPixel(-2.0, side), ...topPixel(2.2, side), spec.trimColor ?? 0xe8e4dc);
  }
  if (spec.finish === 'dusty') {
    r.line(...topPixel(-1.7, -0.5), ...topPixel(-1.2, -0.62), SCRATCH);
    r.line(...topPixel(-0.9, 0.55), ...topPixel(-0.55, 0.4), SCRATCH);
  }
  if (decalSpot(spec).region === 'top') plotDecal(r, spec);

  // capô e porta-malas
  if (signature) return;
  const seam = mix(spec.primary, 0, 0.65);
  for (const side of [-0.72, 0.72]) {
    const [ax, ay] = topPixel(-2.1, side), [bx, by] = topPixel(front.z - 0.05, side);
    r.line(ax, ay, bx, by, seam);
  }
}

const HEADLIGHTS = {
  rect(r, pixel, rect, side, color) {
    rect(side * 0.42, 0.64, side * 0.72, 0.5, color);
    rect(side * 0.5, 0.6, side * 0.62, 0.54, mix(color, 0xffffff, 0.7));
  },
  round(r, pixel, rect, side, color) {
    const [cx, cy] = pixel(side * 0.57, 0.58);
    r.disc(cx, cy, 6, 0x101012);
    r.disc(cx, cy, 5, color);
    r.disc(cx, cy, 2, mix(color, 0xffffff, 0.7));
  },
  twin(r, pixel, rect, side, color) {
    for (const x of [0.46, 0.68]) {
      const [cx, cy] = pixel(side * x, 0.58);
      r.disc(cx, cy, 4, 0x101012);
      r.disc(cx, cy, 3, color);
      r.put(cx, cy, mix(color, 0xffffff, 0.8));
    }
  },
  slim(r, pixel, rect, side, color) {
    rect(side * 0.34, 0.63, side * 0.76, 0.57, color);
    rect(side * 0.5, 0.61, side * 0.68, 0.59, mix(color, 0xffffff, 0.7));
  },
  // Bravo: canto de dentro mais baixo, como uma sobrancelha franzida.
  angry(r, pixel, rect, side, color) {
    const quad = (x0, y0, x1, y1, x2, y2, x3, y3, c) => r.poly([pixel(side * x0, y0), pixel(side * x1, y1), pixel(side * x2, y2), pixel(side * x3, y3)], c);
    quad(0.36, 0.6, 0.78, 0.68, 0.76, 0.5, 0.38, 0.5, 0x101012);
    quad(0.4, 0.58, 0.74, 0.65, 0.73, 0.53, 0.41, 0.53, color);
    quad(0.52, 0.6, 0.68, 0.63, 0.68, 0.6, 0.52, 0.58, mix(color, 0xffffff, 0.7));
  },
  // Faixa de LED de ponta a ponta, com um ponto mais forte em cada canto.
  led(r, pixel, rect, side, color) {
    rect(side * 0.02, 0.63, side * 0.82, 0.59, 0x101012);
    rect(side * 0.04, 0.62, side * 0.8, 0.6, color);
    rect(side * 0.62, 0.64, side * 0.8, 0.57, mix(color, 0xffffff, 0.75));
  },
  covered(r, pixel, rect, side, color) {
    rect(side * 0.42, 0.66, side * 0.74, 0.5, 0x0c0c10);
    rect(side * 0.46, 0.62, side * 0.7, 0.57, color);
    for (const x of [0.5, 0.58, 0.66]) rect(side * x, 0.65, side * (x + 0.015), 0.52, 0x0c0c10);
  },
};

function paintCaps(r, spec) {
  const shade = shades(spec.primary);

  // traseira
  const rearRect = (x0, y0, x1, y1, color) => {
    r.poly([rearPixel(x0, y0), rearPixel(x1, y0), rearPixel(x1, y1), rearPixel(x0, y1)], color);
  };
  rearRect(-1, 1.5, 1, 0.15, (x, y) => dither(x, y, 0.42, shade, 0.7));
  rearRect(-0.84, 0.92, 0.84, 0.68, 0x0c0c10);
  for (const side of [-1, 1]) {
    const inner = side * 0.34, outer = side * 0.8;
    rearRect(inner, 0.9, outer, 0.7, 0xc01414);
    rearRect(side * 0.48, 0.86, side * 0.7, 0.75, 0xff4030);
  }
  rearRect(-0.26, 0.58, 0.26, 0.45, 0xb8b4a8);
  rearRect(-0.9, 0.42, 0.9, 0.34, 0x101012);

  // frente
  const frontRect = (x0, y0, x1, y1, color) => {
    r.poly([frontPixel(x0, y0), frontPixel(x1, y0), frontPixel(x1, y1), frontPixel(x0, y1)], color);
  };
  frontRect(-1, 1.5, 1, 0.15, (x, y) => dither(x, y, 0.5, shade, 0.7));
  frontRect(-0.5, 0.56, 0.5, 0.42, 0x08080a);
  for (const side of [-1, 1]) (HEADLIGHTS[spec.headlightShape] ?? HEADLIGHTS.rect)(r, frontPixel, frontRect, side, spec.headlight);
}

export function paintLivery(spec, seed) {
  const r = new Raster(ATLAS.width, ATLAS.height);
  paintSide(r, spec, seed);
  paintTop(r, spec, seed);
  paintCaps(r, spec);
  (SIGNATURE_PAINT[spec.model] ?? CLASSIC_PAINT[spec.model])?.(r, spec, seed);
  r.rect(REGION.solid.x, REGION.solid.y, REGION.solid.width, REGION.solid.height, spec.spoilerColor ?? mix(spec.secondary, 0, 0.2));
  return r.commit();
}

// Aros: friso na cor escolhida e miolo conforme o estilo.
export function paintRim(style, color) {
  const size = 32, c = size / 2;
  const r = new Raster(size, size);
  r.disc(c, c, c, 0x0a0a0c);
  r.ring(c, c, 15, 13.6, color);
  r.disc(c, c, 13, style === 'disc' || style === 'deep' ? mix(color, 0, 0.45) : style === 'hubcap' ? 0xb8bcc4 : 0x16181a);

  if (style === 'spokes') {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      r.line(c + Math.cos(a) * 5, c + Math.sin(a) * 5, c + Math.cos(a) * 12, c + Math.sin(a) * 12, i % 2 ? 0x5a605c : 0x868c86);
    }
  } else if (style === 'star') {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 - Math.PI / 2;
      r.line(c + Math.cos(a) * 4, c + Math.sin(a) * 4, c + Math.cos(a) * 13, c + Math.sin(a) * 13, 0x9aa49c, 3);
    }
  } else if (style === 'mesh') {
    for (let i = -12; i <= 12; i += 4) {
      r.line(c + i - 12, c - 12, c + i + 12, c + 12, 0x6a706c);
      r.line(c + i + 12, c - 12, c + i - 12, c + 12, 0x6a706c);
    }
    r.ring(c, c, 18, 13, 0x0a0a0c);
    r.ring(c, c, 15, 13.6, color);
  } else if (style === 'turbine') {
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      r.line(c + Math.cos(a) * 4, c + Math.sin(a) * 4, c + Math.cos(a + 0.7) * 13, c + Math.sin(a + 0.7) * 13, 0x9aa49c, 2);
    }
  } else if (style === 'deep') {
    r.ring(c, c, 12, 9.5, 0x9aa49c);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      r.disc(c + Math.cos(a) * 7, c + Math.sin(a) * 7, 1.4, 0x08080a);
    }
  } else if (style === 'split') {                 // cinco pares de raios finos
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      for (const offset of [-0.13, 0.13]) r.line(c + Math.cos(a) * 5, c + Math.sin(a) * 5, c + Math.cos(a + offset) * 13, c + Math.sin(a + offset) * 13, 0xa8b0aa);
    }
  } else if (style === 'hubcap') {                // calota lisa com anel na cor e fendas
    r.ring(c, c, 11, 9.5, color);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      r.line(c + Math.cos(a) * 6.5, c + Math.sin(a) * 6.5, c + Math.cos(a) * 8.5, c + Math.sin(a) * 8.5, 0x3a3e44, 2);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      r.disc(c + Math.cos(a) * 9, c + Math.sin(a) * 9, 1.6, 0x08080a);
    }
  }
  r.disc(c, c, 5.5, 0x9aa49c);
  r.disc(c, c, 2, 0x5a605c);
  return r.commit();
}
