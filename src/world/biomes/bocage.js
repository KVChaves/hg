import * as THREE from 'three';
import { paintGradient, paintSilhouette } from '../atmosphere.js';
import { addFlora } from './flora.js';
import { paintTreeLine } from './horizon.js';
import { broadleafTree, bush } from './plants.js';
import { alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { createModel, shapes } from '../meshKit.js';
import { bocageGate } from './finishGates.js';
import { artillerySmoke, sandbagNest, tankModel } from './warProps.js';

// Bocage da Normandia, Segunda Guerra: o mapa de CURTA distância. Estrada de terra funda, estreita do começo ao fim,
// entre cercas vivas altas que seguram tiro e fecham as curvas: só se enxerga o rival de perto, e armadilha largada na
// saída da curva quase sempre pega. A neblina da manhã fecha a vista perto dos 70 m. A resposta de quem atira de longe são as poucas retas, a do salto e as dos campos.
const HEDGE_HALF = 6.5;                                // meia largura em que o centro do carro anda (a pista comum tem 12)

export const BOCAGE = {
  id: 'bocage', name: 'BOCAGE DA NORMANDIA', music: 'kingsRoad',
  challenge: ['ESTRADA ESTREITA E CURVAS CEGAS: BRIGA DE PERTO', 'CUIDADO NA SAIDA DAS CURVAS: LUGAR DE ARMADILHA'],
  sky: 0xb4bca8, fog: [12, 76], cabinTint: 0xe8ecd0,
  shape: {
    wiggle: 0.26, targetLength: 2150, relief: 10, hillScale: 170, sharpCurves: 4, harmonics: [[2, 0.5], [3, 0.5], [5, 0.3]],
    waves: { amplitude: 13, wavelength: 118, length: 1250, zone: 'lanes' },
  },
  surface: { grip: 0.97, side: 0.93, drag: 0.02, offroad: 1.4 },
  layout: {
    jump: { fallLabel: 'CAIU NO RIACHO' },
    hedgerow: HEDGE_HALF,
    hazards: [{ kind: 'animalCrossing', count: 2 }, { kind: 'hayRoll', count: 2 }, { kind: 'sandbagPatch', count: 2, tight: true }],
    tunnels: { count: 0 },
  },
  mud: true,
  ground: {
    base: [92, 124, 58], variation: 16,
    paint(ctx) {
      for (const color of ['#6a9040', '#4c7230', '#80a050']) { ctx.fillStyle = color; for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 2 + Math.random() * 2); }
      ctx.fillStyle = '#d83020'; for (let i = 0; i < 9; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);   // papoulas
    },
  },
  road: {
    base: [116, 92, 62], variation: 12, edge: null, center: null,
    paint(ctx) {
      ctx.fillStyle = 'rgba(62,46,28,.55)'; ctx.fillRect(20, 0, 6, 64); ctx.fillRect(38, 0, 6, 64);     // sulcos das rodas
      ctx.fillStyle = 'rgba(96,128,56,.8)'; for (let i = 0; i < 46; i++) ctx.fillRect(29 + Math.random() * 6, Math.random() * 64, 1, 2);   // mato no meio
      ctx.fillStyle = 'rgba(120,140,140,.5)'; for (let i = 0; i < 4; i++) ctx.fillRect(20 + (i % 2) * 18, Math.random() * 60, 5, 3);        // poças
      for (let i = 0; i < 22; i++) { ctx.fillStyle = ['#8a7050', '#5a4630', '#a08a68'][i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1); }
    },
  },
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#5a7a34'; ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#46662a', '#6e9040', '#6a5434'][i % 3]; ctx.fillRect(Math.random() * n, Math.random() * n, 1, 3); }
    },
  },
  gantry: bocageGate,
  tunnel: { arch: 'rock', rib: 0x5a4a30, leaves: 0x4a7a34 },
  // Cerca viva: barranco de terra com raízes embaixo e folhagem fechada em cima, de topo irregular.
  wall: {
    height: 4, tile: 10, signLift: 2.6,
    paint(ctx, w, h) {
      ctx.fillStyle = '#34541f'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) { ctx.fillStyle = ['#46702a', '#27421a', '#5c8836', '#3c6224'][i % 4]; ctx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 2 + (i % 2), 1 + (i % 3 === 0)); }
      ctx.fillStyle = '#e8e4d0'; for (let i = 0; i < 16; i++) ctx.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h * 0.6), 1, 1);   // flor de espinheiro
      for (let x = 0; x < w; x++) {
        const bank = 20 + Math.round(Math.sin(x * 0.11) * 1.5 + Math.random());
        ctx.fillStyle = x % 5 ? '#5a4428' : '#483620'; ctx.fillRect(x, bank, 1, h - bank);
        ctx.clearRect(x, 0, 1, Math.round(1 + Math.abs(Math.sin(x * 0.196) * 2 + Math.sin(x * 0.59))));
      }
      ctx.fillStyle = '#7a6444'; for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * w, 23 + Math.random() * 8, 3, 1);
    },
  },
  epic: { ramp: { stone: [0x8a8470, 0x9a9480, 0x7a7462, 0xa49e8a], mortar: 0x4a4638, moss: [0x5a7a3a, 0x486a2c] }, abyss: 0x4a6a62, glow: false, edge: '#e8dcb0', tube: { wall: '#7a766e', speckle: ['#5a5650'], rib: 0x4a4640, portal: 0x6a6660, lines: [] } },
  weather: { count: 180, size: 2, fall: 0.4, sway: 2.6, swaySpeed: 0.8, colors: [0xd8dcc8, 0xf0f0e0, 0x8a8478] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#7c8c98'], [0.5, '#a8b0a8'], [0.85, '#d8d4b8'], [1, '#b4bca8']]);
    for (let i = 0; i < 26; i++) { ctx.fillStyle = i % 2 ? 'rgba(116,124,130,.35)' : 'rgba(220,220,206,.3)'; ctx.beginPath(); ctx.ellipse(Math.random() * w, 16 + Math.random() * h * 0.28, 24 + Math.random() * 40, 4 + Math.random() * 6, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let n = 0; n < 16; n++) {                     // paraquedas descendo
      const x = Math.random() * w, y = h * 0.16 + Math.random() * h * 0.2;
      ctx.fillStyle = '#e8e4d0'; ctx.fillRect(x, y, 5, 2); ctx.fillRect(x + 1, y - 1, 3, 1); ctx.fillStyle = '#4a4a40'; ctx.fillRect(x + 2, y + 4, 1, 2);
    }
    paintSilhouette(ctx, w, h, '#8a9a86', 9, 14, 4);
    paintTreeLine(ctx, w, h, { far: ['#9aa898', 0.6], near: ['#6a8058', 0.3] });
  },

  addProps(ctx) {
    const greens = [0x3e6a28, 0x4c7c30, 0x345c22, 0x5a8a38];
    // Árvores plantadas no alto do barranco, debruçadas sobre a estrada.
    for (const height of [6, 7.5]) nearRoad(ctx, { count: 210, from: EDGE + 0.5, to: EDGE + 9, sizeOf: random => 0.8 + random() * 0.5, parts: broadleafTree({ height, crown: height * 0.46, colors: greens }) });
    nearRoad(ctx, { count: 260, from: EDGE, to: EDGE + 14, sizeOf: random => 0.8 + random() * 0.9, parts: bush({ radius: 1.6, colors: greens }) });
    addFlora(ctx, { kind: 'wheat', count: 260, clearance: 26, height: 1.6, stretch: 2.2 });
    scatter(ctx, { count: 150, clearance: 26, sizeOf: random => 0.7 + random() * 0.5, parts: broadleafTree({ height: 6, crown: 3, colors: greens }) });

    // Casas de pedra normandas: telhado de ardósia, chaminé, algumas sem metade do telhado.
    for (const ruined of [false, true]) {
      const house = createModel();
      house.add(0xb0a68c, shapes.box(9, 5, 6.4), { y: 2.5 });
      for (const s of ruined ? [-1] : [-1, 1]) house.add(0x4c525a, shapes.box(9.6, 0.4, 4.6), { y: 6.4, z: s * 1.75, rx: s * 0.72 });
      house.add(0x8a8068, shapes.box(1.1, 3, 1.1), { x: 3.4, y: 7.3 });
      for (const x of [-2.8, 0, 2.8]) house.add(x ? 0x3a4a5a : 0x5a3a20, shapes.box(1.2, x ? 1.3 : 2.3, 6.6), { x, y: x ? 2.8 : 1.15 });
      if (ruined) for (let i = 0; i < 6; i++) house.add(0x9a9078, shapes.rock(0.8), { x: -4 + i * 1.6, y: 0.4, z: 4.4 + (i % 2) });
      scatter(ctx, { count: 16, clearance: 24, parts: house.parts() });
    }
    const church = createModel();
    church.add(0xa89e86, shapes.box(14, 8, 8), { y: 4 });
    church.add(0x4c525a, shapes.cyl(0.2, 6.4, 5, 4), { y: 10.5, ry: Math.PI / 4, sx: 1.5 });
    church.add(0xb4aa92, shapes.box(5, 17, 5), { x: -8.5, y: 8.5 });
    church.add(0x4c525a, shapes.cone(4, 9, 4), { x: -8.5, y: 21.5, ry: Math.PI / 4 });
    church.add(0x2e343a, shapes.box(5.2, 2.4, 1.6), { x: -8.5, y: 14 });
    scatter(ctx, { count: 3, clearance: 40, parts: church.parts() });

    // Planadores caídos no campo, com as listras da invasão.
    const glider = createModel();
    glider.add(0x5a6640, shapes.box(11, 2.2, 2.2), { y: 1.4 });
    glider.add(0x5a6640, shapes.box(2.4, 0.25, 20), { x: 1, y: 2.7, rx: 0.1 });
    glider.add(0x5a6640, shapes.box(1.4, 2.6, 0.2), { x: -5, y: 3.2 });
    for (const z of [-5.5, 5.5]) for (let i = 0; i < 4; i++) glider.add(i % 2 ? 0x22221e : 0xece8da, shapes.box(2.45, 0.3, 0.6), { x: 1, y: 2.7 - z * 0.1, z: z + i * 0.6, rx: 0.1 });
    scatter(ctx, { count: 9, clearance: 28, parts: glider.parts() });

    scatter(ctx, { count: 14, clearance: 22, parts: tankModel({ color: 0x54603a, dark: 0x363e26 }).parts() });
    nearRoad(ctx, { count: 16, from: EDGE + 3, to: EDGE + 12, parts: sandbagNest(0x9a8660).parts() });
    scatter(ctx, { count: 9, clearance: 44, parts: artillerySmoke().parts() });
    const bale = shapes.cyl(1.2, 1.2, 1.9, 10).rotateX(Math.PI / 2).translate(0, 1.2, 0);
    scatter(ctx, { count: 70, clearance: 24, parts: [{ geometry: bale, material: solid(0xffffff), colorOf: pickFrom([0xd8b858, 0xc8a448]) }] });

    // Aspargos de Rommel: estacas fincadas contra planadores, por cima da cerca viva.
    const stake = new THREE.CylinderGeometry(0.14, 0.2, 7, 5).translate(0, 3.5, 0);
    alongRoad(ctx, { every: 48, offset: EDGE + 4, parts: [{ geometry: stake, material: solid(0x5a4830) }] });
  },
};
