import { championStyle, STRIPE_MOTIFS } from '../../world/car/championItems.js';
import { Raster } from '../../art/raster.js';
import { bayer, mix } from '../../art/shade.js';
import { rasterText, textWidth } from '../../art/font.js';
import { FACTORY_LOOKS } from '../../world/car/carFactory.js';
import { paintFinishSample, PATTERNS, paintRim } from '../../world/car/carLivery.js';
import { paintTrapIcon } from '../../art/trapIcons.js';
import { createGunRig } from '../guns/gunRig.js';
import { paintNitroBottle, NITRO_SIZE } from '../../cabin/dashboard.js';
import { EXTINGUISHER_SIZE, paintExtinguisherTank } from '../../cabin/extinguisherTank.js';
import { CAR_SHAPES, finOutline, SPOILER_FINS } from '../../world/car/carShapes.js';

// Miniaturas das opções da garagem.

const W = 40, H = 28;
const CAR_SIDE = [[2, 21], [2, 16], [10, 14], [15, 8], [27, 8], [33, 14], [38, 15], [38, 21]];

function swatch(color) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x000000);
  r.rect(1, 1, W - 2, H - 2, color);
  return r.commit();
}

function carSide(r, yOffset = 0, color = 0x9a9aa0) {
  r.poly(CAR_SIDE.map(([x, y]) => [x, y + yOffset]), color);
}

function wheels(r, radius = 4, color = 0x18181c) {
  for (const x of [10, 30]) {
    r.disc(x, 27 - radius, radius, color);
    r.disc(x, 27 - radius, radius - 2, 0x8a8a90);
  }
}

function spoilerThumb(kind) {
  const r = new Raster(W, H);
  carSide(r);
  wheels(r);
  const gold = 0xd0a040;
  if (kind === 'bigwing') { r.line(6, 15, 5, 5, 0xa8a8b0); r.rect(0, 4, 13, 2, gold); r.rect(0, 2, 2, 6, gold); }
  if (kind === 'stockwing') r.poly([[1, 7], [4, 7], [14, 15], [2, 15]], gold);
  if (kind === 'shield') { r.rect(8, 4, 3, 11, 0xa8acb4); r.rect(9, 5, 1, 9, 0x5a5e68); }
  if (kind === 'finMach') r.poly([[2, 3], [18, 15], [3, 16]], gold);
  if (kind === 'finBat') r.poly([[1, 3], [10, 10], [20, 15], [3, 17], [5, 13], [1, 11], [4, 9]], gold);
  if (kind === 'finLong' || kind === 'finRockets') r.poly([[0, 7], [24, 15], [2, 16]], gold);
  if (kind === 'rockets' || kind === 'finRockets') for (const x of [8, 13, 18]) r.line(x, 14, x - 5, 5, 0xd8dce6, 2);
  const y = { lip: 12, duck: 13, wing: 9, twin: 7, gt: 4 }[kind];
  if (y !== undefined) {
    r.rect(4, 15 - (15 - y), 2, 15 - y, 0xd0a040);
    r.rect(0, y, 11, 2, 0xd0a040);
    if (kind === 'twin') r.rect(0, y + 3, 11, 2, 0xd0a040);
  }
  return r.commit();
}

// Traseira do carro com o escapamento da variante e a cor da chama que ele solta.
const EXHAUST_THUMB = {
  stock: { xs: [14, 26], size: 2, flame: [0xff7a18, 3] },
  muffled: { xs: [14, 26], size: 3, flame: [0x4a7aff, 2] },
  sport: { xs: [10, 15, 25, 30], size: 1, flame: [0xff6a18, 4] },
  drift: { xs: [20], size: 3, flame: [0x30e070, 5] },
  turbo: { xs: [13, 27], size: 3, flame: [0x3a6aff, 7] },
  explosive: { xs: [13, 27], size: 2, flame: [0xff2810, 8] },
  reaction: { xs: [12, 28], size: 2, flame: [0xc040ff, 5], mark: 0x8a30c0 },
  living: { xs: [14, 26], size: 2, flame: [0xd01010, 6], mark: 0xff3030 },
  afterburn: { xs: [20], size: 4, flame: [0xff8a20, 9], mark: 0x7a7a80 },
  backfire: { xs: [14, 26], size: 3, flame: [0xffd040, 3], mark: 0xfff0b0 },
  injection: { xs: [7, 33], size: 1, flame: [0x20c8e0, 6] },
  emergency: { xs: [27], size: 2, flame: [0xffa000, 5], mark: 0xf0c020 },
  converter: { xs: [17, 23], size: 2, flame: [0x30e060, 5], mark: 0x30e060 },
  armored: { xs: [14, 26], size: 2, flame: [0x5070ff, 5], mark: 0x8a9098 },
  combat: { xs: [9, 13, 27, 31], size: 1, flame: [0xff4020, 6], mark: 0xb02020 },
};
EXHAUST_THUMB.purge = EXHAUST_THUMB.converter;
EXHAUST_THUMB.overdrive = EXHAUST_THUMB.combat;
EXHAUST_THUMB.pounce = EXHAUST_THUMB.living;
function exhaustThumb(option) {
  const r = new Raster(W, H);
  const { xs, size, flame } = EXHAUST_THUMB[option.value] ?? EXHAUST_THUMB.stock;
  r.rect(4, 4, 32, 10, 0x6a6a72);                    // traseira da carroceria
  r.rect(7, 6, 26, 4, 0x2a2e38);                     // vidro traseiro
  r.rect(6, 11, 3, 2, 0xc02020);
  r.rect(31, 11, 3, 2, 0xc02020);                    // lanternas
  r.rect(4, 14, 32, 3, 0x34343a);                    // para-choque
  r.disc(8, 19, 3, 0x18181c);
  r.disc(32, 19, 3, 0x18181c);
  for (const x of xs) {
    r.rect(x - size, 17, size * 2, 3, 0x2a2a2e);     // cano
    r.rect(x - Math.ceil(size / 2), 20, Math.max(1, size), flame[1], flame[0]);   // chama
  }
  const { mark } = EXHAUST_THUMB[option.value] ?? {};
  if (mark) r.rect(16, 15, 8, 2, mark);              // detalhe do escapamento (escudo, faixa, catalisador)
  return r.commit();
}

// Frente do carro com o para-choque da variante.
function bumperThumb(id) {
  const r = new Raster(W, H);
  r.rect(9, 3, 22, 13, 0x6a6a72);                    // carroceria vista de frente
  r.rect(12, 5, 16, 6, 0x2a2e38);                    // para-brisa
  r.rect(10, 12, 4, 2, 0xf0e8b0);
  r.rect(26, 12, 4, 2, 0xf0e8b0);                    // faróis
  r.disc(11, 23, 3, 0x18181c);
  r.disc(29, 23, 3, 0x18181c);
  const dark = 0x34343a, gold = 0xd8b840, steel = 0xa8a8b0;
  if (id === 'stock') r.rect(9, 16, 22, 3, dark);
  if (id === 'sport') {
    r.rect(7, 20, 26, 2, dark);                      // splitter
    r.rect(5, 17, 3, 5, dark);
    r.rect(32, 17, 3, 5, dark);                      // aletas
    r.rect(13, 16, 14, 3, 0x1a1a1e);                 // entrada de ar
    for (const x of [15, 18, 21, 24]) r.rect(x, 16, 1, 3, gold);
  }
  if (id === 'steel') {
    r.rect(6, 15, 28, 2, steel);                     // tubo de cima
    r.rect(6, 20, 28, 2, steel);                     // tubo de baixo
    for (const x of [6, 19, 32]) r.rect(x, 15, 2, 7, steel);
    r.disc(12, 12, 2, gold);
    r.disc(28, 12, 2, gold);                         // faróis auxiliares
    r.rect(14, 22, 12, 2, 0x70747c);                 // protetor de cárter
  }
  if (id === 'explosive') {
    for (const y of [16, 19]) for (const x of [8, 11, 14, 17, 20, 23, 26, 29]) r.rect(x, y, 3, 3, 0xc02424);   // dinamites
    for (const x of [9, 15, 21, 27]) r.rect(x, 14, 1, 2, 0x1a1a1e);                                         // pavios
    r.rect(13, 16, 2, 6, gold);
    r.rect(25, 16, 2, 6, gold);                      // fitas
  }
  if (id === 'ram') {
    r.poly([[5, 21], [35, 21], [35, 17], [5, 17]], dark);
    r.poly([[3, 21], [37, 21], [20, 16]], 0x4a4a52);
    for (const x of [11, 20, 29]) r.poly([[x - 2, 17], [x + 2, 17], [x, 10]], gold);
  }
  if (id === 'absorber') {
    r.rect(4, 15, 32, 8, dark);
    r.disc(5, 19, 4, dark);
    r.disc(34, 19, 4, dark);
    r.rect(5, 17, 30, 1, gold);
    r.rect(5, 20, 30, 1, gold);
    for (const x of [10, 16, 22, 28]) r.rect(x, 17, 1, 4, gold);
    r.rect(4, 18, 2, 1, 0xc02424);
    r.rect(34, 18, 2, 1, 0xc02424);
  }
  BUMPER_THUMBS[{ slipBlade: 'flankPlate', salvage: 'static', huntMirror: 'ballisticPlate' }[id] ?? id]?.(r, { dark, gold, steel });
  return r.commit();
}

// Peças atuais (as de cima são de peças que saíram do jogo e ficam guardadas).
const BUMPER_THUMBS = {
  hoodGuard(r, { dark, steel, gold }) {
    r.rect(8, 18, 24, 4, dark);
    for (const x of [9, 14, 19, 24, 29]) r.rect(x, 8, 2, 12, steel);
    r.rect(8, 8, 24, 2, gold);
    r.rect(8, 13, 24, 1, gold);
  },
  leech(r, { dark, steel }) {
    r.rect(8, 16, 24, 4, dark);
    for (let x = 9; x < 32; x += 3) r.poly([[x, 20], [x + 2, 20], [x + 1, 24]], steel);   // presas
    r.rect(6, 12, 3, 6, 0x8a0c10);
    r.rect(31, 12, 3, 6, 0x8a0c10);
  },
  saw(r, { dark, steel }) {
    r.rect(8, 16, 24, 3, dark);
    for (const x of [5, 35]) { r.disc(x, 18, 4, steel); r.disc(x, 18, 1, 0x3a3a40); }
  },
  shove(r, { dark, gold }) {
    r.poly([[3, 22], [37, 22], [35, 15], [5, 15]], dark);
    for (const x of [10, 17, 23, 30]) r.rect(x, 16, 1, 6, gold);
    r.rect(3, 22, 34, 2, 0x141418);
  },
  thorns(r, { dark, steel }) {
    r.rect(8, 15, 24, 6, dark);
    for (let x = 9; x < 32; x += 4) r.poly([[x, 15], [x + 2, 15], [x + 1, 10]], steel);
    for (let x = 11; x < 32; x += 4) r.poly([[x, 21], [x + 2, 21], [x + 1, 25]], steel);
  },
  static(r, { dark }) {
    r.rect(8, 17, 24, 3, dark);
    for (const x of [12, 28]) {
      for (let y = 9; y < 17; y += 2) r.rect(x - 2, y, 5, 1, 0xc07a3a);
      r.rect(x, 3, 1, 6, 0xa8a8b0);
      r.disc(x, 3, 2, 0x60c8ff);
    }
  },
  shockPlate(r, { dark, gold }) {
    r.poly([[5, 23], [35, 23], [33, 14], [7, 14]], dark);
    r.rect(7, 18, 26, 1, gold);
    for (const x of [10, 16, 24, 30]) r.put(x, 21, 0xa8a8b0);
  },
  flankPlate(r, { dark, gold }) {
    r.rect(9, 16, 22, 3, dark);
    for (const x of [3, 34]) { r.rect(x, 8, 3, 12, dark); r.rect(x, 10, 3, 1, gold); }
  },
  ballisticPlate(r, { dark, steel, gold }) {
    r.rect(7, 9, 26, 13, dark);
    r.rect(9, 17, 22, 4, steel);
    r.rect(10, 12, 20, 1, 0x000000);                 // fresta
    r.rect(7, 9, 26, 1, gold);
  },
  reactive(r, { dark }) {
    r.rect(8, 19, 24, 3, dark);
    for (const x of [11, 20, 29]) { r.rect(x - 3, 15, 6, 4, 0x2a6ad8); r.rect(x - 1, 14, 2, 1, 0xd8b840); }
  },
  marker(r, { dark, gold }) {
    r.rect(8, 16, 24, 4, dark);
    r.rect(17, 15, 6, 6, gold);
    r.disc(20, 18, 2, 0xc02424);
    for (const x of [10, 30]) r.rect(x - 1, 14, 3, 3, gold);
  },
  thief(r, { dark, steel }) {
    r.rect(8, 17, 24, 3, dark);
    r.rect(14, 13, 12, 4, 0x2a6ad8);
    for (const x of [11, 29]) r.rect(x, 18, 1, 7, steel);
  },
};

// Vidro de frente, no tom da película, com o detalhe da variante.
function glassThumb({ id: option, value }) {
  const id = { scope: 'rearGuard', closeGlass: 'butcher' }[option] ?? option;   // peças novas com o desenho de peças que saíram
  const r = new Raster(W, H);
  const pane = mix(0x6c8aa6, 0, value);
  r.poly([[6, 24], [11, 5], [29, 5], [34, 24]], 0x6a6a72);
  r.poly([[9, 22], [13, 7], [27, 7], [31, 22]], pane);
  if (id === 'light') { r.rect(10, 4, 20, 3, 0x1a1a1e); r.rect(7, 8, 2, 14, 0x1a1a1e); r.rect(31, 8, 2, 14, 0x1a1a1e); }   // pala e calhas
  if (id === 'medium') { r.rect(6, 8, 3, 2, 0x1a1a1e); r.rect(31, 8, 3, 2, 0x1a1a1e); r.rect(9, 22, 22, 1, 0xa8a8b0); }
  if (id === 'dark') {                                // barras de reforço cruzadas
    for (let i = 0; i < 16; i++) { r.rect(12 + i, 22 - Math.round(i * 0.9), 1, 2, 0xa8a8b0); r.rect(27 - i, 22 - Math.round(i * 0.9), 1, 2, 0xa8a8b0); }
    r.rect(9, 22, 22, 2, 0xa8a8b0);
  }
  if (id === 'black') { r.poly([[6, 24], [11, 5], [14, 5], [10, 24]], 0x0c0c10); r.poly([[34, 24], [29, 5], [26, 5], [30, 24]], 0x0c0c10); }
  if (id === 'hunter') { r.rect(13, 7, 14, 2, 0xc82020); r.rect(24, 3, 4, 2, 0x1a1a1e); r.put(23, 3, 0xff3030); }
  if (id === 'butcher') { r.line(9, 22, 13, 7, 0x6a0a0e, 2); r.line(31, 22, 27, 7, 0x6a0a0e, 2); r.rect(5, 12, 2, 3, 0xa8a8b0); r.rect(33, 12, 2, 3, 0xa8a8b0); }
  if (id === 'chase') { r.disc(20, 13, 4, 0xd8b840); r.disc(20, 13, 3, pane); r.rect(20, 9, 1, 9, 0xd8b840); r.rect(16, 13, 9, 1, 0xd8b840); }
  if (id === 'rearGuard') { r.rect(1, 12, 4, 6, 0x1a1a1e); r.rect(2, 13, 2, 4, 0xb8d0e0); r.rect(35, 12, 4, 6, 0x1a1a1e); r.rect(36, 13, 2, 4, 0xb8d0e0); }
  if (id === 'laminated') { for (const k of [0, 3]) { r.line(9 + k, 22 - k, 13 + k / 2, 7 + k, 0x9ac8d8); r.line(31 - k, 22 - k, 27 - k / 2, 7 + k, 0x9ac8d8); r.rect(13, 7 + k, 14, 1, 0x9ac8d8); } }
  if (id === 'impactGlass') { for (const x of [10, 15, 20]) { r.line(x, 22, x + 10, 7, 0xa8a8b0); r.line(x + 10, 22, x, 7, 0xa8a8b0); } }
  if (option === 'markGlass') { r.disc(20, 14, 5, 0xc82020); r.disc(20, 14, 3, pane); r.rect(13, 14, 14, 1, 0xc82020); r.rect(20, 7, 1, 14, 0xc82020); }
  if (id === 'podium') { r.rect(12, 4, 16, 2, 0xd8b040); for (const x of [13, 17, 20, 23, 26]) r.rect(x, x === 20 ? 0 : 2, 1, x === 20 ? 4 : 2, 0xd8b040); }
  return r.commit();
}

function heightThumb(picked) {
  const option = { ...picked, id: { longTravel: 'hydraulic', gyro: 'pendulum', ambush: 'counterweight' }[picked.id] ?? picked.id };
  const r = new Raster(W, H);
  const offset = Math.round(-option.value * 30);
  wheels(r);
  carSide(r, offset);
  if (option.id === 'slammed' || option.id === 'low') r.rect(11, 19 + offset, 18, option.id === 'slammed' ? 3 : 2, 0x1a1a1e);   // saia lateral
  if (option.id === 'high' || option.id === 'lifted') {
    r.rect(3, 22 + offset, 6, 2, 0x9aa0aa);          // protetor de cárter
    r.rect(31, 18 + offset, 2, 6, 0x141418);         // para-lama de borracha
  }
  if (option.id === 'lifted') {
    r.rect(15, 6 + offset, 12, 2, 0x1a1a1e);         // barra de faróis
    for (const x of [17, 20, 23, 26]) r.rect(x, 5 + offset, 1, 1, 0xfff2b0);
  }
  HEIGHT_THUMBS[option.id]?.(r, offset);
  return r.commit();
}

// Peças atuais (as de cima são de peças que saíram do jogo e ficam guardadas).
const HEIGHT_THUMBS = {
  active(r, y) { for (const x of [10, 30]) { r.rect(x - 5, 17 + y, 10, 1, 0x9aa0aa); r.disc(x, 17 + y, 1, 0x30e060); } },
  underplate(r, y) { r.rect(4, 21 + y, 32, 4, 0x6a6e76); for (let x = 7; x < 35; x += 5) r.put(x, 23 + y, 0x1a1a1e); },
  pendulum(r, y) { r.rect(33, 21 + y, 1, 3, 0x9aa0aa); r.disc(33, 25 + y, 2, 0xd8b840); for (const x of [14, 19, 24]) r.line(x, 22 + y, x + 2, 19 + y, 0x1a1a1e); },
  counterweight(r, y) { for (const x of [13, 22]) { r.rect(x, 19 + y, 7, 3, 0x5a5e66); r.rect(x + 1, 20 + y, 2, 1, 0xf0c020); r.rect(x + 4, 20 + y, 2, 1, 0xf0c020); } },
  hydraulic(r, y) { for (const x of [10, 30]) { r.rect(x - 1, 14 + y, 2, 7, 0x9aa0aa); r.rect(x - 1, 12 + y, 2, 2, 0xd8dce2); } },
  damper(r, y) { for (const x of [10, 30]) for (let k = 0; k < 4; k++) r.rect(x - 2, 13 + k * 2 + y, 5, 1, 0xc82020); },
  heavy(r, y) { r.rect(4, 20 + y, 32, 3, 0x4a4e56); for (let x = 6; x < 36; x += 5) r.put(x, 21 + y, 0x9aa0aa); },
  light(r, y) { r.rect(12, 20 + y, 16, 2, 0x26262c); for (let x = 13; x < 28; x += 4) r.put(x, 20 + y, 0x0a0a0c); r.rect(12, 19 + y, 16, 1, 0xd8b840); },
  wake(r, y) { for (const x of [33, 35, 37]) r.rect(x, 18 + y, 1, 4, 0x26262c); for (const x of [20, 23, 26]) r.rect(x, 6 + y, 1, 2, 0xd8b840); },
};

function tireThumb({ id: option, value: { width, radius } }) {
  const id = option === 'chaser' ? 'studded' : option;
  const r = new Raster(W, H);
  const outer = 10 * radius + 2, wide = outer * (0.75 + width * 0.25);
  if (id === 'offroad') {                            // garras em volta do pneu
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      r.rect(Math.round(20 + Math.cos(a) * (wide + 1)) - 1, Math.round(14 + Math.sin(a) * (outer + 1)) - 1, 3, 3, 0x0a0a0c);
    }
  }
  r.ellipse(20, 14, wide, outer, 0x18181c);
  if (id === 'big') r.ellipse(20, 14, wide - 3, outer - 3, 0xe07820);          // anel de reforço
  r.ellipse(20, 14, wide - (id === 'big' ? 5 : 2), outer - (id === 'big' ? 5 : 2), 0x18181c);
  if (id === 'wide') r.disc(20, 14, 9, 0xe8e8ec);    // letras brancas
  r.disc(20, 14, id === 'wide' ? 8 : 7, id === 'wide' ? 0x18181c : 0x8a8a90);
  r.disc(20, 14, id === 'wide' ? 6 : 7, 0x8a8a90);
  r.disc(20, 14, 3, 0x3a3a40);
  if (id === 'slim') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; r.rect(Math.round(20 + Math.cos(a) * (wide + 1)), Math.round(14 + Math.sin(a) * (outer + 1)), 1, 1, 0xc8ccd4); }   // pinos
  const ring = (radiusShare, color, count, size = 1) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      r.rect(Math.round(20 + Math.cos(a) * wide * radiusShare) - (size >> 1), Math.round(14 + Math.sin(a) * outer * radiusShare) - (size >> 1), size, size, color);
    }
  };
  if (id === 'studded') ring(1.08, 0xc8ccd4, 14, 2);  // cravos
  if (id === 'charged') { ring(0.8, 0x40a0ff, 20); ring(0.7, 0xf0c020, 4, 2); }
  if (id === 'steel') { r.disc(20, 14, 8, 0x9aa0aa); ring(0.55, 0x1a1a1e, 8); }
  if (id === 'launch') { ring(0.85, 0xc82020, 22); ring(0.6, 0xd8b840, 6, 2); }
  if (id === 'blaze') { ring(0.8, 0xff8a20, 10, 2); ring(0.65, 0xf0c020, 10); }
  return r.commit();
}

function patternThumb(id) {
  const r = new Raster(W, H);
  const check = PATTERNS[id];
  if (id === 'tricolor' || id === 'vinyl') {
    r.rect(0, 0, W, H, 0xc0bcb4);
    if (id === 'tricolor') for (const [x, color] of [[12, 0xa81e20], [17, 0xf4f0e8], [22, 0x2a58b0]]) r.rect(x, 0, x === 12 ? 5 : 6, H, color);
    else {
      for (let i = 0; i < 4; i++) r.rect(4, 8 + i * 4, 30 - i * 3, 2, 0x7a9a58);
      r.poly([[6, 12], [18, 10], [26, 18], [12, 20]], 0x6a7078);
    }
    return r.commit();
  }
  r.rect(0, 0, W, H, (x, y) => (check(x * 4, y * 2.3, 11, 'side') ? 0xa81e20 : 0xc0bcb4));
  return r.commit();
}

function decalThumb(id) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x8a2020);
  const m = (cx, cy, k, color) => r.poly([[-10, 9], [-7, -9], [-4, -9], [0, 0], [4, -9], [7, -9], [10, 9], [6, 9], [4, -1], [0, 7], [-4, -1], [-6, 9]].map(([x, y]) => [cx + x * k, cy + y * k]), color);
  const roundel = (cx, cy, radius) => { r.disc(cx, cy, radius, 0xe8e4dc); r.disc(cx, cy, radius - 2, 0xf8c828); r.rect(cx - 1, cy - radius + 4, 3, radius * 2 - 8, 0x8a2020); };
  if (id === 'bigM') m(20, 14, 1.3, 0xe8e4dc);
  if (id === 'twin') { roundel(12, 17, 9); roundel(29, 10, 7); }
  if (id === 'lightning') r.poly([[3, 24], [20, 12], [16, 11], [37, 3], [24, 13], [29, 13], [14, 21], [18, 21]], 0xf8c420);
  if (id === 'roundel') roundel(20, 14, 11);
  if (id === 'mach') { m(13, 14, 1, 0xe8e4dc); roundel(31, 14, 8); }
  if (id === 'bat') {
    r.ellipse(20, 14, 17, 10, 0xf4f0e8);
    r.poly([[6, 13], [14, 9], [18, 12], [19, 9], [20, 11], [21, 9], [22, 12], [26, 9], [34, 13], [28, 15], [24, 14], [22, 19], [20, 17], [18, 19], [16, 14], [12, 15]], 0x101012);
  }
  if (id === 'crosses') {
    for (const x of [8, 18, 28]) {
      r.rect(x, 7, 3, 14, 0xe8e4dc);
      r.rect(x - 3, 12, 9, 3, 0xe8e4dc);
    }
  } else if (id === 'number') {
    r.rect(8, 6, 10, 3, 0xe8e4dc); r.rect(15, 6, 3, 8, 0xe8e4dc); r.rect(8, 12, 10, 3, 0xe8e4dc);
    r.rect(8, 12, 3, 10, 0xe8e4dc); r.rect(8, 19, 10, 3, 0xe8e4dc);
    r.rect(22, 6, 12, 3, 0xe8e4dc); r.rect(31, 6, 3, 16, 0xe8e4dc);
  } else if (id === 'bolt') {
    r.poly([[24, 3], [12, 16], [19, 15], [14, 26], [29, 11], [21, 12]], 0xe8e4dc);
  } else if (id === 'stars') {
    for (const x of [9, 20, 31]) {
      r.rect(x - 1, 9, 3, 11, 0xe8e4dc);
      r.rect(x - 5, 13, 11, 3, 0xe8e4dc);
    }
  } else if (id === 'bars') {
    for (let i = 0; i < 4; i++) r.poly([[7 + i * 7, 23], [14 + i * 7, 5], [18 + i * 7, 5], [11 + i * 7, 23]], 0xe8e4dc);
  } else if (id === 'skull') {
    r.poly([[12, 12], [14, 5], [26, 5], [28, 12], [28, 17], [24, 17], [24, 23], [16, 23], [16, 17], [12, 17]], 0xe8e4dc);
    r.rect(15, 10, 4, 4, 0x101012); r.rect(21, 10, 4, 4, 0x101012); r.rect(19, 16, 2, 2, 0x101012);
  } else if (id === 'flag') {
    r.rect(9, 4, 2, 20, 0xe8e4dc);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) r.rect(12 + i * 5, 5 + j * 5, 5, 5, (i + j) & 1 ? 0x101012 : 0xe8e4dc);
  } else if (id === 'flame') {
    r.poly([[20, 3], [26, 11], [28, 19], [20, 25], [12, 19], [14, 11], [19, 10]], 0xe8e4dc);
    r.poly([[20, 14], [24, 19], [20, 23], [16, 19]], 0xf8f4ec);
  } else if (id === 'heart') {
    r.poly([[20, 24], [10, 14], [9, 9], [12, 5], [16, 5], [20, 9], [24, 5], [28, 5], [31, 9], [30, 14]], 0xe8e4dc);
  } else if (id === 'crown') {
    r.poly([[9, 22], [31, 22], [31, 8], [26, 14], [20, 5], [14, 14], [9, 8]], 0xe8c040);
    r.rect(9, 18, 23, 3, 0xf8e8a0);
  } else if (id === 'target') {
    r.disc(20, 14, 11, 0xe8e4dc); r.disc(20, 14, 8, 0x8a2020); r.disc(20, 14, 5, 0xe8e4dc); r.disc(20, 14, 2, 0x8a2020);
  } else if (id === 'wings') {
    for (const side of [-1, 1]) r.poly([[20 + side * 2, 12], [20 + side * 17, 5], [20 + side * 15, 10], [20 + side * 16, 13], [20 + side * 10, 18], [20 + side * 2, 17]], 0xe8e4dc);
    r.disc(20, 14, 3, 0xf8f4ec);
  } else if (id === 'chevrons') {
    for (const i of [-1, 0, 1]) r.poly([[20 + i * 9 - 6, 6], [20 + i * 9, 6], [20 + i * 9 + 6, 14], [20 + i * 9, 22], [20 + i * 9 - 6, 22], [20 + i * 9, 14]], 0xe8e4dc);
  } else {
    r.line(8, 6, 32, 22, 0x3a0a0a, 3);
    r.line(32, 6, 8, 22, 0x3a0a0a, 3);
  }
  return r.commit();
}

// Silhueta do carro de lado com o ponto onde o adesivo vai.
const SPOT_MARKS = { door: [18, 15], fender: [31, 16], nose: [7, 16], roof: [21, 9], hood: [9, 14], trunk: [32, 14] };
function decalSpotThumb(id) {
  const r = new Raster(W, H);
  r.poly(CAR_SIDE, 0x6a6a74);
  for (const x of [10, 30]) r.disc(x, 22, 4, 0x18181c);
  const mark = SPOT_MARKS[id];
  if (mark) r.rect(mark[0] - 3, mark[1] - 2, 6, 4, 0xe8c040);
  else rasterText(r, 'AUTO', 8, 2, 0xe8c040);
  return r.commit();
}

function decalSizeThumb(value) {
  const r = new Raster(W, H), size = Math.round(10 * value);
  r.rect(0, 0, W, H, 0x8a2020);
  r.rect(Math.round(20 - size / 2), Math.round(14 - size / 2), size, size, 0xe8e4dc);
  return r.commit();
}

function decalNumberThumb(label) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x8a2020);
  rasterText(r, label, Math.round(20 - textWidth(label, 2) / 2), 7, 0xe8e4dc, 2);
  return r.commit();
}

function trimThumb(id) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x8a2020);
  if (id === 'line') r.rect(0, 14, W, 1, 0xe8e4dc);
  else if (id === 'thick') r.rect(0, 12, W, 4, 0xe8e4dc);
  else if (id === 'double') { r.rect(0, 10, W, 1, 0xe8e4dc); r.rect(0, 16, W, 1, 0xe8e4dc); }
  else if (id === 'dashed') for (let x = 1; x < W; x += 10) r.rect(x, 13, 6, 3, 0xe8e4dc);
  else if (id === 'zigzag') for (let x = 0, up = true; x < W; x += 5, up = !up) r.line(x, up ? 11 : 17, x + 5, up ? 17 : 11, 0xe8e4dc, 2);
  else if (id === 'strakes') {
    r.rect(24, 5, 12, 18, 0x101012);
    for (const y of [7, 11, 15, 19]) r.rect(4, y, 32, 2, 0xe8e4dc);
  }
  else if (id === 'arches') {
    r.rect(0, 8, W, 2, 0xe8e4dc);
    for (const x of [10, 30]) { r.disc(x, 24, 9, 0xe8e4dc); r.disc(x, 24, 7, 0x101012); }
  }
  else if (id === 'fade') for (let x = 0; x < W; x++) for (let y = 10; y < 18; y++) if (bayer(x >> 1, y >> 1) < x / W * 1.2 - 0.1) r.put(x, y, 0xe8e4dc);
  return r.commit();
}

// Perfil do carro visto de lado, com paralamas e barbatanas dos carros de assinatura.
function modelThumb(id) {
  const r = new Raster(W, H), { stations, pods, open, dome, greenhouse: { front, roofFront, roofRear, rear } } = CAR_SHAPES[id];
  const toX = z => 20 - z * 8.2, toY = y => 25 - y * 15;
  const outline = [...stations.map(s => [toX(s.z), toY(s.belt)]), [toX(2.2), toY(0.3)], [toX(stations[0].z), toY(0.3)]];
  r.poly(outline, 0x9a9aa0);
  for (const { sections } of pods) r.poly([...sections.map(([z, , y1]) => [toX(z), toY(y1)]), ...[...sections].reverse().map(([z, y0]) => [toX(z), toY(y0)])], 0x9a9aa0);
  const fin = SPOILER_FINS[FACTORY_LOOKS[id]?.options.spoiler];
  if (fin) r.poly(finOutline(id, fin).profile.map(([z, y]) => [toX(z), toY(y)]), 0xb8b8c0);
  if (open) r.line(toX(front.z), toY(front.y), toX(roofFront.z), toY(roofFront.y), 0x90b8d0, 2);
  else r.poly([front, roofFront, ...dome, roofRear, rear].map(({ z, y }) => [toX(z), toY(y)]), 0x5a6068);
  if (id === 'interceptor') r.rect(Math.round(toX(-1.0)), Math.round(toY(1.2)), 6, 4, 0xd8dce4);
  for (const z of [-1.3, 1.35]) r.disc(toX(z), 21, 3.5, 0x18181c);
  return r.commit();
}

// Par de faróis de frente, no desenho da opção.
function headlightThumb(shape) {
  const r = new Raster(W, H), color = 0xf4eeb0;
  r.rect(0, 0, W, H, 0x4a4c52);
  for (const cx of [11, 29]) {
    if (shape === 'round') r.disc(cx, 14, 7, color);
    else if (shape === 'twin') { r.disc(cx - 4, 14, 3.4, color); r.disc(cx + 4, 14, 3.4, color); }
    else if (shape === 'slim') r.rect(cx - 8, 13, 16, 3, color);
    else if (shape === 'led') { r.rect(cx - 10, 13, 20, 2, color); r.rect(cx < 20 ? cx - 10 : cx + 6, 12, 4, 4, 0xffffff); }
    else if (shape === 'angry') {
      const inner = cx < 20 ? 1 : -1;                 // o canto de dentro fica mais baixo
      r.poly([[cx + inner * 7, 13], [cx - inner * 8, 8], [cx - inner * 8, 18], [cx + inner * 7, 18]], color);
    }
    else {
      r.rect(cx - 7, 9, 14, 10, color);
      if (shape === 'covered') for (let x = -4; x <= 4; x += 4) r.rect(cx + x, 9, 1, 10, 0x18181c);
    }
  }
  return r.commit();
}

function extinguisherThumb(option) {
  const r = new Raster(EXTINGUISHER_SIZE.width, EXTINGUISHER_SIZE.height);
  paintExtinguisherTank(r, option.palette, option.style);
  return r.commit();
}

function nitroThumb(option) {
  const r = new Raster(NITRO_SIZE.width, NITRO_SIZE.height);
  paintNitroBottle(r, option.palette, option.style);
  return r.commit();
}

function hoodThumb(id) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x4a4c52);
  r.rect(0, 22, W, 6, 0x34363c);
  const light = 0xe0dccf, dark = 0x101014;
  if (id === 'skull') {
    for (const side of [-1, 1]) {                                      // ossos cruzados
      r.poly([[6, 14 + side * 7], [8, 12 + side * 7], [34, 14 - side * 7], [32, 16 - side * 7]], 0xb8b4a8);
      for (const x of [7, 33]) r.disc(x, x < 20 ? 14 + side * 7 : 14 - side * 7, 2.2, 0xb8b4a8);
    }
    r.poly([[12, 8], [15, 4], [25, 4], [28, 8], [28, 15], [25, 18], [15, 18], [12, 15]], light);
    r.rect(15, 17, 10, 7, light);
    r.poly([[14, 9], [19, 12], [18, 15], [15, 14]], dark);
    r.poly([[26, 9], [21, 12], [22, 15], [25, 14]], dark);
    r.rect(16, 12, 2, 2, 0xff3a14);
    r.rect(22, 12, 2, 2, 0xff3a14);
    r.rect(19, 15, 2, 2, dark);
    r.rect(16, 19, 8, 3, dark);
    for (const x of [17, 20, 22]) r.rect(x, 19, 1, 3, light);
  } else if (id === 'engine') {
    r.rect(9, 15, 22, 7, 0x4a4e56);
    for (const x of [12, 19, 26]) { r.rect(x - 2, 8, 5, 7, 0xd8dce4); r.rect(x - 1, 7, 3, 1, 0x101014); }
  } else if (id === 'blower') {
    r.rect(10, 14, 20, 8, 0x8a2020);
    r.rect(13, 6, 14, 8, 0x9a9aa0);
    r.rect(15, 8, 4, 4, dark);
    r.rect(21, 8, 4, 4, dark);
  } else if (id === 'scoop') {
    r.poly([[8, 22], [12, 12], [28, 12], [32, 22]], light);
    r.rect(14, 15, 12, 4, dark);
  } else if (id === 'horns') {
    r.rect(14, 18, 12, 4, 0x6a6a6a);
    r.poly([[16, 20], [4, 4], [12, 19]], light);
    r.poly([[24, 20], [36, 4], [28, 19]], light);
  } else if (id === 'star') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 0.4;
      r.poly([[20, 13], [20 + Math.cos(a - 0.5) * 5, 13 + Math.sin(a - 0.5) * 5], [20 + Math.cos(a) * 11, 13 + Math.sin(a) * 11], [20 + Math.cos(a + 0.5) * 5, 13 + Math.sin(a + 0.5) * 5]], light);
    }
  } else if (id === 'target') {
    r.ring(20, 13, 11, 8.5, light);
    r.ring(20, 13, 5.5, 3, light);
    r.rect(19, 1, 2, 24, light);
    r.rect(8, 12, 24, 2, light);
  }
  return r.commit();
}

// Chapa de pintura vermelha no acabamento da opção.
function finishThumb(id) {
  const r = new Raster(W, H);
  paintFinishSample(r, id, 0xb02028, W, H);
  return r.commit();
}

// Silhueta do carro com o acessório de teto.
function roofThumb(id) {
  const r = new Raster(W, H);
  carSide(r, 2);
  wheels(r);
  const color = 0xe8c040, dark = 0x1a1a1e;
  if (id === 'rack') { r.rect(14, 7, 15, 2, color); for (const x of [15, 21, 27]) r.rect(x, 9, 1, 1, dark); }
  else if (id === 'antenna') { r.line(26, 10, 31, 1, 0xa8a8b0); r.rect(31, 1, 6, 4, color); }
  else if (id === 'fin') r.poly([[27, 10], [19, 10], [26, 5]], color);
  else if (id === 'scoop') { r.rect(15, 7, 7, 3, color); r.rect(14, 8, 1, 2, dark); }
  else if (id === 'wing') r.poly([[23, 9], [34, 12], [33, 14], [23, 11]], color);
  else if (id === 'arch') { r.line(24, 12, 26, 4, 0xd8dce6); r.line(30, 12, 28, 4, 0xd8dce6); r.disc(27, 3, 2.5, 0xe02020); }
  else if (id === 'beacon') { r.rect(15, 8, 10, 2, dark); r.rect(15, 6, 4, 2, 0xe02020); r.rect(21, 6, 4, 2, 0x3a70ff); }
  return r.commit();
}

// Carro de lado com o brilho do neon no chão.
const RAINBOW = [0xff3030, 0xffa020, 0xf0f040, 0x40e060, 0x30b0ff, 0xa050ff];
function neonThumb(id) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x101014);
  const glow = (x, width, color) => {
    for (let i = 0; i < 3; i++) r.rect(x - i * 2, 22 + i, width + i * 4, 1, mix(color, 0x101014, i * 0.3));
    r.rect(x, 21, width, 1, mix(color, 0xffffff, 0.4));
  };
  if (id === 'under' || id === 'pulse') glow(4, 32, 0x30e0ff);
  if (id === 'pulse') for (const x of [2, 36]) r.rect(x, 18, 2, 2, 0x30e0ff);
  if (id === 'wheels') for (const x of [7, 27]) glow(x, 6, 0x30e0ff);
  if (id === 'rainbow') RAINBOW.forEach((color, i) => glow(4 + i * 5.4, 6, color));
  carSide(r, -2);
  for (const x of [10, 30]) { r.disc(x, 21, 4, 0x18181c); r.disc(x, 21, 2, 0x8a8a90); }
  if (id === 'none') { r.line(8, 4, 32, 24, 0x5a2020, 2); }
  return r.commit();
}

// Núcleo: a caixa na traseira do carro, com o símbolo de cada um.
const CORE_THUMBS = {
  none(r) { r.line(12, 6, 28, 22, 0x5a2020, 2); },
  lastBreath(r) { r.rect(11, 8, 18, 12, 0x0a140c); for (const [x, y] of [[12, 14], [16, 14], [17, 11], [19, 17], [21, 12], [22, 14], [27, 14]]) r.rect(x, y, 2, 1, 0x30e060); r.disc(29, 7, 2, 0xd02424); },
  pact(r) { r.rect(16, 6, 8, 16, 0x7a0a0e); r.rect(18, 8, 4, 12, 0xd02424); r.rect(13, 5, 14, 2, 0xd8b840); r.rect(13, 21, 14, 2, 0xd8b840); },
  predator(r) { for (const x of [14, 19, 24]) r.poly([[x, 22], [x + 3, 22], [x + 5, 6], [x + 3, 6]], 0xa8a8b0); r.disc(20, 23, 2, 0xff8a20); },
  bastion(r) { r.poly([[12, 5], [28, 5], [28, 15], [20, 24], [12, 15]], 0x9aa0aa); r.rect(19, 7, 2, 13, 0xc82020); r.rect(14, 11, 12, 2, 0xc82020); },
  thirst(r) { r.rect(11, 7, 18, 6, 0x7a0a0e); for (const x of [15, 24]) r.poly([[x - 2, 13], [x + 2, 13], [x, 23]], 0xe8e0c8); },
  grudge(r) { r.rect(10, 7, 20, 14, 0x1a1a1e); for (const x of [13, 19, 25]) { r.line(x, 10, x + 3, 17, 0xd02424); r.line(x + 3, 10, x, 17, 0xd02424); } },
  parasite(r) { r.disc(20, 14, 6, 0x2a6a30); r.disc(20, 14, 3, 0x30e060); r.line(14, 12, 6, 7, 0x3a8a40); r.line(14, 16, 7, 21, 0x3a8a40); r.line(26, 12, 34, 7, 0x3a8a40); r.line(26, 16, 33, 21, 0x3a8a40); },
  martyr(r) { r.rect(10, 9, 20, 10, 0xd02424); for (const x of [13, 19, 25]) r.rect(x, 9, 2, 10, x === 19 ? 0xf0c020 : 0x1a1a1e); r.line(30, 9, 33, 4, 0xe8e0c8); r.put(33, 3, 0xff8a20); },
  carapace(r) { r.ellipse(20, 16, 10, 7, 0x5a6a3a); for (const [x, y] of [[20, 12], [15, 17], [25, 17]]) r.disc(x, y, 2, 0x8a9a5a); r.rect(9, 20, 22, 2, 0x3a3e46); },
  regen(r) { r.rect(10, 9, 20, 10, 0xd8e0d8); r.disc(10, 14, 5, 0x3a3e46); r.disc(30, 14, 5, 0x3a3e46); r.rect(17, 13, 6, 2, 0x30e060); r.rect(19, 11, 2, 6, 0x30e060); },
};
CORE_THUMBS.trapper = CORE_THUMBS.parasite;
CORE_THUMBS.closer = CORE_THUMBS.regen;
CORE_THUMBS.trapsmith = r => { r.rect(10, 11, 20, 10, 0x8a909c); r.rect(10, 11, 20, 2, 0xff8a20); for (const x of [14, 20, 26]) r.poly([[x - 2, 11], [x + 2, 11], [x, 4]], 0xc8ccd4); };
CORE_THUMBS.closeQuarters = r => { r.rect(10, 7, 20, 14, 0x1a1a1e); r.disc(20, 14, 6, 0xff8a20); r.disc(20, 14, 4, 0x1a1a1e); r.rect(12, 14, 16, 1, 0xff8a20); r.rect(20, 8, 1, 12, 0xff8a20); };
function coreThumb(id) {
  const r = new Raster(W, H);
  r.rect(4, 2, 32, 24, 0x3a3e46);
  r.rect(5, 3, 30, 22, 0x26282e);
  (CORE_THUMBS[id] ?? CORE_THUMBS.none)(r);
  return r.commit();
}

// Nariz de frente, lado do carro e vidro traseiro, para as três peças trocáveis.
function frontThumb(id) {
  const r = new Raster(W, H);
  r.rect(2, 6, 36, 18, 0x4a4c52);
  if (id === 'face') {
    for (const x of [13, 27]) { r.disc(x, 11, 5, 0xf4f4f0); r.disc(x, 11, 2.5, 0x3a8ac8); r.disc(x, 11, 1, 0x08080a); }
    r.poly([[10, 18], [30, 18], [26, 23], [14, 23]], 0xf4f4f0);
  }
  if (id !== 'turbine') return r.commit();
  r.disc(20, 15, 9, 0xa8acb4);
  r.disc(20, 15, 7, 0x0a0a0c);
  for (let i = 0; i < 6; i++) r.line(20, 15, 20 + Math.cos(i * Math.PI / 3) * 6, 15 + Math.sin(i * Math.PI / 3) * 6, 0x8a909c);
  r.disc(20, 15, 2.5, 0x3a3e46);
  return r.commit();
}
function sideThumb(id) {
  const r = new Raster(W, H);
  carSide(r);
  wheels(r);
  if (id === 'lake') { r.rect(8, 21, 24, 2, 0xd8dce6); for (const x of [10, 13, 16]) r.line(x - 3, 15, x, 21, 0xd8dce6); }
  if (id === 'stacked') for (const y of [18, 21]) r.rect(14, y, 11, 2, 0xd0a040);
  if (id === 'chrome') { r.disc(15, 17, 3.5, 0xd8dce6); r.disc(15, 17, 1.5, 0x18181c); for (const y of [19, 22]) r.rect(14, y, 13, 1, 0xd8dce6); }
  return r.commit();
}
function louverThumb(id) {
  const r = new Raster(W, H);
  r.poly([[11, 4], [29, 4], [35, 24], [5, 24]], 0x5a6068);
  if (id === 'slats') for (let i = 0; i < 4; i++) r.rect(9 - i, 7 + i * 5, 22 + i * 2, 2, 0x121216);
  return r.commit();
}

function champBallThumb(season) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x2a2420);
  if (!season) return r.commit();
  r.poly([[11, 27], [14, 21], [26, 21], [29, 27]], 0x505056);
  for (const [x, y, color] of [[13, 23, 0x929296], [18, 24, 0x66666a], [23, 22, 0xb8a868], [26, 24, 0x929296]]) r.rect(x, y, 3, 3, color);
  r.rect(15, 20, 10, 2, championStyle(season).gem);
  r.disc(20, 11, 10, 0x5c3a10);
  r.disc(20, 11, 9, 0xd89c24);
  r.disc(18, 9, 6, 0xf8cc48);
  r.poly([[18, 8], [22, 8], [24, 12], [20, 15], [16, 12]], 0xfff0a8);
  for (const [x, y] of [[17, 6], [23, 6], [14, 12], [26, 12], [20, 17]]) r.rect(x, y, 2, 2, 0x5c3a10);
  r.rect(15, 5, 2, 2, 0xfffce8);
  return r.commit();
}

// Coroa e faixa de campeão: as cores e o desenho são os mesmos do carro (championItems.js).
function champCrownThumb(season) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x2a2420);
  if (!season) return r.commit();
  const style = championStyle(season), { gem, crown } = style;
  const { metal, light } = style.crownColors ?? style;
  const tall = Math.round(crown.tall * 34);
  for (let i = 0; i < crown.spikes; i++) {
    const x = 9 + Math.round((i + 0.5) * 22 / crown.spikes);
    r.poly([[x - 3, 17], [x, 17 - tall], [x + 3, 17]], i % 2 ? light : metal);
    if (crown.tip) r.rect(x - 1, 16 - tall, 3, 3, crown.tip === 'gem' ? gem : light);
  }
  if (crown.diamonds) {
    for (let i = 0; i < crown.spikes; i++) {
      const x = 9 + Math.round((i + 0.5) * 22 / crown.spikes), bx = x + Math.round(11 / crown.spikes), top = Math.max(16 - tall, 4);      // a ponta alta não sai do quadro
      r.poly([[x - 3, top], [x, top - 4], [x + 3, top], [x, top + 3]], 0xe8faff);
    }
  }
  if (crown.arches) {
    for (let x = 10; x <= 30; x++) {
      const y = 17 - Math.round(Math.sqrt(Math.max(0, 1 - ((x - 20) / 10.5) ** 2)) * 13);
      r.rect(x, y, 1, 2, light);
    }
    r.poly([[17, 3], [20, 0], [23, 3], [20, 6]], gem);
  }
  r.rect(9, 17, 22, 6, metal);
  if (crown.velvet) {                                // almofada de veludo com friso dourado
    r.rect(7, 23, 26, 4, 0x8a1430);
    r.rect(9, 24, 22, 1, 0xb83048);
    r.rect(7, 26, 26, 1, metal);
  } else r.rect(7, 23, 26, 3, metal);                // base
  r.rect(8, 23, 24, 1, light);
  r.rect(18, 18, 4, 4, gem);
  if (crown.diamonds) {
    for (let i = 0; i < crown.spikes; i++) {
      const bx = 9 + Math.round((i + 1) * 22 / crown.spikes);
      if (bx < 16 || bx > 24) r.poly([[bx - 2, 20], [bx, 18], [bx + 2, 20], [bx, 22]], 0xe8faff);
    }
  }
  return r.commit();
}

function champStripeThumb(season) {
  const r = new Raster(W, H);
  r.rect(0, 0, W, H, 0x6a6660);
  if (season) {
    const { metal, light, gem, stripe } = championStyle(season);
    r.rect(0, 7, W, 14, light);
    r.rect(0, 9, W, 10, metal);
    for (let u = 0; u < W; u++) for (let v = 0; v < 9; v++) if (STRIPE_MOTIFS[stripe](u, v)) r.put(u, 9 + v, gem);
  }
  return r.commit();
}

const EXTERIOR = {
  champCrown: option => champCrownThumb(option.value),
  champStripe: option => champStripeThumb(option.value),
  champBall: option => champBallThumb(option.value),
  front: option => frontThumb(option.value),
  side: option => sideThumb(option.value),
  louver: option => louverThumb(option.value),
  core: option => coreThumb(option.value),
  finish: option => finishThumb(option.value),
  roof: option => roofThumb(option.value),
  neon: option => neonThumb(option.value),
  body: option => modelThumb(option.value),
  headlight: option => headlightThumb(option.value),
  hood: option => hoodThumb(option.value),
  pattern: option => patternThumb(option.value),
  decal: option => decalThumb(option.value),
  decalSpot: option => decalSpotThumb(option.value),
  decalSize: option => decalSizeThumb(option.value),
  decalNumber: option => decalNumberThumb(option.value),
  trim: option => trimThumb(option.value),
  spoiler: option => spoilerThumb(option.value),
  height: option => heightThumb(option),
  bumper: option => bumperThumb(option.value),
  exhaust: exhaustThumb,
  tire: option => tireThumb(option),
  rim: option => paintRim(option.value, 0xb01820),
  glass: option => glassThumb(option),
};

// Peças feitas de PNG viram um canvas que se preenche quando a imagem carrega (1x1 até lá).
const pngCanvases = new Map();
function canvasFromPng(path) {
  if (!pngCanvases.has(path)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const image = new Image();
    image.onload = () => {
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
    };
    image.src = path;
    pngCanvases.set(path, canvas);
  }
  return pngCanvases.get(path);
}

const resolveImage = option => {
  const image = typeof option.image === 'function' ? option.image() : option.image;
  return typeof image === 'string' ? canvasFromPng(image) : image;
};

const INTERIOR = {
  wheel: resolveImage,
  shifter: resolveImage,
  charm: resolveImage,
  hands: resolveImage,
  nitro: nitroThumb,
  extinguisher: extinguisherThumb,
  cabinColor: option => canvasFromPng(`assets/cabin/${option.shell}/front.png`),
  health: option => {
    const meter = option.create(null);
    meter.draw(1);
    return meter.canvas;
  },
};

export const weaponThumb = (id, custom, parts = null) => createGunRig(id, custom, parts).snapshot();
export const trunkItemThumb = id => paintTrapIcon(id);

export const exteriorThumb = (key, option) => EXTERIOR[key](option);
export const interiorThumb = (key, option) => INTERIOR[key](option);
