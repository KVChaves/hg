import * as THREE from 'three';
import { paintTreeLine } from './horizon.js';
import { addFlora } from './flora.js';
import { paintGradient, paintSilhouette, paintStars } from '../atmosphere.js';
import { useImage } from '../textures.js';
import { alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { barGeometry as bar, coneGeometry as cone, shadedPart } from './plants.js';

// Vila abandonada numa noite roxa de lua cheia: ruas de pedra entre cemitérios, casas tortas de janela acesa e
// abóboras com cara. Corre-se de farol aceso. O desafio é a vista curta: uma cripta no breu, um trecho de névoa
// verde e assombrações que atravessam a rua.
const LAMP = 0xffa030, WITCH = 0x70f090;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Árvore seca: tronco torto e galhos em garra, sem folha nenhuma.
function deadTree(height, lean) {
  const pieces = [cone([0, -0.3, 0], 1.1, 1.6, 6), bar([0, 0, 0], [lean, height * 0.55, 0.2], 0.6, 0.4, 6), bar([lean, height * 0.55, 0.2], [lean * 0.2, height, -0.2], 0.4, 0.1, 5)];
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.15 + Math.random() * 0.5, from = height * (0.4 + i * 0.08), reach = 1.8 + Math.random() * 1.6;
    const elbow = [lean * 0.7 + Math.cos(angle) * reach, from + 0.8, Math.sin(angle) * reach];
    pieces.push(bar([lean * 0.7, from, 0], elbow, 0.2, 0.12, 4), bar(elbow, [elbow[0] + Math.cos(angle + 0.6) * 1.2, elbow[1] + 1.8, elbow[2] + Math.sin(angle + 0.6) * 1.2], 0.12, 0.03, 4));
  }
  return [shadedPart(pieces.map(geometry => ({ geometry, color: 0x4a3c54 })))];
}

// Casa torta de dois andares, com telhado pontudo e janelas acesas nas quatro faces.
function crookedHouse(wall, roof) {
  const windows = [];
  for (const [x, y] of [[-1.6, 2.4], [1.6, 2.4], [0.4, 6]]) for (const z of [-1, 1]) windows.push({ geometry: box(0.9, 1.2, 0.12, x, y, z * (y > 4 ? 3.32 : 3.02)), color: 0xffffff });
  for (const x of [-1, 1]) windows.push({ geometry: box(0.12, 1.2, 0.9, x * 3.62 + 0.3, 6, 0), color: 0xffffff });
  const glow = shadedPart(windows);                  // só pela geometria junta: a cor é chapada e acesa
  return [
    shadedPart([
      { geometry: box(6.4, 4.8, 6, 0, 2, 0), color: wall }, { geometry: box(7.2, 3.6, 6.6, 0.3, 6, 0), color: wall },
      { geometry: new THREE.ConeGeometry(6, 6, 4).rotateY(Math.PI / 4).translate(0.5, 10.6, 0), color: roof },
      { geometry: box(0.9, 3.4, 0.9, 2.4, 10.4, 1), color: 0x4a4450 }, { geometry: box(1.3, 2.4, 0.2, 0, 1.2, 3.02), color: 0x2a1a1e },
    ]),
    { geometry: glow.geometry, material: solid(0xffb840, { fog: false }) },
  ];
}

export const HAUNTED_VILLAGE = {
  id: 'hauntedVillage', name: 'VILA ASSOMBRADA', music: 'forestField',
  challenge: ['A CRIPTA FICA NO BREU: SIGA AS BORDAS VERDES', 'FANTASMAS E ABOBORAS ATRAVESSAM A RUA'],   // aparece no pop-up de antes da largada
  sky: 0x32224a, fog: [14, 170], cabinTint: 0xb0a0d0,
  night: true,                                       // faróis acesos a corrida toda (main.js)
  shape: { wiggle: 0.22, targetLength: 2200, relief: 10, hillScale: 170, sharpCurves: 2, harmonics: [[2, 0.5], [3, 0.6], [5, 0.25]] },
  surface: { grip: 0.98, side: 0.95, offroad: 1.5 },
  layout: {
    jump: { fallLabel: 'CAIU NO POCO DAS ALMAS' },
    hazards: [{ kind: 'deadTreeFall', count: 1 }, { kind: 'ghostCrossing', count: 2 }, { kind: 'pumpkinRoll', count: 1 }, { kind: 'graveyardPatch', count: 2 }],
    dark: {
      length: [180, 240], fog: [0, 12], glowEdges: [WITCH, WITCH],
      style: { wall: '#2c2834', speckle: ['#3c3646', '#1c1a24', '#484254'], rib: 0x1e1a28, portal: 0x5a5468, lines: [], spikes: { color: 0x3a3446, count: 60 } },
    },
    storm: { length: 240, label: 'NEVOA', color: 0x4e7a5c, fog: [6, 62], wind: 6, grip: 0.9 },
    tunnels: { count: 1, length: [80, 120], open: true },   // alameda de vigas podres
  },
  ground: {
    base: [58, 50, 66], variation: 14, image: useImage('assets/tex/autumn-leaves.png'), shade: 0.42,
    paint(ctx) { for (const color of ['#4a5a44', '#6a4a3a', '#3a3246']) { ctx.fillStyle = color; for (let i = 0; i < 24; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); } },
  },
  road: {
    base: [92, 84, 104], variation: 10, edge: null, center: null,
    // Paralelepípedos desencontrados.
    paint(ctx) {
      for (let row = 0; row < 8; row++) for (let col = -1; col < 8; col++) {
        const x = col * 8 + (row % 2) * 4, tone = Math.random();
        ctx.fillStyle = tone < 0.3 ? 'rgba(130,120,146,.5)' : tone < 0.5 ? 'rgba(60,52,74,.4)' : 'rgba(0,0,0,0)';
        ctx.fillRect(x, row * 8, 8, 8);
        ctx.fillStyle = 'rgba(36,30,48,.75)'; ctx.fillRect(x, row * 8, 8, 1); ctx.fillRect(x, row * 8, 1, 8);
      }
    },
  },
  kerb: ['#8a8298', '#564e66'],
  gantry: cemeteryGate,
  tunnel: { arch: 'timber', rib: 0x3a2e3e, leaves: 0x4a3a56 },
  // Grade de cemitério: mureta de pedra e barras de ferro com ponta; entre as barras se vê o outro lado.
  wall: {
    height: 2.5, tile: 8,
    paint(ctx, w, h) {
      ctx.fillStyle = '#6a6278'; ctx.fillRect(0, h - 15, w, 15);
      ctx.fillStyle = '#4a4458'; for (let x = 0; x < w; x += 16) ctx.fillRect(x, h - 15, 1, 15);
      ctx.fillStyle = '#8a8298'; ctx.fillRect(0, h - 16, w, 2);
      ctx.fillStyle = '#181420';
      ctx.fillRect(0, 5, w, 1); ctx.fillRect(0, 12, w, 1);
      for (let x = 2; x < w; x += 8) { ctx.fillRect(x, 1, 2, h - 17); ctx.fillRect(x - 1, 2, 4, 1); }
    },
  },
  epic: { ramp: { stone: [0x4a4458, 0x5a5468, 0x3a3446, 0x6a6278], mortar: 0x1e1a28, moss: [0x4a6a4a, 0x5a8a5a, 0x3a5a44] }, abyss: 0x2a8a54, glow: true, edge: '#70f090', tube: { wall: '#3a3446', speckle: ['#4a4458'], rib: 0x1e1a28, portal: 0x5a5468, lines: [] } },
  // Fogos-fátuos subindo do chão.
  weather: { count: 110, size: 2, fall: -0.9, sway: 1.6, swaySpeed: 1.1, colors: [0x70f090, 0xb090f0, 0xffa030] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#0c0820'], [0.6, '#1c1040'], [0.84, '#42265e'], [0.95, '#6a3a7a'], [1, '#32224a']]);
    paintStars(ctx, w, h, '#d8ccf0', 120);
    const x = w * 0.3, y = h * 0.37;                  // lua cheia com crateras e halo
    ctx.fillStyle = 'rgba(250,230,170,.16)'; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6e6b0'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dcc48a'; for (const [dx, dy, r] of [[-3, -2, 2.2], [3, 2, 2.6], [-1, 6, 1.4], [4, -4, 1.4]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0c0820';                       // morcegos
    for (const [dx, dy] of [[-7, 3], [2, -5], [14, 6], [24, -2], [-22, -4]]) { ctx.fillRect(x + dx - 2, y + dy - 1, 2, 1); ctx.fillRect(x + dx - 1, y + dy, 3, 1); ctx.fillRect(x + dx + 1, y + dy - 1, 2, 1); }
    paintSilhouette(ctx, w, h, '#22163a', 11, 6, 3);
    paintTreeLine(ctx, w, h, { far: ['#32224a', 0.85], near: ['#140c24', 0.82] });
    ctx.fillStyle = '#180f2a';                       // castelo no morro
    const castle = w * 0.68, horizon = h / 2;
    for (const [dx, width, height] of [[-9, 4, 18], [-5, 10, 13], [5, 4, 22], [9, 3, 14]]) {
      ctx.fillRect(castle + dx, horizon - height, width, height);
      for (let i = 0; i < width; i++) ctx.fillRect(castle + dx + i / 2, horizon - height - i, width - i, 1);
    }
    ctx.fillStyle = '#ffb840'; for (const [dx, dy] of [[-8, 15], [-1, 10], [6, 19], [3, 10]]) ctx.fillRect(castle + dx, horizon - dy, 1, 2);
  },

  addProps(ctx) {
    const trees = [deadTree(9, 0.9), deadTree(11, -1.2), deadTree(7.5, 0.5)];
    trees.forEach(parts => scatter(ctx, { count: 130, clearance: EDGE + 8, sizeOf: random => 0.8 + random() * 0.7, parts }));
    trees.forEach(parts => nearRoad(ctx, { count: 40, from: EDGE + 5, to: EDGE + 22, sizeOf: random => 0.7 + random() * 0.5, parts }));

    for (const [wall, roof] of [[0x6a5a74, 0x3a2848], [0x5a6070, 0x48283a], [0x74604e, 0x2e2a44]]) nearRoad(ctx, { count: 22, from: EDGE + 12, to: EDGE + 34, sizeOf: random => 0.9 + random() * 0.4, parts: crookedHouse(wall, roof) });

    addFlora(ctx, { kind: 'autumn', count: 150, clearance: EDGE + 12, height: 8, tint: 0x9a7c9c });
    addFlora(ctx, { kind: 'autumn', count: 70, from: EDGE + 5, to: EDGE + 20, height: 6.5, tint: 0xa8889c });
    addFlora(ctx, { kind: 'grass', count: 260, from: EDGE - 1, to: EDGE + 10, height: 0.8, tint: 0x8878a8 });

    // Cemitérios: lápides arredondadas e cruzes.
    const stone = [0x8a849a, 0x767088, 0x9a94a6];
    const slab = [{ geometry: box(1.1, 1.5, 0.3, 0, 0.6, 0) }, { geometry: new THREE.CylinderGeometry(0.55, 0.55, 0.3, 10).rotateX(Math.PI / 2).translate(0, 1.35, 0) }];
    nearRoad(ctx, { count: 360, from: EDGE + 3, to: EDGE + 24, sizeOf: random => 0.7 + random() * 0.6, parts: [shadedPart(slab, stone)] });
    nearRoad(ctx, { count: 150, from: EDGE + 3, to: EDGE + 24, sizeOf: random => 0.7 + random() * 0.6, parts: [shadedPart([{ geometry: box(0.3, 2.4, 0.3, 0, 1, 0) }, { geometry: box(1.3, 0.3, 0.3, 0, 1.6, 0) }], stone)] });

    // Abóboras com a cara acesa.
    const pumpkin = new THREE.IcosahedronGeometry(0.9, 1).scale(1.15, 0.85, 1.15).translate(0, 0.7, 0);
    const face = shadedPart([box(0.3, 0.28, 0.1, -0.35, 0.95, 0.98), box(0.3, 0.28, 0.1, 0.35, 0.95, 0.98), box(0.9, 0.2, 0.1, 0, 0.5, 1)].map(geometry => ({ geometry })));
    nearRoad(ctx, { count: 170, from: EDGE + 3, to: EDGE + 14, sizeOf: random => 0.6 + random() * 1.1, parts: [shadedPart([{ geometry: pumpkin, color: 0xe8701c }, { geometry: bar([0, 1.3, 0], [0.15, 1.8, 0], 0.14, 0.08, 5), color: 0x4a6a2a }]), { geometry: face.geometry, material: solid(0xffe060, { fog: false }) }] });

    // Lampiões tortos marcando a rua: de longe, é por eles que se lê a próxima curva.
    const post = shadedPart([{ geometry: bar([0, -0.4, 0], [0, 5, 0], 0.14, 0.1, 5), color: 0x2a2434 }, { geometry: box(0.1, 0.1, 1.2, 0, 4.9, 0.5), color: 0x2a2434 }, { geometry: cone([0, 4.75, 1], 0.45, 0.4, 4), color: 0x2a2434 }]);
    alongRoad(ctx, { every: 34, offset: EDGE + 2.6, facesRoad: true, parts: [post, { geometry: box(0.5, 0.65, 0.5, 0, 4.4, 1), material: solid(LAMP, { fog: false }) }] });
  },
};

// Arco de chegada: portão de cemitério, com pilares de pedra, arco de ferro e uma abóbora em cada pilar.
function cemeteryGate(g, { postX, span }) {
  const add = (geometry, color, x, y, z = 0, extra = {}) => {
    const mesh = new THREE.Mesh(geometry, solid(color, extra));
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(1.7, 8, 1.7), 0x6a6278, s * postX, 4);
    add(new THREE.BoxGeometry(2.2, 0.5, 2.2), 0x8a8298, s * postX, 8.1);
    add(new THREE.IcosahedronGeometry(1, 1), 0xe8701c, s * postX, 9.1);
    for (const eye of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.28, 0.28, 0.1), 0xffe060, s * postX + eye, 9.3, 0.92, { fog: false });
    add(new THREE.BoxGeometry(0.8, 0.18, 0.1), 0xffe060, s * postX, 8.8, 0.95, { fog: false });
  }
  for (const y of [7.4, 9.2]) add(new THREE.BoxGeometry(span - 2, 0.25, 0.3), 0x181420, 0, y);
  for (let x = -span / 2 + 2; x < span / 2 - 1; x += 1) add(new THREE.BoxGeometry(0.16, 2.6, 0.16), 0x181420, x, 8.5);
  add(new THREE.BoxGeometry(7, 1.3, 0.4), 0x2a2036, 0, 8.3);
  add(new THREE.BoxGeometry(6.4, 0.2, 0.5), WITCH, 0, 8.3, 0, { fog: false });
}
