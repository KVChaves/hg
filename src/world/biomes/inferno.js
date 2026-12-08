import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { trackAt } from '../track.js';
import { acrossRoad, alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { beam, createModel, shapes } from '../meshKit.js';

// Inferno: não é vulcão nem pedra natural, é uma catedral do inferno. Preto e vermelho-sangue, brasas subindo em vez
// de cair, colunas de vértebras, gárgulas sobre pilares, braseiros acesos, correntes gigantes atravessando por cima
// da pista com jaulas penduradas e agulhas de basalto. No meio do traçado, um demônio colossal sentado, de olhos
// acesos, que se vê de qualquer ponto. O salto cruza o abismo com uma mão gigante subindo de dentro dele; o tubo é a
// garganta de uma besta (entra-se pela boca, cheia de presas, e as costelas passam por cima); em dois trechos a pista
// corre na beira do abismo sem mureta. Na pista, colunas de ossos tombam, jaulas despencam e estacas em brasa ficam fincadas.

const BONE = 0xe8dcc0, BONE_DARK = 0xb8a888, BASALT = 0x1e1214, BLOOD = 0x8a0e0e, LAVA = 0xff4a10, GLOW = 0xffa030;

// Agulha de basalto: cones empilhados e tortos, com veios de lava.
function spireParts() {
  const model = createModel();
  model.add(BASALT, shapes.cone(4, 22, 6), { y: 11, rz: 0.06 });
  model.add(0x2a1a1c, shapes.cone(2.4, 14, 5), { x: 2.6, y: 7, rz: -0.25 });
  model.add(0x2a1a1c, shapes.cone(1.8, 10, 5), { x: -2.4, y: 5, z: 1, rz: 0.3 });
  model.add(LAVA, shapes.box(0.3, 9, 0.3), { x: 1.2, y: 6, z: 2.2, rz: 0.15 }, { glow: true });
  model.add(LAVA, shapes.box(0.25, 6, 0.25), { x: -1.4, y: 4, z: -2.4, rz: -0.2 }, { glow: true });
  return model.parts();
}

// Coluna de vértebras com uma caveira no topo e costelas abertas.
function boneColumnParts() {
  const model = createModel();
  for (let i = 0; i < 6; i++) {
    model.add(BONE, shapes.cyl(0.7, 0.85, 1, 7), { y: 0.5 + i * 1.35 });
    model.add(BONE_DARK, shapes.cyl(0.42, 0.42, 0.4, 6), { y: 1.2 + i * 1.35 });
    if (i > 1) for (const s of [-1, 1]) model.add(BONE, beam([0, 0.6 + i * 1.35, 0], [s * 2.2, 1.6 + i * 1.35, 0.6], 0.18));
  }
  model.add(BONE, shapes.ball(1.1, 1), { y: 9.2, sy: 1.1 });
  model.add(BONE, shapes.box(1.1, 0.6, 1), { y: 8.5, z: 0.5 });
  for (const s of [-1, 1]) model.add(0x0a0404, shapes.box(0.35, 0.35, 0.2), { x: s * 0.38, y: 9.3, z: 0.98 });
  for (const s of [-1, 1]) model.add(LAVA, shapes.box(0.16, 0.16, 0.1), { x: s * 0.38, y: 9.3, z: 1.06 }, { glow: true });
  for (const s of [-1, 1]) model.add(0x2a1a14, shapes.cone(0.3, 2, 5), { x: s * 0.9, y: 10.6, rz: -s * 0.5 });
  return model.parts();
}

// Gárgula agachada em cima de um pilar, de asas meio abertas e olhos acesos.
function gargoyleParts() {
  const model = createModel(), top = 6;
  model.add(0x2a1a1c, shapes.box(1.6, top, 1.6), { y: top / 2 });
  model.add(0x3a2426, shapes.box(2.1, 0.5, 2.1), { y: top + 0.25 });
  model.add(0x3a2426, shapes.box(2.1, 0.6, 2.1), { y: 0.3 });
  model.add(0x2a2224, shapes.box(1, 1.3, 1.2), { y: top + 1.15, rx: 0.3 });
  model.add(0x2a2224, shapes.box(0.8, 0.7, 0.8), { y: top + 2.1, z: 0.4 });
  for (const s of [-1, 1]) {
    model.add(0x2a2224, shapes.cone(0.15, 0.7, 4), { x: s * 0.3, y: top + 2.6, z: 0.4, rz: -s * 0.4 });
    model.add(0x2a2224, shapes.box(0.12, 1.6, 1.4), { x: s * 0.9, y: top + 1.8, z: -0.3, rz: s * 0.7 });
    model.add(LAVA, shapes.box(0.14, 0.1, 0.08), { x: s * 0.18, y: top + 2.2, z: 0.82 }, { glow: true });
  }
  return model.parts();
}

// Braseiro de ferro: tigela no tripé com fogo.
function brazierParts() {
  const model = createModel();
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; model.add(0x2a2224, beam([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a) * 0.4, 2.4, Math.sin(a) * 0.4], 0.12)); }
  model.add(0x3a2a24, shapes.cyl(1, 0.5, 0.7, 8), { y: 2.7 });
  model.add(LAVA, shapes.cone(0.8, 1.9, 6), { y: 3.9 }, { glow: true });
  model.add(GLOW, shapes.cone(0.45, 1.2, 5), { y: 3.6 }, { glow: true });
  return model.parts();
}

// Poça e rio de lava (chatos no chão, brilhando).
function lavaPoolParts() {
  const model = createModel();
  model.add(BASALT, shapes.cyl(7, 8, 0.6, 12), { y: 0.1 });
  model.add(LAVA, shapes.cyl(5.6, 5.6, 0.65, 12), { y: 0.15 }, { glow: true });
  model.add(GLOW, shapes.cyl(2.4, 2.4, 0.7, 8), { x: 1, y: 0.18, z: -0.6 }, { glow: true });
  return model.parts();
}

// Forca de ferro com uma gaiola pendurada (beira da pista).
function gibbetParts() {
  const model = createModel();
  model.add(0x2a2224, shapes.box(0.4, 8, 0.4), { y: 4 });
  model.add(0x2a2224, shapes.box(3.6, 0.4, 0.4), { x: 1.6, y: 7.8 });
  model.add(0x2a2224, beam([0, 6.2, 0], [1.6, 7.8, 0], 0.25));
  model.add(0x5a5456, shapes.box(0.06, 1.6, 0.06), { x: 3.2, y: 6.9 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; model.add(0x3a3436, shapes.box(0.08, 1.9, 0.08), { x: 3.2 + Math.cos(a) * 0.7, y: 5.1, z: Math.sin(a) * 0.7 }); }
  model.add(0x3a3436, shapes.cone(0.75, 0.5, 8), { x: 3.2, y: 6.3 });
  model.add(BONE, shapes.ball(0.3, 0), { x: 3.2, y: 5.4 });
  return model.parts();
}

// Correntes gigantes atravessando a pista entre dois obeliscos chifrudos, com uma jaula no meio.
function chainArch(random) {
  const model = createModel(), half = 15, top = 16;
  for (const s of [-1, 1]) {
    model.add(BASALT, shapes.box(2.6, top, 2.6), { x: s * half, y: top / 2 });
    model.add(0x3a2426, shapes.cone(1.8, 3, 4), { x: s * half, y: top + 1.5, ry: Math.PI / 4 });
    model.add(BONE, shapes.cone(0.5, 3.4, 5), { x: s * (half + 1.3), y: top - 0.5, rz: -s * 1.1 });
    model.add(LAVA, shapes.box(0.3, top * 0.7, 0.2), { x: s * half, y: top * 0.45, z: 1.32 }, { glow: true });
  }
  // Elos alternando de orientação ao longo de uma catenária.
  const links = 34, sag = 4.5 + random() * 2;
  for (let i = 0; i <= links; i++) {
    const u = i / links, x = -half + u * half * 2, y = top - 1 - sag * 4 * u * (1 - u);
    model.add(0x4a4446, shapes.torus(0.55, 0.16, 4, 8), { x, y, ry: i % 2 ? Math.PI / 2 : 0, rz: Math.PI / 2 });
  }
  const cageY = top - 1 - sag - 3.2;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; model.add(0x3a3436, shapes.box(0.1, 2.6, 0.1), { x: Math.cos(a), y: cageY, z: Math.sin(a) }); }
  model.add(0x3a3436, shapes.cone(1.1, 0.7, 8), { y: cageY + 1.6 });
  model.add(0x3a3436, shapes.cyl(1.05, 1.05, 0.2, 8), { y: cageY - 1.3 });
  model.add(BONE, shapes.ball(0.35, 0), { y: cageY + 0.4 });
  model.add(0x5a5456, shapes.box(0.08, 1.2, 0.08), { y: cageY + 2.4 });
  return model.group();
}

// Demônio colossal sentado, de chifres e olhos acesos, mãos nos joelhos.
function buildDemon() {
  const model = createModel(), skin = 0x2a0e0e, dark = 0x180808;
  model.add(dark, shapes.box(70, 14, 50), { y: 7 });                                 // trono de pedra
  model.add(dark, shapes.box(70, 80, 12), { y: 40, z: -22 });
  for (const s of [-1, 1]) model.add(BONE_DARK, shapes.cone(6, 30, 5), { x: s * 30, y: 92, z: -22 });
  model.add(skin, shapes.box(34, 38, 22), { y: 36, z: -6, rx: -0.08 });               // tronco
  model.add(skin, shapes.box(22, 12, 18), { y: 58, z: -4 });                          // peito
  model.add(skin, shapes.box(15, 16, 15), { y: 70, z: 0 });                           // cabeça
  model.add(dark, shapes.box(15.5, 4, 6), { y: 64, z: 6 });                           // queixo
  for (const s of [-1, 1]) {
    model.add(skin, shapes.box(12, 10, 30), { x: s * 11, y: 18, z: 12 });            // coxas
    model.add(skin, shapes.box(10, 20, 10), { x: s * 11, y: 10, z: 26 });            // canelas
    model.add(skin, beam([s * 20, 54, -4], [s * 22, 30, 14], 8));                    // braços até os joelhos
    model.add(skin, shapes.box(10, 5, 10), { x: s * 16, y: 24, z: 22 });             // mãos
    model.add(BONE, shapes.cone(3, 26, 6), { x: s * 12, y: 84, z: -1, rz: -s * 0.9 });   // chifres
    model.add(BONE, shapes.cone(1.6, 12, 5), { x: s * 22, y: 95, z: -1, rz: -s * 0.2 });
    model.add(LAVA, shapes.box(3.4, 1.6, 1), { x: s * 3.6, y: 72, z: 7.6 }, { glow: true });   // olhos
    model.add(BONE, shapes.cone(0.9, 3, 4), { x: s * 3, y: 63.5, z: 7.4, rx: Math.PI });       // presas
  }
  model.add(LAVA, shapes.box(1.2, 24, 0.6), { y: 40, z: 5.2 }, { glow: true });       // racha de fogo no peito
  return model.group({ fog: false });
}

// Mão gigante saindo do abismo ao lado do vão do salto, dedos curvados sobre a pista (alta: não encosta em ninguém).
function addAbyssHand(ctx) {
  const jump = ctx.layout.epics.find(section => section.type === 'jump');
  if (!jump) return;
  const [from, to] = jump.gaps[0], t = trackAt((from + to) / 2), lip = trackAt(from - 1), side = ctx.random() < 0.5 ? -1 : 1;
  const model = createModel(), skin = 0x3a1010, base = jump.water - lip.y;
  model.add(skin, shapes.box(8, -base + 10, 7), { y: (base + 10) / 2 });              // antebraço desde o fundo
  model.add(skin, shapes.box(11, 9, 6), { y: 14 });                                    // palma
  for (let f = 0; f < 4; f++) {
    const z = -3.6 + f * 2.4;
    model.add(skin, beam([-side * 3, 18, z], [-side * 6, 26, z], 2));
    model.add(skin, beam([-side * 6, 26, z], [-side * 11, 28, z], 1.8));
    model.add(BONE, shapes.cone(0.8, 2, 4), { x: -side * 12.4, y: 27.6, z, rz: side * 1.8 });
  }
  model.add(skin, beam([side * 4, 12, 0], [side * 7, 20, 2], 2.2));                    // polegar
  model.add(LAVA, shapes.box(0.5, 20, 0.5), { x: side * 4, y: 2, z: 3.6 }, { glow: true });
  const hand = model.group();
  hand.position.set(t.x - t.tz * side * 22, lip.y, t.z + t.tx * side * 22);
  hand.rotation.y = Math.atan2(-t.tx, -t.tz);
  ctx.group.add(hand);
}

// Põe o demônio no espaço livre mais perto do meio do traçado.
function addDemon(ctx) {
  const { bounds } = ctx, cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  for (let r = 0; r < 400; r += 20) {
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!ctx.spotIsClear(x, z, 70)) continue;
      const demon = buildDemon();
      demon.position.set(x, ctx.heightAt(x, z) - 2, z);
      demon.rotation.y = Math.atan2(cx - x, cz - z) + Math.PI * 0.15;
      demon.scale.setScalar(0.9);
      ctx.group.add(demon);
      return;
    }
  }
}

// Portão do inferno na largada: pilares chifrudos de basalto, verga com espinhos e runas acesas.
function hellGate(g, { postX, span }) {
  const model = createModel();
  for (const s of [-1, 1]) {
    model.add(BASALT, shapes.box(2.2, 11, 2.2), { x: s * postX, y: 5.5 });
    model.add(0x3a2426, shapes.box(3, 1, 3), { x: s * postX, y: 0.5 });
    model.add(BONE, shapes.ball(0.9, 1), { x: s * postX, y: 12 });
    model.add(BONE, shapes.cone(0.5, 3.6, 5), { x: s * (postX + 1.2), y: 13.4, rz: -s * 0.7 });
    for (let y = 2; y < 10; y += 2.4) model.add(LAVA, shapes.box(0.5, 0.9, 0.1), { x: s * postX, y, z: 1.12 }, { glow: true });
  }
  model.add(0x2a1a1c, shapes.box(span + 3, 1.8, 1.6), { y: 10.4 });
  model.add(BLOOD, shapes.box(span, 0.5, 1.7), { y: 9.7 });
  for (let x = -span / 2; x <= span / 2; x += 1.4) model.add(BONE, shapes.cone(0.3, 1.6, 4), { x, y: 12, ry: Math.PI / 4 });
  for (let x = -span / 2 + 1; x < span / 2; x += 2.2) model.add(LAVA, shapes.box(0.8, 0.8, 0.1), { x, y: 10.5, z: 0.82, rz: Math.PI / 4 }, { glow: true });
  model.add(BONE, shapes.ball(1.4, 1), { y: 12.6, z: 0.4 });
  for (const s of [-1, 1]) model.add(LAVA, shapes.box(0.4, 0.3, 0.1), { x: s * 0.5, y: 12.8, z: 1.75 }, { glow: true });
  g.add(model.group());
}

export const INFERNO = {
  id: 'inferno', name: 'INFERNO', music: 'fireFactory',
  challenge: ['BEIRA DO ABISMO SEM MURETA: SEGURE A TRAJETORIA', 'CURVAS LONGAS EM VOLTA DOS POCOS: SEGURE O DRIFT E ENCHA O NITRO'],
  sky: 0x220606, fog: [12, 190], cabinTint: 0xff9a80,
  // Poucas curvas fechadas e longas voltas largas (drift sustentado), sobe e desce entre agulhas de basalto.
  shape: { wiggle: 0.17, targetLength: 2400, relief: 18, hillScale: 200, sharpCurves: 2, harmonics: [[2, 0.85], [3, 0.35]], stretch: [1.1, 0.95] },
  surface: { grip: 0.97, side: 0.98, offroad: 2.4 },   // fora da pista é lava grossa: segura o carro
  layout: {
    twist: true,                                     // a garganta da besta
    jump: { fallLabel: 'CAIU NO ABISMO', below: 14 },
    ledges: { count: 2, length: [140, 200], depth: 48, fallLabel: 'CAIU NO ABISMO' },
    hazards: [{ kind: 'boneColumn', count: 2 }, { kind: 'cageDrop', count: 2 }, { kind: 'emberStakes', count: 1 }],
    tunnels: { count: 1, length: [80, 120] },        // galeria de ossos
  },
  // Mar de lava: placas de crosta preta boiando sobre o magma, com costuras amarelas onde a crosta racha.
  // A textura corre devagar (`flow`) e a lava pulsa (`pulse`): o chão inteiro parece vivo.
  ground: {
    base: [222, 74, 14], variation: 16, tile: 26, flow: [0.0016, 0.001], pulse: 0.16,
    paint(ctx) {
      // Placa de crosta: polígono torto, desenhado também do outro lado da borda para a textura emendar.
      const raft = (x, y, r, color) => {
        const points = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, d = r * (0.65 + Math.random() * 0.45); return [Math.cos(a) * d, Math.sin(a) * d * 0.8]; });
        ctx.fillStyle = color;
        for (const ox of [-64, 0, 64]) for (const oy of [-64, 0, 64]) { ctx.beginPath(); points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + ox + px, y + oy + py)); ctx.fill(); }
      };
      ctx.fillStyle = '#b8300a'; for (let i = 0; i < 18; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 6 + Math.random() * 10, 1);   // correntes mais frias
      ctx.fillStyle = '#ffb030'; for (let i = 0; i < 14; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 1);   // veios quentes
      for (let i = 0; i < 4; i++) {
        const x = Math.random() * 64, y = Math.random() * 64, r = 6 + Math.random() * 6;
        raft(x, y, r + 1.5, '#ffd060');                      // borda acesa
        raft(x, y, r, i % 2 ? '#2a0c08' : '#341208');
        raft(x + 1, y - 1, r * 0.5, '#1a0604');
      }
      ctx.fillStyle = '#fff0a0'; for (let i = 0; i < 10; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);   // bolhas estourando
    },
  },
  // Pista de basalto queimado: placas irregulares separadas por fendas de lava acesa, cinza e lascas de osso.
  // Nada de faixa pintada nem de asfalto.
  road: {
    base: [46, 30, 30], variation: 7, edge: null, center: null,
    paint(ctx) {
      const seeds = Array.from({ length: 14 }, () => [Math.random() * 64, Math.random() * 64, 0.75 + Math.random() * 0.4]);
      const image = ctx.getImageData(0, 0, 64, 64), px = image.data;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        let a = 1e9, b = 1e9, shade = 1;
        for (const [sx, sy, tone] of seeds) {
          const dx = Math.min(Math.abs(x - sx), 64 - Math.abs(x - sx)), dy = Math.min(Math.abs(y - sy), 64 - Math.abs(y - sy)), d = Math.hypot(dx, dy);
          if (d < a) { b = a; a = d; shade = tone; } else if (d < b) b = d;
        }
        const i = (y * 64 + x) * 4, seam = b - a;
        if (seam < 0.55) { px[i] = 255; px[i + 1] = 96 + Math.random() * 60; px[i + 2] = 16; }          // fenda de lava
        else if (seam < 1.3) { px[i] = 150; px[i + 1] = 30; px[i + 2] = 12; }                           // borda em brasa
        else { px[i] *= shade; px[i + 1] *= shade; px[i + 2] *= shade; }                                // placa
      }
      ctx.putImageData(image, 0, 0);
      ctx.fillStyle = 'rgba(14,6,6,.45)'; ctx.fillRect(13, 0, 5, 64); ctx.fillRect(46, 0, 5, 64);     // marcas de pneu queimado
      ctx.fillStyle = 'rgba(120,104,100,.55)'; for (let i = 0; i < 22; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1);   // cinza
      ctx.fillStyle = 'rgba(232,220,192,.7)'; for (let i = 0; i < 6; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);   // lascas de osso
    },
  },
  // Beira da pista derretendo: crosta preta que vai virando lava.
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#ff6a14'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#ffc040'; for (let i = 0; i < 6; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 2 + Math.random() * 3, 1);
      ctx.fillStyle = '#2a0c08'; for (let i = 0; i < 9; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 2 + Math.random() * 4, 2 + Math.random() * 2);
      ctx.fillStyle = '#1a0604'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 2, 2);
    },
  },
  gantry: hellGate,
  tunnel: { wall: '#3a1214', speckle: ['#4a1a1a', '#1a0606', '#e8dcc0'], rib: 0xe8dcc0, portal: 0x1e1214, lines: [{ angle: Math.PI / 2, width: 0.03, color: 0xff4a10 }] },
  // Sem muro: dos dois lados da pista é lava aberta (o limite de colisão continua no mesmo lugar).
  wall: null,
  epic: {
    // Rampa de basalto com rejunte de lava.
    ramp: { stone: [0x2a1416, 0x3a1a1c, 0x4a2022, 0x1a0a0c], mortar: 0xd83a10, moss: [0xff7a20, 0xc02a10, 0xe8dcc0] },
    abyss: 0xff3a08, glow: true, edge: '#ff7a20',
    // Garganta da besta: carne vermelha, costelas de osso e presas na entrada.
    tube: { wall: '#5a1010', speckle: ['#7a1a1a', '#3a0808', '#8a2a2a'], rib: 0xe8dcc0, portal: 0x3a0808, lines: [{ angle: Math.PI / 2, width: 0.05, color: 0xff4a20 }], teeth: 0xf0e8d0 },
  },
  // Brasas subindo do chão.
  weather: { count: 300, size: 2, fall: -1.6, sway: 1.2, swaySpeed: 1.8, colors: [0xff7a20, 0xffb040, 0xff3a10] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#050101'], [0.4, '#2a0404'], [0.75, '#7a1008'], [0.92, '#d8400c'], [1, '#220606']]);
    // Nuvens de fumaça carregadas, iluminadas de baixo.
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w, y = h * (0.05 + Math.random() * 0.3), width = 40 + Math.random() * 100;
      ctx.fillStyle = `rgba(${40 + Math.random() * 40 | 0},6,6,.5)`; ctx.fillRect(x, y, width, 3 + Math.random() * 4);
      ctx.fillStyle = 'rgba(255,90,20,.25)'; ctx.fillRect(x + 6, y + 4, width * 0.7, 1);
    }
    // Agulhas e torres de catedral no horizonte.
    ctx.fillStyle = '#120404';
    for (let x = 0; x < w;) {
      const width = 4 + Math.random() * 10, height = 14 + Math.random() * 50;
      ctx.beginPath(); ctx.moveTo(x, h / 2 + 2); ctx.lineTo(x + width / 2, h / 2 - height); ctx.lineTo(x + width, h / 2 + 2); ctx.fill();
      x += width + Math.random() * 30;
    }
    paintSilhouette(ctx, w, h, '#0a0202', 22, 8, 2);
    ctx.fillStyle = 'rgba(255,70,10,.9)';             // lava escorrendo pelos morros
    for (let i = 0; i < 40; i++) { const x = Math.random() * w; ctx.fillRect(x, h / 2 - Math.random() * 6, 1, 4 + Math.random() * 6); }
  },

  addProps(ctx) {
    scatter(ctx, { count: 150, clearance: 18, sizeOf: random => [0.6 + random() * 0.9, 0.6 + random() * 1.6, 0.6 + random() * 0.9], parts: spireParts() });
    scatter(ctx, { count: 30, clearance: 20, sizeOf: random => 0.7 + random() * 0.8, parts: lavaPoolParts() });
    nearRoad(ctx, { count: 60, from: EDGE + 2, to: EDGE + 12, sizeOf: random => 0.8 + random() * 0.5, parts: boneColumnParts() });
    nearRoad(ctx, { count: 22, from: EDGE + 3, to: EDGE + 12, parts: gibbetParts() });
    alongRoad(ctx, { every: 44, offset: EDGE + 2, facesRoad: true, parts: gargoyleParts() });
    alongRoad(ctx, { every: 22, offset: EDGE + 1.2, where: d => Math.floor(d / 22) % 2 === 0, parts: brazierParts() });
    // Ossos e caveiras soltos no chão.
    const skull = new THREE.IcosahedronGeometry(0.5, 0);
    skull.translate(0, 0.4, 0);
    nearRoad(ctx, { count: 160, from: EDGE + 1, to: EDGE + 14, sizeOf: random => 0.6 + random() * 0.8, parts: [{ geometry: skull, material: solid(0xffffff), colorOf: pickFrom([BONE, BONE_DARK, 0xd8ccb0]) }] });
    acrossRoad(ctx, { every: 120, build: chainArch });
    addAbyssHand(ctx);
    addDemon(ctx);
  },
};
