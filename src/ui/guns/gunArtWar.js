import { dither, hash, mix } from '../../art/shade.js';
import { ctxBox, ctxDisc, ctxLine, layerOf } from './gunPaint.js';

// Armas da Segunda Guerra, uma função por arma. Mesmas convenções de gunArt.js: o cano aponta para a esquerda e os
// pontos são pixels da imagem. Cada uma tem a silhueta e o mecanismo da arma de verdade: o joelho da Luger, o clipe que
// salta do Garand, o cano que recua na Auto-5, a Webley que quebra para a frente, o ferrolho reto do Mosin.
// `spots`: onde as peças de combate se prendem (gunParts.js).

const BRASS = 0xd0a040, BRASS_LIGHT = 0xf0d070, BRASS_DARK = 0x8a5a20, COPPER = 0xb87040, BLACK = 0x08080a;
const RED_SHELL = [0x641410, 0xa02418, 0xd04830];
const POLISHED = [0x38383c, 0x56585c, 0x7c7e82, 0xa8aaae, 0xd8dade];
const CANVAS = [0x4a4028, 0x6a5c3a, 0x8c7c52];
const LEATHER = [0x2e1c10, 0x4a3018, 0x6a4a2a];

// --- materiais e peças comuns ---

// Madeira com veio comprido: clara em cima, escura embaixo.
const wood = (m, tone, y0, h) => (x, y) => dither(x, y, tone - (y - y0) / h * 0.42 + (hash(x >> 3, y) - 0.5) * 0.2, m.grip, 0.6);

function tube(r, m, x, y, w, h, tone = 0.7) {
  r.rect(x, y, w, h, m.steel(tone));
  r.rect(x, y, w, 1, m.metal[4]);
  r.rect(x, y + h - 1, w, 1, m.metal[0]);
}
const screw = (r, m, x, y) => { r.disc(x, y, 1.3, m.metal[4]); r.put(x, y, m.metal[0]); };
function trigger(r, m, x, y, radius = 5.5) {
  r.ring(x, y, radius, radius - 1.4, m.metal[2]);
  r.line(x + 1, y - radius + 2, x - 1, y + 1, m.metal[3], 2);
}
function outlineTop(r, points, color) { for (let i = 0; i + 1 < points.length; i++) r.line(...points[i], ...points[i + 1], color); }

// Acessórios. A bandoleira pende entre dois pontos; a fita enrola o cabo; a baioneta fica presa embaixo da boca.
function sling(r, [ax, ay], [bx, by], sag = 9) {
  let last = [ax, ay];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14, p = [ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * Math.PI) * sag];
    r.line(...last, ...p, i % 4 ? CANVAS[1] : CANVAS[0], 2);
    r.line(last[0], last[1] - 1, p[0], p[1] - 1, CANVAS[2]);
    last = p;
  }
}
function wrap(r, [ax, ay], [bx, by], width, turns = 5) {
  for (let i = 0; i < turns; i++) {
    const t = i / (turns - 1), x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    r.line(x, y, x + width, y - 2, i % 2 ? CANVAS[1] : CANVAS[2], 2);
  }
}
function bayonet(r, x, y, length = 30) {
  r.poly([[x, y + 2], [x + 7, y], [x + length - 9, y], [x + length - 9, y + 4], [x + 4, y + 4]], POLISHED[3]);
  r.rect(x + 6, y + 2, length - 16, 1, POLISHED[1]);
  r.rect(x + length - 10, y - 2, 2, 8, POLISHED[1]);
  r.rect(x + length - 8, y, 9, 4, LEATHER[1]);
  r.rect(x + length - 8, y, 9, 1, LEATHER[2]);
}
function lanyard(r, x, y) {
  r.ring(x, y, 2.4, 1.2, POLISHED[2]);
  for (let i = 0; i < 7; i++) r.rect(x + 1 + Math.round(Math.sin(i) * 1.5), y + 2 + i, 2, 1, i % 2 ? CANVAS[1] : CANVAS[2]);
}
// Porta-cartuchos de couro na coronha.
function shellCuff(r, x, y, slope = 0, count = 5) {
  for (let i = 0; i < count; i++) {
    const sx = x + i * 5, sy = y + i * slope;
    r.rect(sx - 1, sy + 2, 6, 5, LEATHER[0]);
    r.rect(sx, sy, 4, 7, RED_SHELL[1]);
    r.rect(sx, sy, 1, 7, RED_SHELL[2]);
    r.rect(sx, sy + 7, 4, 2, BRASS);
    r.rect(sx - 1, sy + 3, 6, 1, LEATHER[2]);
  }
}

// Pente de caixa, na camada que cai na recarga. `points`: contorno; `base`: o fundo, onde o pente duplo cresce.
function magazineLayer(W, H, m, points, base, { ribs = 5, drop = 30, tone = 0.5 } = {}) {
  return {
    isMagazine: true,
    image: layerOf(W, H, r => {
      r.poly(points, m.steel(tone));
      const [[x0, y0], [x1]] = points, width = x1 - x0;
      for (let y = y0 + 5; y < base.y - 2; y += ribs) {
        const t = (y - y0) / (base.y - y0);
        r.rect(x0 + (base.x - x0) * t * t + 2, y, width - 4, 1, m.metal[0]);
      }
      r.rect(base.x, base.y, base.w, 2, m.metal[1]);
      r.rect(base.x, base.y, base.w, 1, m.metal[3]);
    }),
    pose: p => ({ dy: p.magDrop * drop, hidden: p.magDrop >= 1 }),
  };
}
// Alavanca de armar que recua com o ferrolho.
const handleLayer = (W, H, m, x, y, w, h, travel) => ({
  image: layerOf(W, H, r => {
    r.rect(x, y, w, h, m.metal[3]);
    r.rect(x, y, w, 1, m.metal[4]);
    r.rect(x + w - 3, y - 1, 3, h + 2, m.metal[2]);
    r.rect(x + w - 3, y - 1, 3, 1, m.metal[4]);
  }),
  pose: p => ({ dx: p.bolt * travel }),
});

// --- escopetas --------------------------------------------------------------------------------------------------

// Winchester M1897 de trincheira: capa furada sobre o cano, encaixe de baioneta, bomba estriada e cão à mostra.
export function buildM1897(custom, m) {
  const W = 152, H = 46, TRAVEL = 12, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [88, 18], muzzle: [0, 12], hand: [104, 26], load: [72, 26], eject: [80, 11],
    carry: 'shell', casing: 'shell', flashSize: 1.6, smoke: 1.6, flashStyle: 'scatter',
    recoil: { back: 9, up: 11, tilt: 0.32, stiffness: 170, damping: 12 },
    reload: { x: 498, y: 200, angle: -0.3 },
    handPath: p => ({ point: [44 + p.pump * TRAVEL, 24], weight: p.actionHand }),
    spots: { belt: { x: 114, y: 22, count: 5, on: [116, 25], kind: 'shells' }, tag: [72, 20], quick: [68, 24] },
    layers: [
      { image: layerOf(W, H, r => {
        // coronha de nogueira com curva de pistola suave e soleira de aço
        r.poly([[95, 13], [104, 15], [114, 17], [149, 18], [151, 41], [140, 42], [116, 32], [103, 30], [96, 25]], wood(m, 0.85, 13, 30));
        outlineTop(r, [[96, 13], [104, 15], [114, 17], [149, 18]], m.grip[4]);
        r.rect(149, 18, 2, 24, m.metal[1]);
        if (accessory === 'shells') shellCuff(r, 119, 21, 0.4);
        if (accessory === 'wrap') wrap(r, [98, 18], [110, 24], 8);
      }) },
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 10, 66, 5, 0.75);
        r.rect(0, 11, 1, 3, BLACK);
        // tubo dos cartuchos, com a tampa
        tube(r, m, 10, 17, 56, 5, 0.5);
        r.rect(9, 16, 3, 7, m.metal[1]);
        // encaixe da baioneta, com o furo
        r.poly([[5, 15], [17, 15], [17, 22], [8, 22]], m.steel(0.55));
        r.rect(10, 18, 3, 2, BLACK);
        // capa furada
        r.poly([[6, 6], [56, 6], [58, 11], [6, 11]], m.steel(0.62));
        r.rect(6, 5, 50, 1, m.metal[4]);
        for (let x = 10; x < 54; x += 5) { r.rect(x, 7, 2, 1, BLACK); r.rect(x + 2, 9, 2, 1, BLACK); }
        r.rect(6, 6, 2, 9, m.metal[1]);
        r.rect(52, 6, 2, 9, m.metal[1]);
        r.rect(2, 8, 2, 2, BRASS_LIGHT);
        trigger(r, m, 91, 29);
        // caixa da culatra, que desce atrás para o cão
        r.poly([[64, 7], [88, 7], [95, 12], [97, 25], [64, 26]], m.steel(0.6));
        r.rect(64, 7, 24, 1, m.metal[4]);
        r.rect(72, 9, 14, 5, BLACK);
        r.rect(65, 24, 14, 2, m.metal[0]);
        screw(r, m, 91, 21);
        screw(r, m, 68, 20);
      }) },
      { image: layerOf(W, H, r => { r.rect(73, 10, 12, 3, m.metal[3]); r.rect(73, 10, 12, 1, m.metal[4]); }), pose: p => ({ dx: p.pump * 9 }) },
      // bomba de madeira com anéis
      { image: layerOf(W, H, r => {
        r.rect(33, 15, 22, 10, wood(m, 0.8, 15, 12));
        for (let x = 34; x < 55; x += 3) { r.rect(x, 15, 1, 10, m.grip[0]); r.rect(x + 1, 15, 1, 2, m.grip[4]); }
        r.rect(55, 18, 9, 2, m.metal[2]);
      }), pose: p => ({ dx: p.pump * TRAVEL }) },
      { image: layerOf(W, H, r => { r.poly([[92, 12], [94, 4], [99, 3], [100, 5], [97, 7], [97, 14]], m.metal[2]); r.line(95, 4, 99, 3, m.metal[4]); }),
        pose: p => ({ angle: Math.max(p.hammer * 0.35, p.pump * 0.6), px: 95, py: 13 }) },
    ],
  };
}

// Lupara: espingarda de caça de dois canos lado a lado, serrada nas duas pontas. Cães curvos e placa gravada.
export function buildLupara(custom, m) {
  const W = 100, H = 48, HINGE = [52, 24], accessory = custom.options.accessory;
  const breakPose = p => ({ angle: -p.open * 0.55, px: HINGE[0], py: HINGE[1] });
  const barrels = loaded => layerOf(W, H, r => {
    r.rect(3, 8, 53, 5, m.steel(0.42));                                      // o cano de trás aparece por cima
    r.rect(3, 8, 53, 1, m.metal[3]);
    tube(r, m, 1, 12, 55, 8, 0.8);
    r.rect(1, 13, 55, 1, m.metal[4]);
    for (let y = 8; y < 20; y++) r.put(1 + ((y * 7) % 3), y, y % 2 ? POLISHED[4] : POLISHED[2]);      // corte da serra
    r.rect(1, 14, 1, 4, BLACK);
    r.poly([[20, 19], [52, 19], [50, 27], [26, 26]], wood(m, 0.8, 19, 10));
    for (let x = 28; x < 48; x += 3) { r.put(x, 21, m.grip[0]); r.put(x + 1, 23, m.grip[0]); }
    r.rect(52, 8, 4, 12, m.metal[1]);
    if (loaded > 0) { r.rect(54, 13, 3, 5, BRASS); r.rect(54, 13, 3, 1, BRASS_LIGHT); }
    if (loaded > 1) r.rect(54, 9, 3, 3, BRASS_DARK);
  });
  const hammer = (dx, tone) => layerOf(W, H, r => {
    r.poly([[66 + dx, 12], [66 + dx, 5], [70 + dx, 2], [74 + dx, 3], [71 + dx, 5], [70 + dx, 13]], m.metal[tone]);
    r.rect(70 + dx, 2, 3, 1, m.metal[4]);
  });
  return {
    size: [W, H], pivot: [66, 22], muzzle: [0, 15], hand: [80, 32], load: [54, 16], eject: [56, 12],
    carry: 'shell', casing: 'shell', flashSize: 2, smoke: 2.2, flashStyle: 'scatter',
    recoil: { back: 8, up: 15, tilt: 0.5, stiffness: 170, damping: 11 },
    reload: { x: 500, y: 204, angle: 0.3 },
    spots: { belt: { x: 24, y: 28, count: 5, on: [32, 24], kind: 'shells' }, tag: [60, 22], quick: [58, 20] },
    layers: [
      { image: hammer(4, 1), pose: p => ({ angle: p.hammers[1] * 0.45, px: 72, py: 12 }) },
      { image: layerOf(W, H, r => {
        // coronha serrada, virou um cabo de pistola
        r.poly([[70, 14], [80, 17], [90, 27], [97, 40], [91, 45], [83, 41], [76, 29], [69, 26]], wood(m, 0.85, 14, 34));
        outlineTop(r, [[71, 14], [80, 17], [90, 27], [97, 40]], m.grip[4]);
        for (let i = 0; i < 6; i++) r.put(91 + i, 45 - i, i % 2 ? 0xc89a60 : 0xa87840);                // madeira crua no corte
        r.line(90, 44, 96, 39, 0xc89a60);
        for (let i = 0; i < 4; i++) r.line(79 + i * 3, 25 + i * 3, 83 + i * 3, 23 + i * 3, m.grip[0]);
        if (accessory === 'wrap') wrap(r, [75, 24], [86, 38], 9);
      }) },
      { image: layerOf(W, H, r => {
        trigger(r, m, 69, 30, 6);
        r.line(72, 25, 71, 30, m.metal[3]);                                                          // dois gatilhos
        r.poly([[54, 10], [68, 11], [75, 15], [74, 27], [52, 27], [50, 21]], (x, y) => dither(x, y, 0.75 - (y - 10) / 40, POLISHED, 0.8));
        r.rect(55, 10, 13, 1, POLISHED[4]);
        for (const [x, y] of [[57, 17], [59, 15], [61, 17], [59, 19], [63, 21], [65, 19], [67, 21], [65, 23]]) r.put(x, y, POLISHED[0]);   // gravura
        r.ring(62, 19, 4.6, 3.8, POLISHED[1]);
        screw(r, m, ...HINGE);
        r.rect(66, 9, 8, 2, m.metal[3]);                                                             // alavanca de abrir
        if (accessory === 'shells') shellCuff(r, 54, 27, 0, 3);
      }) },
      { pose: breakPose, variants: { b0: barrels(0), b1: barrels(1), b2: barrels(2) }, select: p => `b${Math.min(2, p.ammo)}` },
      { image: hammer(0, 2), pose: p => ({ angle: p.hammers[0] * 0.45, px: 68, py: 12 }) },
    ],
  };
}

// Browning Auto-5: a traseira quadrada ("corcova") da culatra e o cano inteiro que recua a cada tiro.
export function buildAuto5(custom, m) {
  const W = 156, H = 48, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [90, 18], muzzle: [0, 11], hand: [107, 27], load: [72, 27], eject: [80, 11],
    carry: 'shell', casing: 'shell', flashSize: 1.4, smoke: 1.3, flashStyle: 'scatter',
    recoil: { back: 10, up: 7, tilt: 0.2, stiffness: 240, damping: 17 },
    reload: { x: 498, y: 198, angle: -0.25 },
    spots: { belt: { x: 118, y: 24, count: 5, on: [120, 27], kind: 'shells' }, tag: [84, 20], quick: [70, 24] },
    layers: [
      { image: layerOf(W, H, r => {
        // coronha envernizada, com cabo arredondado e soleira de borracha vermelha
        r.poly([[98, 14], [108, 17], [120, 18], [152, 20], [152, 43], [142, 44], [120, 33], [113, 37], [105, 35], [99, 26]], wood(m, 0.95, 14, 32));
        outlineTop(r, [[99, 14], [108, 17], [120, 18], [151, 20]], m.grip[4]);
        for (let i = 0; i < 5; i++) r.line(103 + i * 2, 24 + (i % 2), 106 + i * 2, 31, m.grip[1]);
        r.rect(152, 20, 3, 24, 0x7a2418);
        r.rect(152, 20, 1, 24, 0xa84030);
        if (accessory === 'shells') shellCuff(r, 122, 23, 0.4);
        if (accessory === 'wrap') wrap(r, [101, 20], [112, 28], 9);
      }) },
      // cano com fita ventilada: recua com o ferrolho e volta, mesmo sem munição
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 8, 72, 6, 0.78);
        r.rect(0, 9, 1, 4, BLACK);
        r.rect(2, 6, 70, 1, m.metal[3]);
        for (let x = 5; x < 72; x += 6) r.rect(x, 7, 2, 1, m.metal[1]);
        r.disc(2, 5, 1.3, BRASS_LIGHT);
      }), pose: p => ({ dx: (p.ammo > 0 ? p.bolt : 0) * 6 }) },
      { image: layerOf(W, H, r => {
        // fuste comprido de madeira por cima do tubo
        r.poly([[24, 14], [66, 13], [66, 26], [30, 25], [24, 22]], wood(m, 0.88, 13, 14));
        r.rect(24, 14, 42, 1, m.grip[4]);
        for (let i = 0; i < 9; i++) r.line(34 + i * 3, 17, 37 + i * 3, 22, m.grip[1]);
        r.rect(20, 14, 5, 9, m.metal[2]);
        r.rect(20, 14, 1, 9, m.metal[4]);
        trigger(r, m, 92, 31);
        // culatra alta com a traseira quadrada
        r.poly([[65, 6], [95, 5], [99, 7], [100, 27], [65, 28]], m.steel(0.66));
        r.rect(65, 5, 32, 1, m.metal[4]);
        r.rect(98, 8, 2, 18, m.metal[1]);
        r.rect(72, 9, 17, 6, BLACK);
        r.rect(68, 26, 16, 2, m.metal[0]);
        for (const [x, y] of [[76, 21], [79, 19], [82, 21], [79, 23]]) r.put(x, y, m.metal[4]);
        screw(r, m, 94, 22);
      }) },
      { image: layerOf(W, H, r => {
        r.rect(73, 10, 15, 4, POLISHED[2]);
        r.rect(73, 10, 15, 1, POLISHED[4]);
        r.rect(74, 12, 3, 4, POLISHED[3]);
      }), pose: p => ({ dx: p.bolt * 9 }) },
    ],
  };
}

// --- rajada -----------------------------------------------------------------------------------------------------

// PPSh-41: capa do cano com rasgos e a ponta cortada em diagonal, tambor redondo e coronha inteira de bétula.
export function buildPpsh(custom, m) {
  const W = 146, H = 58, DRUM = [66, 39], accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [88, 18], muzzle: [0, 14], hand: [101, 28], load: [66, 42], eject: [76, 8],
    carry: 'drum', casing: 'round', flashSize: 0.9, smoke: 0.6,
    recoil: { back: 4, up: 4, tilt: 0.1, stiffness: 360, damping: 23, shake: 1 },
    reload: { x: 494, y: 194, angle: -0.25 },
    spots: { belt: { x: 112, y: 22, count: 5, on: [114, 25], kind: 'rounds' }, tag: [82, 15], quick: [66, 48], extend: 'drum' },
    drum: { x: DRUM[0], y: DRUM[1], r: 14 },
    layers: [
      { image: layerOf(W, H, r => {
        r.poly([[52, 18], [94, 18], [106, 19], [116, 21], [143, 24], [144, 46], [132, 46], [112, 34], [100, 31], [92, 26], [52, 25]], wood(m, 0.88, 18, 28));
        outlineTop(r, [[96, 18], [106, 19], [116, 21], [143, 24]], m.grip[4]);
        r.rect(142, 24, 2, 22, m.metal[1]);
        r.rect(122, 32, 7, 3, m.grip[0]);
        if (accessory === 'sling') sling(r, [125, 34], [50, 24], 15);
        if (accessory === 'wrap') wrap(r, [98, 22], [110, 27], 8);
      }) },
      // tambor: sai para baixo na recarga
      { isMagazine: true, image: layerOf(W, H, r => {
        const [x, y] = DRUM;
        r.rect(x - 4, 22, 9, 6, m.metal[1]);
        r.disc(x, y, 14, m.metal[0]);
        r.disc(x, y, 13, m.steel(0.55));
        r.ring(x, y, 10.5, 9.5, m.metal[1]);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r.line(x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * 9, y + Math.sin(a) * 9, m.metal[1]); }
        r.disc(x, y, 3.5, m.metal[3]);
        r.disc(x, y, 1.5, m.metal[0]);
        r.ring(x, y, 13, 12, (px, py) => (py < y - 6 ? m.metal[4] : undefined));
      }), pose: p => ({ dy: p.magDrop * 30, hidden: p.magDrop >= 1 }) },
      { image: layerOf(W, H, r => {
        // cano por dentro da capa; a ponta cortada em diagonal faz de freio de boca
        tube(r, m, 0, 12, 12, 4, 0.6);
        r.poly([[2, 18], [7, 7], [54, 7], [54, 20], [2, 20]], m.steel(0.66));
        r.rect(7, 7, 47, 1, m.metal[4]);
        r.rect(2, 19, 52, 1, m.metal[0]);
        r.rect(8, 8, 3, 4, BLACK);
        for (const [x, w] of [[14, 7], [24, 7], [34, 7], [44, 6]]) {
          r.rect(x, 11, w, 4, BLACK);
          r.rect(x + 1, 12, w - 2, 2, m.metal[2]);
          r.rect(x, 17, w, 1, BLACK);
        }
        r.rect(9, 3, 2, 4, m.metal[1]);
        r.rect(7, 2, 6, 1, m.metal[2]);
        trigger(r, m, 88, 29);
        // caixa da culatra arredondada, com a tampa que abre na trava de trás
        r.poly([[52, 6], [90, 6], [96, 10], [97, 20], [52, 20]], m.steel(0.6));
        r.rect(52, 6, 38, 1, m.metal[4]);
        r.rect(70, 8, 13, 4, BLACK);
        r.rect(58, 3, 5, 3, m.metal[1]);
        r.rect(92, 10, 5, 4, m.metal[3]);
        r.rect(52, 17, 44, 1, m.metal[1]);
      }) },
      handleLayer(W, H, m, 72, 11, 8, 3, 9),
    ],
  };
}

// Thompson M1A1: caixa retangular comprida, cano liso, pente reto, empunhadura deitada e coronha caída.
export function buildThompson(custom, m) {
  const W = 148, H = 60, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [84, 18], muzzle: [0, 12], hand: [92, 33], load: [66, 46], eject: [70, 9],
    carry: 'magazine', casing: 'round', flashSize: 0.9, smoke: 0.6,
    recoil: { back: 5, up: 4, tilt: 0.12, stiffness: 320, damping: 22 },
    reload: { x: 494, y: 196, angle: -0.3 },
    spots: { belt: { x: 114, y: 24, count: 5, on: [118, 27], kind: 'rounds' }, tag: [76, 19], quick: [64, 44], extend: 'magazine' },
    magazineBase: { x: 59, y: 48, w: 11 },
    layers: [
      magazineLayer(W, H, m, [[60, 20], [70, 20], [70, 49], [60, 49]], { x: 59, y: 48, w: 11 }),
      { image: layerOf(W, H, r => {
        // coronha que cai bastante, presa por baixo da caixa
        r.poly([[99, 16], [108, 17], [145, 28], [146, 50], [134, 49], [110, 29], [99, 25]], wood(m, 0.8, 16, 34));
        outlineTop(r, [[99, 16], [108, 17], [145, 28]], m.grip[4]);
        r.rect(144, 28, 2, 22, m.metal[2]);
        // cabo com sulcos para os dedos
        r.poly([[84, 24], [95, 23], [101, 43], [92, 46], [88, 40], [89, 36], [86, 32]], wood(m, 0.78, 23, 26));
        for (let i = 0; i < 3; i++) r.line(90 + i * 2, 27, 94 + i * 2, 41, m.grip[1]);
        if (accessory === 'sling') sling(r, [132, 45], [34, 22], 12);
        if (accessory === 'wrap') wrap(r, [86, 28], [92, 42], 8);
      }) },
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 10, 48, 5, 0.75);
        r.rect(0, 11, 1, 3, BLACK);
        r.poly([[2, 10], [3, 5], [5, 5], [6, 10]], m.metal[1]);
        // empunhadura dianteira de madeira com friso
        r.poly([[24, 15], [52, 14], [52, 23], [27, 23]], wood(m, 0.82, 14, 10));
        r.rect(26, 18, 25, 1, m.grip[0]);
        r.rect(24, 15, 28, 1, m.grip[4]);
        trigger(r, m, 80, 29);
        // caixa reta usinada
        r.rect(46, 7, 54, 16, m.steel(0.66));
        r.rect(46, 7, 54, 1, m.metal[4]);
        r.rect(46, 22, 54, 1, m.metal[0]);
        r.rect(48, 9, 50, 1, m.metal[1]);
        r.rect(62, 9, 13, 5, BLACK);
        r.rect(57, 21, 16, 4, m.metal[1]);
        r.rect(92, 2, 2, 5, m.metal[1]);                                                             // alça de mira com orelhas
        r.rect(97, 2, 2, 5, m.metal[1]);
        r.rect(94, 4, 3, 1, m.metal[3]);
        r.line(84, 18, 90, 18, m.metal[4], 2);
        r.line(76, 20, 80, 17, m.metal[4], 2);
        screw(r, m, 96, 18);
      }) },
      handleLayer(W, H, m, 60, 10, 8, 3, 10),
    ],
  };
}

// MG42: carcaça estampada com rasgos compridos, quebra-chamas em cone, tampa que abre para a fita e tambor de cinta.
export function buildMg42(custom, m) {
  const W = 176, H = 62, HINGE = [116, 9], BOX = { x: 80, y: 28, w: 22, h: 21 }, accessory = custom.options.accessory;
  const FIELD = [m.metal[0], m.metal[1], m.metal[2], m.metal[3]];
  const heat = h => (h < 0.2 ? BLACK : h < 0.6 ? mix(0x3a0806, 0xa82810, (h - 0.2) / 0.4) : mix(0xa82810, 0xffa040, (h - 0.6) / 0.4));
  const SLOTS = [[18, 10], [32, 10], [46, 10], [60, 9]];
  return {
    size: [W, H], pivot: [104, 20], muzzle: [0, 15], hand: [116, 36], load: [91, 40], eject: [96, 27],
    carry: 'ammobox', casing: 'round', flashSize: 1.35, smoke: 0.9,
    ammoBox: { ...BOX, colors: FIELD },
    recoil: { back: 4, up: 3, tilt: 0.05, stiffness: 430, damping: 27, shake: 1 },
    reload: { x: 494, y: 202, angle: -0.2 },
    spots: { belt: { x: 136, y: 18, count: 6, on: [140, 21], kind: 'rounds' }, tag: [106, 18], quick: [90, 30], extend: 'box' },
    layers: [
      { image: layerOf(W, H, r => {
        // coronha em rabo de peixe
        r.poly([[124, 11], [140, 12], [160, 10], [173, 5], [174, 36], [162, 33], [144, 27], [124, 25]], wood(m, 0.75, 5, 34));
        outlineTop(r, [[124, 11], [140, 12], [160, 10], [173, 5]], m.grip[4]);
        r.rect(172, 6, 2, 30, m.grip[0]);
        // cabo de baquelite
        r.poly([[108, 26], [119, 25], [127, 46], [116, 49], [111, 37]], wood(m, 0.8, 25, 26));
        for (let i = 0; i < 4; i++) r.line(113 + i * 2, 29 + i, 118 + i * 2, 43 + i, m.grip[0]);
        if (accessory === 'sling') sling(r, [160, 30], [72, 23], 16);
      }) },
      { image: layerOf(W, H, r => {
        tube(r, m, 2, 13, 18, 5, 0.6);
        r.poly([[0, 11], [4, 11], [12, 13], [12, 18], [4, 20], [0, 20]], m.steel(0.5));              // quebra-chamas
        r.rect(0, 11, 4, 1, m.metal[4]);
        r.rect(0, 13, 1, 5, BLACK);
        // carcaça do cano
        r.poly([[14, 8], [76, 8], [76, 22], [14, 22]], m.steel(0.64));
        r.rect(14, 8, 62, 1, m.metal[4]);
        r.rect(14, 21, 62, 1, m.metal[0]);
        r.rect(16, 18, 58, 1, m.metal[1]);
        for (let x = 18; x < 74; x += 7) r.rect(x, 19, 4, 1, BLACK);
        r.rect(18, 4, 2, 4, m.metal[2]);
        r.rect(16, 7, 6, 1, m.metal[1]);
        // corpo
        r.poly([[74, 9], [118, 9], [126, 11], [126, 26], [74, 28]], m.steel(0.58));
        r.rect(74, 27, 48, 1, m.metal[0]);
        r.line(78, 22, 120, 22, m.metal[1]);
        r.rect(88, 25, 12, 3, BLACK);
        trigger(r, m, 107, 32);
        screw(r, m, 121, 19);
        r.rect(70, 4, 5, 4, m.metal[1]);
        r.rect(70, 4, 5, 1, m.metal[4]);
        if (accessory === 'bipod') {
          r.line(22, 22, 12, 52, m.metal[2], 2);
          r.line(26, 22, 36, 52, m.metal[1], 2);
          r.rect(9, 52, 6, 2, m.metal[3]);
          r.rect(34, 52, 6, 2, m.metal[3]);
          r.rect(20, 21, 8, 3, m.metal[3]);
        } else {                                                                                      // bipé dobrado
          r.line(22, 24, 66, 25, m.metal[2], 2);
          r.rect(64, 24, 6, 3, m.metal[1]);
          r.rect(20, 21, 5, 4, m.metal[3]);
        }
      }) },
      // rasgos da carcaça: o cano aparece e esquenta na rajada
      { paint: (ctx, p) => {
        for (const [x, w] of SLOTS) {
          ctxBox(ctx, BLACK, x, 11, w, 5);
          ctxBox(ctx, p.heat < 0.2 ? m.metal[2] : heat(p.heat), x, 12, w, 3);
          ctxBox(ctx, p.heat < 0.2 ? m.metal[3] : mix(heat(p.heat), 0xffffff, 0.2), x, 12, w, 1);
        }
      } },
      // tampa da alimentação: abre na dobradiça de trás
      { image: layerOf(W, H, r => {
        r.poly([[78, 6], [116, 6], [118, 12], [78, 12]], m.steel(0.75));
        r.rect(78, 6, 38, 1, m.metal[4]);
        r.rect(78, 11, 39, 1, m.metal[0]);
        for (let x = 84; x < 112; x += 9) r.rect(x, 8, 6, 2, m.metal[1]);
        r.rect(78, 5, 4, 2, m.metal[3]);
      }), pose: p => ({ angle: p.open * 0.85, px: HINGE[0], py: HINGE[1] }) },
      handleLayer(W, H, m, 102, 23, 9, 3, 9),
      // tambor de cinta, com a alça e as balas subindo
      { isAmmoBox: true, pose: p => ({ dy: p.magDrop * 34, hidden: p.magDrop >= 1 }), paint: (ctx, p) => {
        const cx = BOX.x + 11, cy = BOX.y + 11;
        ctxDisc(ctx, cx, cy, 11, FIELD[0]);
        ctxDisc(ctx, cx, cy, 10, FIELD[2]);
        ctxDisc(ctx, cx + 1, cy + 1, 8, FIELD[1]);
        ctxDisc(ctx, cx, cy, 7, FIELD[2]);
        ctxLine(ctx, FIELD[0], cx - 6, cy, cx + 6, cy);
        ctxLine(ctx, FIELD[0], cx, cy - 6, cx, cy + 6);
        ctxDisc(ctx, cx, cy, 2, FIELD[3]);
        ctxBox(ctx, FIELD[3], cx - 6, cy - 9, 8, 1);
        const shift = (p.belt % 1) * 3;
        for (let i = 0; i < Math.min(3, p.ammo); i++) {
          const y = BOX.y - 2 - i * 3 + shift;
          ctxBox(ctx, COPPER, cx - 5, y, 3, 2);
          ctxBox(ctx, BRASS, cx - 2, y, 7, 2);
          ctxBox(ctx, BRASS_LIGHT, cx - 2, y, 7, 1);
        }
      } },
    ],
  };
}

// --- pesadas ----------------------------------------------------------------------------------------------------

// Colt M1911: ferrolho reto, cão de espora, trava de empunhadura e placas de madeira com losangos.
export function buildM1911(custom, m) {
  const W = 72, H = 60, accessory = custom.options.accessory, TRAVEL = 9;
  return {
    size: [W, H], pivot: [50, 24], muzzle: [0, 13], hand: [57, 37], load: [58, 54], eject: [32, 9],
    carry: 'magazine', casing: 'round', flashSize: 1.4, smoke: 1.2,
    recoil: { back: 4, up: 13, tilt: 0.42, stiffness: 200, damping: 13 },
    reload: { x: 494, y: 206, angle: -0.25 },
    magazineBase: { x: 53, y: 55, w: 12 },
    spots: { tag: [40, 23], quick: [58, 55], extend: 'magazine' },
    layers: [
      { isMagazine: true, image: layerOf(W, H, r => {
        r.poly([[47, 28], [57, 28], [64, 56], [54, 56]], m.steel(0.5));
        r.rect(53, 55, 12, 2, m.metal[1]);
        r.rect(53, 55, 12, 1, m.metal[4]);
        for (let y = 33; y < 53; y += 4) r.rect(50 + (y - 28) * 0.25, y, 3, 1, BRASS);
      }), pose: p => ({ dy: p.magDrop * 34, hidden: p.magDrop >= 1 }) },
      { image: layerOf(W, H, r => {
        // armação, rabo de castor e cabo
        r.rect(3, 20, 46, 3, m.steel(0.55));
        r.rect(3, 22, 46, 1, m.metal[0]);
        r.poly([[40, 20], [57, 20], [64, 22], [65, 24], [59, 26], [66, 55], [53, 57], [45, 30], [40, 25]], m.steel(0.5));
        r.poly([[47, 28], [57, 27], [63, 50], [53, 52]], wood(m, 0.85, 27, 30));
        for (let y = 30; y < 50; y += 2) for (let x = 48; x < 62; x += 2) if (x > 46 + (y - 28) * 0.28 && x < 56 + (y - 28) * 0.26) r.put(x + (y >> 1) % 2, y, m.grip[1]);
        for (const [x, y] of [[53, 31], [59, 48]]) { r.disc(x, y, 1.8, m.grip[3]); screw(r, m, x, y); }
        r.ring(38, 28, 6.5, 5.2, m.metal[2]);
        r.rect(41, 24, 3, 6, m.metal[3]);
        r.rect(44, 24, 6, 2, m.metal[4]);                                                            // trava do ferrolho
        if (accessory === 'lanyard') lanyard(r, 62, 47);
        if (accessory === 'wrap') wrap(r, [47, 33], [53, 50], 11);
      }) },
      { image: layerOf(W, H, r => {
        r.rect(1, 12, 39, 5, m.metal[4]);                                                           // cano, que aparece com o ferrolho atrás
        r.rect(1, 15, 39, 2, m.metal[2]);
      }) },
      { image: layerOf(W, H, r => {
        r.poly([[1, 9], [58, 9], [59, 20], [0, 20], [0, 11]], m.steel(0.78));
        r.rect(1, 9, 57, 1, m.metal[4]);
        r.rect(0, 19, 59, 1, m.metal[0]);
        r.rect(0, 17, 14, 1, m.metal[1]);
        r.rect(0, 12, 1, 4, BLACK);
        r.disc(3, 18, 1.5, m.metal[1]);
        r.rect(27, 10, 12, 4, BLACK);
        r.rect(29, 11, 9, 2, BRASS);
        for (let x = 47; x < 57; x += 2) r.rect(x, 12, 1, 7, m.metal[1]);
        r.rect(3, 7, 3, 2, m.metal[1]);
        r.rect(51, 6, 5, 3, m.metal[1]);
      }), pose: p => ({ dx: p.bolt * TRAVEL }) },
      { image: layerOf(W, H, r => { r.poly([[57, 18], [60, 10], [65, 8], [67, 11], [63, 13], [62, 20]], m.metal[2]); r.line(61, 10, 65, 8, m.metal[4]); }),
        pose: p => ({ angle: Math.max(p.hammer * 0.3, p.bolt * 0.6), px: 60, py: 19 }) },
    ],
  };
}

// Webley Mk VI: cano oitavado de seis polegadas, trava em estribo e a dobradiça na frente do tambor. Ao quebrar, a
// estrela empurra as seis cápsulas.
export function buildWebley(custom, m) {
  const W = 80, H = 62, HINGE = [34, 31], BREAK = 0.75, accessory = custom.options.accessory;
  const breakPose = p => ({ angle: -p.open * BREAK, px: HINGE[0], py: HINGE[1] });
  const cylinder = phase => layerOf(W, H, r => {
    r.rect(38, 14, 16, 17, m.steel(0.82));
    r.rect(38, 14, 16, 1, m.metal[4]);
    r.rect(38, 30, 16, 1, m.metal[0]);
    for (const y of [17, 22, 27]) {                                                                  // canaletas curtas da Webley
      const fy = y - 2 + phase;
      r.rect(38, fy, 9, 2, m.metal[0]);
      r.rect(38, fy + 2, 9, 1, m.metal[4]);
    }
    for (const y of [18, 25]) r.rect(51, y + phase - 1, 2, 2, m.metal[0]);
  });
  const c = Math.cos(-BREAK), s = Math.sin(-BREAK), at = (x, y) => [Math.round(HINGE[0] + (x - HINGE[0]) * c - (y - HINGE[1]) * s), Math.round(HINGE[1] + (x - HINGE[0]) * s + (y - HINGE[1]) * c)];
  return {
    size: [W, H], pivot: [53, 34], muzzle: [0, 15], hand: [64, 43], load: at(57, 22), eject: [52, 14],
    carry: 'round', casing: 'round', flashSize: 1.4, smoke: 1.7,
    recoil: { back: 3, up: 13, tilt: 0.44, stiffness: 180, damping: 12 },
    reload: { x: 494, y: 206, angle: 0.7 },
    spots: { belt: { x: 10, y: 24, count: 6, on: [16, 21], kind: 'rounds' }, tag: [57, 20] },
    layers: [
      { image: layerOf(W, H, r => {
        // cabo de ébano em bico de pássaro, com a argola do cordão
        r.poly([[56, 27], [66, 28], [71, 38], [76, 53], [72, 58], [62, 57], [60, 45], [54, 37]], wood(m, 0.75, 27, 34));
        outlineTop(r, [[66, 28], [71, 38], [76, 53]], m.grip[4]);
        for (let y = 36; y < 54; y += 2) for (let x = 60; x < 72; x += 3) r.put(x + (y % 4 ? 1 : 0) + Math.floor((y - 36) / 5), y, m.grip[0]);
        screw(r, m, 66, 44);
        r.rect(62, 57, 10, 2, m.metal[1]);
        r.ring(67, 60, 1.9, 0.9, m.metal[3]);
        if (accessory === 'lanyard') lanyard(r, 74, 51);
        if (accessory === 'wrap') wrap(r, [57, 38], [63, 54], 11);
      }) },
      { image: layerOf(W, H, r => {
        trigger(r, m, 48, 39, 7);
        // armação: a ponte de baixo e o escudo da culatra
        r.poly([[54, 12], [61, 14], [67, 28], [64, 33], [54, 38], [36, 36], [31, 33], [33, 30], [54, 30]], m.steel(0.55));
        r.rect(36, 31, 18, 1, m.metal[0]);
        r.line(55, 12, 61, 14, m.metal[4]);
        screw(r, m, 60, 29);
      }) },
      { pose: breakPose, image: layerOf(W, H, r => {
        // cano oitavado: três faces de tons diferentes
        r.rect(0, 11, 38, 3, m.metal[3]);
        r.rect(0, 11, 38, 1, m.metal[4]);
        r.rect(0, 14, 38, 3, m.steel(0.7));
        r.rect(0, 17, 38, 2, m.metal[1]);
        r.rect(0, 13, 1, 4, BLACK);
        r.poly([[2, 11], [3, 5], [7, 5], [10, 11]], m.metal[2]);                                     // massa de mira alta
        r.rect(3, 5, 4, 1, m.metal[4]);
        r.poly([[12, 19], [36, 19], [38, 33], [31, 34], [28, 25]], m.steel(0.52));                   // guia do coldre
        r.rect(8, 8, 46, 3, m.steel(0.62));
        r.rect(36, 8, 22, 3, m.metal[2]);                                                            // ponte de cima
        r.rect(8, 8, 50, 1, m.metal[4]);
        r.disc(...HINGE, 2.4, m.metal[4]);
        r.disc(...HINGE, 1.2, m.metal[0]);
      }) },
      { variants: Object.fromEntries([0, 1, 2].map(k => [`c${k}`, cylinder(k)])), pose: p => ({ ...breakPose(p), variant: `c${Math.floor(p.spin * 3) % 3}` }) },
      // fundo do tambor, com a estrela extratora
      { pose: p => ({ ...breakPose(p), hidden: p.open < 0.12 }), paint: (ctx, p) => {
        const rx = 1 + Math.min(1, (p.open - 0.12) / 0.6) * 5, cx = 54 + rx + p.extract * 4, cy = 22.5;
        ctxBox(ctx, m.metal[1], 54, 15, cx - 54, 15);
        for (let dy = -8; dy <= 8; dy++) {
          const half = Math.floor(rx * Math.sqrt(1 - (dy / 8.6) ** 2));
          ctxBox(ctx, Math.abs(dy) === 8 || half === 0 ? m.metal[0] : dy < -4 ? m.metal[4] : m.metal[2], cx - half, cy + dy, half * 2 + 1, 1);
        }
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + 0.3, hx = cx + Math.cos(a) * rx * 0.55, hy = cy + Math.sin(a) * 5, loaded = i < p.ammo;
          ctxBox(ctx, loaded ? BRASS : BLACK, hx - 1, hy - 1, Math.max(1, Math.round(rx * 0.4)), 2);
        }
      } },
      // estribo da trava, que cai para trás antes de a arma abrir
      { image: layerOf(W, H, r => { r.poly([[54, 6], [60, 5], [63, 9], [61, 16], [57, 15], [58, 10]], m.metal[3]); r.rect(55, 5, 5, 1, m.metal[4]); r.rect(54, 4, 2, 3, m.metal[1]); }),
        pose: p => ({ angle: p.latch * 0.6, px: 60, py: 15 }) },
      { image: layerOf(W, H, r => { r.poly([[60, 18], [62, 8], [68, 6], [72, 9], [66, 12], [66, 21]], m.metal[1]); r.line(63, 8, 68, 6, m.metal[4]); }),
        pose: p => ({ angle: p.hammer * 0.45, px: 63, py: 19 }) },
    ],
  };
}

// Luger P08: cano fino e cônico à mostra, cabo muito inclinado e o ferrolho de joelho, que dobra para cima a cada tiro.
export function buildLuger(custom, m) {
  const W = 72, H = 60, KNEE_Y = 13, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [46, 22], muzzle: [0, 14], hand: [57, 35], load: [64, 50], eject: [38, 9],
    carry: 'magazine', casing: 'round', flashSize: 0.85, smoke: 0.5,
    recoil: { back: 4, up: 7, tilt: 0.22, stiffness: 290, damping: 18 },
    reload: { x: 494, y: 206, angle: -0.3 },
    magazineBase: { x: 59, y: 53, w: 11 },
    spots: { tag: [36, 21], quick: [63, 52], extend: 'magazine' },
    layers: [
      { isMagazine: true, image: layerOf(W, H, r => {
        r.poly([[46, 28], [54, 27], [69, 52], [61, 55]], m.metal[3]);
        r.disc(64, 54, 3.2, 0x8a6a40);                                                               // botão de madeira do pente
        r.disc(63.5, 53.5, 1.8, 0xb08c58);
        r.rect(59, 53, 11, 1, m.metal[1]);
      }), pose: p => ({ dx: p.magDrop * 12, dy: p.magDrop * 30, hidden: p.magDrop >= 1 }) },
      { image: layerOf(W, H, r => {
        // cabo inclinado, com as placas quadriculadas
        r.poly([[41, 20], [56, 20], [61, 24], [72, 49], [58, 54], [47, 33]], m.steel(0.6));
        r.poly([[46, 26], [56, 24], [68, 48], [59, 51]], wood(m, 0.88, 24, 32));
        for (let y = 28; y < 49; y += 2) for (let x = 48; x < 67; x += 2) { const left = 46 + (y - 26) * 0.52; if (x > left + 2 && x < left + 10) r.put(x + (y >> 1) % 2, y, m.grip[1]); }
        r.disc(62, 45, 1.4, m.metal[4]);
        // armação e guarda-mato redondo
        r.poly([[24, 17], [56, 16], [58, 23], [42, 25], [27, 23]], m.steel(0.62));
        r.ring(37, 28, 6.8, 5.4, m.metal[2]);
        r.line(39, 24, 37, 30, m.metal[3], 2);
        r.disc(30, 20, 1.6, m.metal[4]);
        if (accessory === 'lanyard') lanyard(r, 61, 25);
        if (accessory === 'wrap') wrap(r, [46, 31], [57, 49], 11);
      }) },
      // conjunto do cano: recua um pouco antes de o joelho dobrar
      { pose: p => ({ dx: p.bolt * 2 }), image: layerOf(W, H, r => {
        r.poly([[0, 12], [27, 11], [27, 18], [0, 16]], m.steel(0.78));
        r.line(0, 12, 27, 11, m.metal[4]);
        r.rect(0, 13, 1, 2, BLACK);
        r.poly([[2, 12], [4, 8], [6, 8], [7, 12]], m.metal[1]);
        r.rect(25, 9, 5, 10, m.steel(0.6));
        r.rect(25, 9, 5, 1, m.metal[4]);
        r.poly([[30, 11], [58, 12], [60, 18], [30, 19]], m.steel(0.7));
        r.rect(30, 18, 30, 1, m.metal[0]);
        r.rect(31, 10, 5, 2, m.metal[2]);
      }) },
      // ferrolho e joelho
      { paint: (ctx, p) => {
        const back = p.bolt * 9, ax = 36 + back, rx = 58, half = (rx - ax) / 2, rise = Math.sqrt(Math.max(0, 121 - half * half)), kx = ax + half, ky = KNEE_Y - rise;
        ctxBox(ctx, BLACK, 33, 12, back, 4);
        ctxBox(ctx, m.metal[3], 30 + back, 11, 8, 5);
        ctxBox(ctx, m.metal[4], 30 + back, 11, 8, 1);
        ctxLine(ctx, m.metal[2], ax, KNEE_Y, kx, ky, 4);
        ctxLine(ctx, m.metal[1], kx, ky, rx, KNEE_Y, 4);
        ctxLine(ctx, m.metal[4], ax, KNEE_Y - 2, kx, ky - 2);
        ctxDisc(ctx, kx, ky, 4, m.metal[0]);
        ctxDisc(ctx, kx, ky, 3, m.metal[3]);
        ctxDisc(ctx, kx - 1, ky - 1, 1, m.metal[4]);
        ctxDisc(ctx, rx, KNEE_Y, 2, m.metal[2]);
      } },
    ],
  };
}

// --- fuzis ------------------------------------------------------------------------------------------------------

// StG 44: tubo de gás sobre o cano, guarda-mão de chapa, pente comprido e curvo e coronha de madeira.
export function buildStg44(custom, m) {
  const W = 154, H = 62, accessory = custom.options.accessory, base = { x: 54, y: 53, w: 13 };
  return {
    size: [W, H], pivot: [92, 20], muzzle: [0, 16], hand: [99, 34], load: [62, 52], eject: [78, 12],
    carry: 'magazine', casing: 'long', flashSize: 1.15, smoke: 0.9,
    recoil: { back: 9, up: 11, tilt: 0.3, stiffness: 230, damping: 15, shake: 0.6 },
    reload: { x: 496, y: 198, angle: -0.3 }, magazineBase: base,
    spots: { belt: { x: 122, y: 20, count: 6, on: [124, 23], kind: 'rounds' }, tag: [80, 20], quick: [59, 50], extend: 'magazine' },
    layers: [
      magazineLayer(W, H, m, [[66, 25], [78, 25], [76, 38], [67, 54], [54, 53], [63, 38]], base, { ribs: 6 }),
      { image: layerOf(W, H, r => {
        r.poly([[106, 13], [124, 14], [151, 17], [152, 40], [142, 41], [120, 28], [106, 26]], wood(m, 0.8, 13, 30));
        outlineTop(r, [[106, 13], [124, 14], [151, 17]], m.grip[4]);
        r.rect(150, 17, 2, 24, m.metal[1]);
        r.poly([[91, 25], [102, 24], [109, 44], [99, 47], [95, 36]], wood(m, 0.7, 24, 24));
        for (let i = 0; i < 4; i++) r.line(96 + i * 2, 28 + i, 101 + i * 2, 42 + i, m.grip[0]);
        if (accessory === 'sling') sling(r, [136, 34], [26, 21], 18);
      }) },
      { image: layerOf(W, H, r => {
        // cano com a porca da boca e a torre da massa de mira
        tube(r, m, 2, 15, 30, 4, 0.7);
        r.rect(0, 14, 5, 6, m.metal[1]);
        r.rect(0, 16, 1, 2, BLACK);
        // tubo de gás, quase tão grosso quanto o cano, com a vareta saindo na frente
        tube(r, m, 12, 9, 24, 4, 0.8);
        r.rect(8, 10, 5, 2, m.metal[3]);
        r.poly([[13, 19], [14, 5], [18, 5], [20, 19]], m.steel(0.5));
        r.ring(16, 4, 3, 1.8, m.metal[1]);
        // guarda-mão de chapa com friso
        r.poly([[32, 8], [66, 8], [66, 23], [34, 23]], m.steel(0.6));
        r.rect(32, 8, 34, 1, m.metal[4]);
        r.rect(34, 22, 32, 1, m.metal[0]);
        for (const x of [37, 45, 53]) { r.rect(x, 12, 6, 2, m.metal[1]); r.rect(x, 18, 6, 2, m.metal[1]); }
        trigger(r, m, 88, 30);
        // corpo estampado, com o poço do pente saliente
        r.poly([[64, 7], [104, 8], [108, 13], [108, 26], [64, 27]], m.steel(0.64));
        r.rect(64, 7, 40, 1, m.metal[4]);
        r.rect(64, 17, 44, 1, m.metal[1]);
        r.rect(64, 16, 44, 1, m.metal[3]);
        r.rect(72, 10, 15, 5, BLACK);
        r.rect(64, 24, 16, 4, m.metal[1]);
        r.rect(64, 3, 10, 3, m.metal[1]);                                                            // alça tangente
        r.line(64, 3, 73, 5, m.metal[4]);
        r.disc(97, 22, 1.7, m.metal[4]);
        screw(r, m, 104, 22);
        if (accessory === 'bayonet') bayonet(r, 0, 22, 32);
      }) },
      handleLayer(W, H, m, 73, 11, 8, 3, 10),
    ],
  };
}

// M1 Garand: madeira de ponta a ponta, sem pente à mostra. O clipe vazio salta por cima no fim e entra outro inteiro.
export function buildGarand(custom, m) {
  const W = 174, H = 46, accessory = custom.options.accessory;
  return {
    size: [W, H], pivot: [100, 18], muzzle: [0, 11], hand: [115, 27], load: [86, 9], eject: [88, 8],
    carry: 'clip', casing: 'long', flashSize: 1.35, smoke: 1.1,
    recoil: { back: 11, up: 8, tilt: 0.24, stiffness: 200, damping: 15 },
    reload: { x: 498, y: 204, angle: 0.1 },
    spots: { belt: { x: 132, y: 19, count: 6, on: [134, 22], kind: 'rounds' }, tag: [94, 18], quick: [88, 18] },
    layers: [
      // clipe de oito: escondido na arma, salta para cima quando ela esvazia
      { image: layerOf(W, H, r => {
        for (let i = 0; i < 4; i++) { r.rect(82 + i * 3, 9, 2, 3, COPPER); r.rect(82 + i * 3, 12, 2, 6, BRASS); }
        r.rect(81, 14, 13, 6, m.metal[3]);
        r.rect(81, 14, 13, 1, m.metal[4]);
      }), pose: p => ({ dy: -p.magDrop * 22, angle: p.magDrop * 0.5, px: 88, py: 14, hidden: p.magDrop <= 0 || p.magDrop >= 1 }) },
      { image: layerOf(W, H, r => {
        // cano, cilindro de gás por baixo e massa de mira com orelhas
        tube(r, m, 0, 9, 50, 4, 0.75);
        r.rect(0, 10, 1, 2, BLACK);
        tube(r, m, 6, 14, 24, 5, 0.6);
        r.rect(5, 13, 3, 7, m.metal[1]);
        r.rect(24, 8, 5, 12, m.metal[2]);
        r.rect(7, 4, 2, 5, m.metal[1]);
        r.rect(12, 4, 2, 5, m.metal[1]);
        r.rect(10, 5, 1, 4, m.metal[4]);
        // telha de madeira em cima, em dois pedaços, e a coronha inteira embaixo
        r.poly([[30, 8], [74, 8], [74, 14], [30, 14]], wood(m, 0.95, 8, 12));
        r.rect(46, 7, 4, 13, m.metal[2]);
        r.rect(46, 7, 1, 13, m.metal[4]);
        r.poly([[30, 14], [106, 15], [118, 17], [130, 18], [170, 18], [171, 41], [160, 42], [130, 33], [119, 34], [110, 31], [102, 25], [30, 22]], wood(m, 0.8, 14, 30));
        outlineTop(r, [[106, 15], [118, 17], [130, 18], [169, 18]], m.grip[4]);
        r.line(30, 21, 100, 24, m.grip[0]);
        r.rect(46, 14, 4, 8, m.metal[1]);
        r.rect(169, 18, 3, 24, m.metal[1]);
        trigger(r, m, 102, 31);
        r.rect(82, 23, 24, 3, m.metal[1]);
        // culatra aberta em cima, com a alça de mira de tambor
        r.poly([[74, 8], [80, 7], [104, 8], [110, 11], [110, 17], [74, 17]], m.steel(0.66));
        r.rect(80, 7, 18, 4, BLACK);
        r.rect(100, 4, 7, 6, m.metal[2]);
        r.disc(103, 9, 2.6, m.metal[3]);
        r.disc(103, 9, 1.2, m.metal[0]);
        r.rect(102, 2, 3, 2, m.metal[1]);
        if (accessory === 'sling') sling(r, [154, 38], [38, 21], 12);
        if (accessory === 'bayonet') bayonet(r, 0, 20, 32);
      }) },
      // vareta de operação: corre pelo lado e leva o ferrolho junto
      { image: layerOf(W, H, r => {
        r.rect(60, 14, 24, 2, m.metal[3]);
        r.rect(60, 14, 24, 1, m.metal[4]);
        r.rect(80, 9, 14, 4, POLISHED[2]);
        r.rect(80, 9, 14, 1, POLISHED[4]);
        r.poly([[82, 12], [90, 11], [92, 15], [84, 17]], m.metal[4]);
      }), pose: p => ({ dx: p.bolt * 11 }) },
    ],
  };
}

// M1 Carbine: curta e leve, cano fino à mostra, um furo na coronha para a bandoleira e pente curvo de trinta.
export function buildCarbine(custom, m) {
  const W = 138, H = 54, accessory = custom.options.accessory, base = { x: 57, y: 45, w: 11 };
  return {
    size: [W, H], pivot: [78, 17], muzzle: [0, 11], hand: [92, 26], load: [63, 43], eject: [68, 8],
    carry: 'magazine', casing: 'round', flashSize: 0.9, smoke: 0.6,
    recoil: { back: 5, up: 5, tilt: 0.14, stiffness: 320, damping: 21 },
    reload: { x: 494, y: 198, angle: -0.25 }, magazineBase: base,
    spots: { belt: { x: 104, y: 19, count: 4, on: [106, 22], kind: 'rounds' }, tag: [74, 15], quick: [62, 42], extend: 'magazine' },
    layers: [
      magazineLayer(W, H, m, [[63, 21], [73, 21], [72, 33], [67, 46], [57, 45], [62, 33]], base),
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 9, 42, 4, 0.75);
        r.rect(0, 10, 1, 2, BLACK);
        r.rect(4, 4, 2, 5, m.metal[1]);
        r.rect(9, 4, 2, 5, m.metal[1]);
        r.rect(7, 5, 1, 4, m.metal[4]);
        r.rect(3, 8, 9, 1, m.metal[2]);
        // telha e coronha finas
        r.poly([[28, 8], [58, 8], [58, 13], [28, 13]], wood(m, 0.98, 8, 10));
        r.poly([[25, 13], [84, 14], [94, 16], [104, 17], [134, 17], [135, 37], [126, 38], [104, 30], [95, 31], [87, 28], [80, 23], [27, 21]], wood(m, 0.88, 13, 26));
        outlineTop(r, [[84, 14], [94, 16], [104, 17], [133, 17]], m.grip[4]);
        r.rect(26, 7, 4, 15, m.metal[2]);
        r.rect(26, 7, 1, 15, m.metal[4]);
        r.rect(133, 17, 2, 21, m.metal[1]);
        r.ellipse(118, 25, 3, 6, m.grip[0]);                                                         // furo da bandoleira, com o frasco de óleo
        r.rect(117, 21, 2, 8, m.metal[3]);
        trigger(r, m, 81, 28, 5);
        r.poly([[56, 7], [84, 8], [89, 11], [89, 16], [56, 16]], m.steel(0.64));
        r.rect(56, 7, 28, 1, m.metal[4]);
        r.rect(62, 8, 14, 4, BLACK);
        r.rect(82, 4, 5, 4, m.metal[1]);
        r.rect(60, 19, 15, 3, m.metal[1]);
        if (accessory === 'sling') sling(r, [118, 27], [30, 20], 14);
        if (accessory === 'bayonet') bayonet(r, 0, 16, 28);
      }) },
      { image: layerOf(W, H, r => {
        r.rect(40, 14, 24, 2, m.metal[2]);
        r.rect(62, 9, 11, 3, POLISHED[2]);
        r.rect(62, 9, 11, 1, POLISHED[4]);
        r.poly([[62, 11], [69, 10], [70, 15], [63, 16]], m.metal[4]);
      }), pose: p => ({ dx: p.bolt * 8 }) },
    ],
  };
}

// --- precisão ---------------------------------------------------------------------------------------------------

const turn = (x, y, px, py, a) => {
  const c = Math.cos(a), s = Math.sin(a), dx = x - px, dy = y - py;
  return [px + dx * c - dy * s, py + dx * s + dy * c];
};

// Camadas do ferrolho manual: o corpo corre para trás e o cabo levanta e gira em volta dele.
// `at`: centro do corpo; `knob`: ponta do cabo em repouso.
function boltAction(W, H, { at: [bx, by], knob, length, travel, lift, knobSize }) {
  const knobAt = p => { const [x, y] = turn(knob[0], knob[1], bx, by, -p.boltLift * lift); return [x + p.boltBack * travel, y]; };
  return {
    handPath: p => ({ point: knobAt(p), weight: p.actionHand }),
    layers: [
      { pose: p => ({ hidden: p.boltBack < 0.35 || (!p.spent && p.ammo <= 0) }), paint: (ctx, p) => {
        const x = bx - length + 4;
        ctxBox(ctx, p.spent ? 0xb08030 : BRASS, x, by - 2, 12, 3);
        ctxBox(ctx, BRASS_LIGHT, x, by - 2, 12, 1);
        if (!p.spent) ctxBox(ctx, COPPER, x - 4, by - 1, 4, 2);
      } },
      { image: layerOf(W, H, r => {
        r.rect(bx - length, by - 2, length + 5, 4, POLISHED[2]);
        r.rect(bx - length, by - 2, length + 5, 1, POLISHED[4]);
        r.rect(bx - length, by + 1, length + 5, 1, POLISHED[0]);
        r.rect(bx + 5, by - 3, 4, 6, POLISHED[1]);
        r.rect(bx + 5, by - 3, 4, 1, POLISHED[3]);
      }), pose: p => ({ dx: p.boltBack * travel }) },
      { image: layerOf(W, H, r => {
        r.line(bx, by, knob[0], knob[1], POLISHED[1], 3);
        r.line(bx, by - 1, knob[0], knob[1] - 1, POLISHED[3]);
        r.disc(...knob, knobSize, POLISHED[1]);
        r.disc(knob[0] - 0.5, knob[1] - 0.5, knobSize - 0.9, POLISHED[3]);
        r.put(knob[0] - 1, knob[1] - 1, POLISHED[4]);
      }), pose: p => ({ dx: p.boltBack * travel, angle: -p.boltLift * lift, px: bx, py: by }) },
    ],
  };
}

// Luneta com torres; `x`, `y`, `w` do tubo. Os suportes ficam por conta de cada arma.
function scopeTube(r, x, y, w, bell) {
  const dark = [0x0e0e12, 0x1c1c22, 0x2e2e36, 0x48484f, 0x6a6a74];
  r.rect(x, y, w, 5, (px, py) => dither(px, py, 0.6 - (py - y) / 9, dark, 0.7));
  r.rect(x, y, w, 1, dark[4]);
  r.rect(x - bell, y - 1, bell + 1, 7, (px, py) => dither(px, py, 0.6 - (py - y) / 11, dark, 0.7));
  r.rect(x - bell, y - 1, bell + 1, 1, dark[4]);
  r.rect(x - bell, y, 2, 5, 0x2a5a88);
  r.put(x - bell, y + 1, 0x6ab0e8);
  r.rect(x + w - 1, y - 1, 7, 7, dark[2]);
  r.rect(x + w - 1, y - 1, 7, 1, dark[4]);
  r.rect(x + Math.round(w / 2) - 2, y - 2, 5, 2, dark[3]);
}
const glint = (x, y) => ({
  pose: p => ({ hidden: p.t % 3.6 < 3.4 }),
  paint: ctx => { ctxBox(ctx, 0xffffff, x - 2, y, 5, 1); ctxBox(ctx, 0xffffff, x, y - 2, 1, 5); },
});

// Kar98k de atirador: luneta alta em dois suportes, cabo do ferrolho dobrado para baixo e o disco de aço na coronha.
export function buildKar98k(custom, m) {
  const W = 180, H = 54, accessory = custom.options.accessory;
  const bolt = boltAction(W, H, { at: [112, 19], knob: [118, 30], length: 22, travel: 16, lift: 1.5, knobSize: 3 });
  return {
    size: [W, H], pivot: [106, 22], muzzle: [0, 16], hand: [122, 33], load: [98, 17], eject: [100, 14],
    carry: 'round', casing: 'long', flashSize: 1.8, smoke: 1.6,
    recoil: { back: 13, up: 7, tilt: 0.18, stiffness: 130, damping: 11 },
    reload: { x: 498, y: 200, angle: 0.28 }, handPath: bolt.handPath,
    spots: { belt: { x: 136, y: 23, count: 6, on: [138, 26], kind: 'rounds' }, tag: [94, 23], quick: [100, 26] },
    layers: [
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 14, 40, 4, 0.7);
        r.rect(0, 15, 1, 2, BLACK);
        r.ring(6, 11, 3.6, 2.4, m.metal[1]);                                                         // massa de mira com capuz
        r.rect(5, 10, 1, 4, m.metal[4]);
        // madeira quase até a boca, com o sulco dos dedos e as duas braçadeiras
        r.poly([[18, 13], [84, 12], [84, 17], [18, 17]], wood(m, 0.95, 12, 10));
        r.poly([[18, 17], [114, 19], [124, 22], [136, 23], [176, 24], [177, 48], [166, 49], [138, 39], [126, 40], [116, 36], [108, 30], [84, 27], [18, 24]], wood(m, 0.82, 17, 32));
        outlineTop(r, [[114, 19], [124, 22], [136, 23], [175, 24]], m.grip[4]);
        r.line(50, 21, 82, 23, m.grip[0], 2);
        for (const x of [18, 42]) { r.rect(x, 12, 5, 13, m.metal[2]); r.rect(x, 12, 1, 13, m.metal[4]); }
        r.rect(12, 19, 8, 2, m.metal[3]);                                                            // vareta de limpeza
        r.rect(175, 24, 3, 25, m.metal[1]);
        r.disc(156, 34, 3.4, m.metal[2]);
        r.disc(156, 34, 1.6, BLACK);
        // culatra, guarda-mato e fundo do depósito
        r.poly([[84, 12], [116, 13], [119, 20], [84, 22]], m.steel(0.64));
        r.rect(84, 12, 32, 1, m.metal[4]);
        r.rect(90, 16, 18, 4, BLACK);
        r.rect(86, 28, 22, 3, m.metal[1]);
        trigger(r, m, 112, 37);
        // luneta nos suportes altos
        r.poly([[78, 12], [80, 6], [85, 6], [87, 12]], m.metal[1]);
        r.poly([[108, 13], [109, 6], [114, 6], [116, 13]], m.metal[1]);
        scopeTube(r, 72, 3, 44, 8);
        if (accessory === 'sling') sling(r, [154, 35], [44, 24], 12);
        if (accessory === 'bayonet') bayonet(r, 0, 23, 34);
      }) },
      ...bolt.layers,
      glint(65, 5),
    ],
  };
}

// Mosin-Nagant: o mais comprido de todos, bétula avermelhada, depósito pontudo na frente do gatilho e cabo reto.
export function buildMosin(custom, m) {
  const W = 188, H = 46, accessory = custom.options.accessory;
  const bolt = boltAction(W, H, { at: [118, 12], knob: [123, 21], length: 22, travel: 16, lift: 1.35, knobSize: 3.4 });
  return {
    size: [W, H], pivot: [112, 16], muzzle: [0, 10], hand: [130, 26], load: [104, 10], eject: [106, 8],
    carry: 'round', casing: 'long', flashSize: 1.9, smoke: 1.7,
    recoil: { back: 14, up: 8, tilt: 0.2, stiffness: 125, damping: 10 },
    reload: { x: 498, y: 200, angle: 0.28 }, handPath: bolt.handPath,
    spots: { belt: { x: 146, y: 18, count: 6, on: [148, 21], kind: 'rounds' }, tag: [98, 15], quick: [102, 28] },
    layers: [
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 8, 46, 4, 0.78);
        r.rect(0, 9, 1, 2, BLACK);
        r.ring(8, 5, 3.4, 2.2, m.metal[1]);
        r.rect(7, 4, 1, 4, m.metal[4]);
        r.poly([[22, 7], [78, 6], [78, 11], [22, 11]], wood(m, 1, 6, 10));
        r.poly([[22, 11], [120, 13], [130, 16], [142, 18], [183, 19], [184, 41], [174, 42], [144, 33], [132, 32], [122, 29], [92, 22], [22, 18]], wood(m, 0.9, 11, 32));
        outlineTop(r, [[120, 13], [130, 16], [142, 18], [182, 19]], m.grip[4]);
        for (const x of [32, 62]) { r.rect(x, 6, 4, 13, m.metal[2]); r.rect(x, 6, 1, 13, m.metal[4]); }
        for (const x of [50, 158]) { const y = x === 50 ? 14 : 27; r.rect(x - 3, y - 1, 7, 3, m.metal[2]); r.rect(x - 1, y, 3, 1, BLACK); }   // rasgos da bandoleira
        r.rect(10, 13, 13, 2, m.metal[3]);
        r.rect(182, 19, 3, 23, m.metal[1]);
        // alça tangente, culatra facetada
        r.poly([[78, 6], [80, 3], [92, 5], [92, 7]], m.metal[1]);
        r.line(80, 3, 92, 5, m.metal[4]);
        r.poly([[90, 6], [120, 7], [126, 13], [90, 16]], m.steel(0.7));
        r.rect(90, 6, 28, 2, m.metal[4]);
        r.rect(96, 9, 18, 4, BLACK);
        // depósito pontudo, que se junta ao guarda-mato
        r.poly([[94, 20], [113, 22], [112, 31], [106, 32]], m.steel(0.52));
        r.line(94, 21, 106, 32, m.metal[4]);
        trigger(r, m, 118, 31);
        if (accessory === 'sling') sling(r, [158, 29], [50, 16], 13);
        if (accessory === 'bayonet') {                                                               // baioneta de espeto, como a russa
          r.rect(0, 15, 34, 2, POLISHED[3]);
          r.rect(4, 16, 30, 1, POLISHED[1]);
          r.rect(26, 12, 5, 6, POLISHED[1]);
        }
      }) },
      ...bolt.layers,
    ],
  };
}

// Gewehr 43: semiautomático de madeira laminada, telha com rasgos, pente curto de dez e a luneta curta recuada.
export function buildG43(custom, m) {
  const W = 172, H = 60, accessory = custom.options.accessory, base = { x: 80, y: 47, w: 17 };
  return {
    size: [W, H], pivot: [100, 24], muzzle: [0, 17], hand: [116, 35], load: [88, 46], eject: [88, 15],
    carry: 'magazine', casing: 'long', flashSize: 1.5, smoke: 1.2,
    recoil: { back: 11, up: 9, tilt: 0.24, stiffness: 180, damping: 14 },
    reload: { x: 496, y: 198, angle: -0.2 }, magazineBase: base,
    spots: { belt: { x: 130, y: 27, count: 6, on: [132, 30], kind: 'rounds' }, tag: [86, 25], quick: [88, 45], extend: 'magazine' },
    layers: [
      magazineLayer(W, H, m, [[80, 29], [96, 29], [97, 47], [81, 48]], base, { ribs: 4 }),
      { image: layerOf(W, H, r => {
        tube(r, m, 0, 15, 44, 4, 0.7);
        r.rect(0, 16, 1, 2, BLACK);
        r.rect(0, 14, 4, 6, m.metal[1]);
        r.poly([[8, 15], [10, 8], [14, 8], [18, 15]], m.metal[2]);
        r.ring(12, 9, 3.2, 2, m.metal[1]);
        tube(r, m, 22, 11, 14, 4, 0.55);
        // telha de baquelite com rasgos de ventilação
        r.poly([[34, 11], [74, 11], [74, 19], [34, 19]], (x, y) => dither(x, y, 0.5 - (y - 11) / 24, [0x1c120c, 0x2e1c12, 0x44291a, 0x5c3a24, 0x7a5236], 0.6));
        for (let x = 38; x < 72; x += 7) r.rect(x, 14, 5, 2, BLACK);
        // coronha laminada: listras finas
        const laminate = (x, y) => { const c = wood(m, 0.82, 19, 32)(x, y); return (y + (x >> 4)) % 4 === 0 ? mix(c, 0x000000, 0.25) : c; };
        r.poly([[28, 19], [108, 21], [118, 25], [130, 27], [168, 28], [169, 52], [158, 53], [132, 43], [122, 45], [112, 41], [104, 34], [80, 31], [28, 27]], laminate);
        outlineTop(r, [[108, 21], [118, 25], [130, 27], [167, 28]], m.grip[4]);
        r.rect(30, 11, 4, 16, m.metal[2]);
        r.rect(30, 11, 1, 16, m.metal[4]);
        r.rect(167, 28, 3, 25, m.metal[1]);
        r.rect(146, 36, 8, 3, m.grip[0]);
        // culatra quadrada, com o trilho da luneta do lado
        r.poly([[74, 12], [106, 12], [112, 17], [112, 23], [74, 26]], m.steel(0.62));
        r.rect(74, 12, 32, 1, m.metal[4]);
        r.rect(80, 14, 18, 4, BLACK);
        r.rect(78, 28, 22, 3, m.metal[1]);
        trigger(r, m, 106, 40);
        r.rect(95, 8, 9, 8, m.metal[1]);
        r.rect(95, 8, 9, 1, m.metal[3]);
        r.disc(99, 14, 1.6, m.metal[4]);
        scopeTube(r, 84, 3, 30, 5);
        if (accessory === 'sling') sling(r, [150, 39], [34, 27], 13);
        if (accessory === 'bayonet') bayonet(r, 0, 22, 32);
      }) },
      { image: layerOf(W, H, r => {
        r.rect(81, 15, 14, 3, POLISHED[2]);
        r.rect(81, 15, 14, 1, POLISHED[4]);
        r.rect(88, 16, 4, 7, POLISHED[1]);
        r.disc(90, 23, 2.2, POLISHED[3]);
      }), pose: p => ({ dx: p.bolt * 10 }) },
      glint(80, 5),
    ],
  };
}

export const WAR_BUILDERS = {
  m1897: buildM1897, lupara: buildLupara, auto5: buildAuto5, ppsh41: buildPpsh, thompson: buildThompson, mg42: buildMg42,
  m1911: buildM1911, webley: buildWebley, luger: buildLuger, stg44: buildStg44, garand: buildGarand, m1carbine: buildCarbine,
  kar98k: buildKar98k, mosin: buildMosin, g43: buildG43,
};
