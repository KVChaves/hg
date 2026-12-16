import * as THREE from 'three';
import { paintGradient } from '../atmosphere.js';
import { alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { grassTuft } from './plants.js';
import { createModel, shapes } from '../meshKit.js';
import { dDayGate } from './finishGates.js';
import { addSea, floatOnSea } from './sea.js';
import { artillerySmoke, barbedWire, barrageBalloon, landingCraft, sandbagNest, tankModel, warship } from './warProps.js';

// Praia do Dia D, Segunda Guerra: o mapa de MÉDIA distância. A cortina de fumaça do desembarque cobre quase a volta toda e
// só deixa enxergar até uns 80 m: longe demais para a escopeta, perto demais para a luneta. A areia é larga e sem muro, então
// armadilha pega pouco. As respostas são o trecho sem fumaça (longa) e uma cortina mais fechada (curta).
const SHOULDER = 6, SIDE = EDGE + SHOULDER;

export const D_DAY = {
  id: 'dDay', name: 'PRAIA DO DIA D', music: 'piratePort',
  challenge: ['FUMACA DO DESEMBARQUE: BRIGA DE MEDIA DISTANCIA', 'CIRCULO VERMELHO NO CHAO: ARTILHARIA. SAIA DALI!'],
  sky: 0xa8b0b4, fog: [40, 230], cabinTint: 0xdce4e8,
  shape: { wiggle: 0.24, targetLength: 2350, relief: 6, hillScale: 180, coast: { from: 20, to: 62, depth: 7, facing: true }, shoulder: SHOULDER, sharpCurves: 2, harmonics: [[2, 0.8], [3, 0.5], [4, 0.2]], stretch: [1.25, 0.8] },
  surface: { grip: 0.96, side: 0.9, drag: 0.03, offroad: 1.7 },
  lightning: { shell: true, interval: [6, 10], warning: 1.5, radius: 3.8, damage: 0.14 },
  layout: {
    jump: { fallLabel: 'CAIU NO MAR' },
    storm: [
      { length: 170, label: 'FUMACA', fog: [4, 46], color: 0x8c9294, wind: 6 },   // cortina fechada: o trecho da escopeta
      { mist: true, length: 1750, label: 'FUMACA', fog: [18, 88], color: 0xa0a6a8, wind: 6 },
    ],
    hazards: [{ kind: 'hedgehogPatch', count: 3 }, { kind: 'mineField', count: 1 }, { kind: 'tankCrossing', count: 1 }, { kind: 'tankWreck', count: 1 }],
    bumps: { height: 0.6, length: 80 },
    tunnels: { count: 0 },
  },
  ground: {
    base: [196, 180, 144], variation: 12,
    paint(ctx) {
      ctx.fillStyle = 'rgba(150,132,98,.5)'; for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 4 + Math.random() * 9, 1);
      ctx.fillStyle = 'rgba(96,88,72,.55)'; for (let i = 0; i < 14; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1);
    },
  },
  // Areia molhada batida pelos blindados, com tela de aço no meio.
  road: {
    base: [156, 140, 108], variation: 9, edge: null, center: null,
    paint(ctx) {
      for (const x of [10, 46]) for (let y = 0; y < 64; y += 4) { ctx.fillStyle = 'rgba(92,80,56,.55)'; ctx.fillRect(x, y, 8, 2); }
      ctx.fillStyle = 'rgba(120,122,118,.55)'; for (let y = 0; y < 64; y += 8) { ctx.fillRect(24, y, 16, 1); for (let x = 25 + (y / 8 % 2) * 2; x < 40; x += 4) ctx.fillRect(x, y + 3, 2, 2); }
      ctx.fillStyle = 'rgba(128,148,152,.45)'; for (let i = 0; i < 5; i++) ctx.fillRect(Math.random() * 56, Math.random() * 60, 6, 2);   // poças
    },
  },
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#8c7c5c'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#a4946e'; for (let i = 0; i < 12; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 3, 1);
      ctx.fillStyle = '#4e5a40'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 3, 1);
    },
  },
  gantry: dDayGate,
  tunnel: { arch: 'rock', rib: 0x8a7a5c, leaves: 0x6a7a48 },
  wall: null,
  epic: { ramp: { stone: [0x7c7c78, 0x8a8a84, 0x6e6e6a, 0x94948c], mortar: 0x4a4a46, moss: [0xa89a74, 0x6a6a52] }, abyss: 0x4a6a74, glow: false, edge: '#e8e0c4', tube: { wall: '#7a7a74', speckle: ['#5a5a54'], rib: 0x4a4a46, portal: 0x6a6a64, lines: [] } },
  weather: { count: 240, size: 2, fall: 0.7, sway: 5, swaySpeed: 1.1, colors: [0x6a6a68, 0xd8dcdc, 0x9aa4a8] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#6c7a88'], [0.5, '#8e989e'], [0.85, '#c0c0b4'], [1, '#a8b0b4']]);
    for (let i = 0; i < 34; i++) { ctx.fillStyle = i % 2 ? 'rgba(90,98,106,.35)' : 'rgba(200,204,204,.25)'; ctx.beginPath(); ctx.ellipse(Math.random() * w, 10 + Math.random() * h * 0.3, 26 + Math.random() * 44, 4 + Math.random() * 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#4e6470'; ctx.fillRect(0, h / 2 - 4, w, 6);   // linha do mar
    for (let n = 0; n < 14; n++) {                     // a frota no horizonte
      const x = n * w / 14 + Math.random() * 20;
      ctx.fillStyle = '#4a545c'; ctx.fillRect(x, h / 2 - 7, 22, 4); ctx.fillRect(x + 7, h / 2 - 11, 8, 4); ctx.fillRect(x + 10, h / 2 - 16, 1, 5);
    }
    for (let n = 0; n < 12; n++) { const x = Math.random() * w, y = h * 0.2 + Math.random() * h * 0.14; ctx.fillStyle = '#747c84'; ctx.fillRect(x, y, 9, 4); ctx.fillRect(x - 2, y - 1, 2, 6); ctx.fillRect(x + 4, y + 4, 1, 8); }
    for (let n = 0; n < 5; n++) { const x = Math.random() * w; for (let k = 0; k < 22; k++) { ctx.fillStyle = `rgba(48,48,50,${0.35 * (1 - k / 24)})`; ctx.fillRect(x + k * 1.8, h / 2 - k * 3, 5 + k * 0.7, 4); } }
  },

  addProps(ctx) {
    const seaLevel = addSea(ctx, { base: '#4a6a78', wave: '#6a8a94', foam: '#d8e4e4' });
    floatOnSea(ctx, { count: 7, seaLevel, clearance: 70, reach: 160, parts: warship().parts() });
    floatOnSea(ctx, { count: 26, seaLevel, clearance: 48, reach: 60, parts: landingCraft().parts() });

    // A frota perto da praia, ouriços e estacas cobrindo a areia.
    const hedgehog = createModel();
    for (const [ry, rz] of [[0, 0.75], [2.1, 0.75], [4.2, 0.75]]) hedgehog.add(ry > 3 ? 0x6a4a3a : 0x4e4640, shapes.box(0.28, 3.2, 0.28), { y: 1.1, ry, rz });
    nearRoad(ctx, { count: 190, from: SIDE + 1, to: SIDE + 30, parts: hedgehog.parts() });
    const stake = createModel();
    stake.add(0x5a4a38, shapes.cyl(0.16, 0.2, 4.6, 5), { y: 1.9, rz: 0.5 });
    stake.add(0x3a3a34, shapes.cyl(0.4, 0.4, 0.25, 8), { x: -1.1, y: 3.9, rz: 0.5 });
    scatter(ctx, { count: 120, clearance: SIDE + 2, parts: stake.parts() });
    nearRoad(ctx, { count: 70, from: SIDE + 1, to: SIDE + 16, parts: barbedWire().parts() });

    // Casamatas de concreto: telhado grosso, fenda acesa e cano para fora.
    const bunker = createModel();
    bunker.add(0x8a8a82, shapes.box(13, 4.4, 9), { y: 2 });
    bunker.add(0x76766e, shapes.box(15, 1.3, 11), { y: 4.8 });
    bunker.add(0x1a1a1a, shapes.box(8, 1, 0.3), { y: 3, z: 4.5 });
    bunker.add(0xff9a40, shapes.box(2, 0.4, 0.36), { x: -1.5, y: 3, z: 4.5 }, { glow: true });
    bunker.add(0x2e3030, shapes.cyl(0.2, 0.28, 4.6, 6), { x: 1.5, y: 3, z: 6.4, rx: Math.PI / 2 });
    for (const x of [-6, 6]) bunker.add(0xb8a880, shapes.ball(3, 1), { x, y: 0.4, z: 3, sy: 0.6 });
    scatter(ctx, { count: 26, clearance: 32, parts: bunker.parts() });

    scatter(ctx, { count: 22, clearance: 26, parts: landingCraft().parts() });
    scatter(ctx, { count: 18, clearance: 26, parts: tankModel({ color: 0x5a6240, dark: 0x3a402a }).parts() });
    scatter(ctx, { count: 14, clearance: 26, parts: tankModel({ color: 0x463e34, dark: 0x2a2620, broken: true }).parts() });
    nearRoad(ctx, { count: 24, from: SIDE + 3, to: SIDE + 18, parts: sandbagNest(0xa89870).parts() });
    scatter(ctx, { count: 16, clearance: 44, parts: barrageBalloon().parts() });
    scatter(ctx, { count: 16, clearance: 46, sizeOf: random => 0.8 + random() * 0.7, parts: artillerySmoke().parts() });

    const grass = grassTuft({ colors: [0x7a8450, 0x8e9462, 0x667044, 0xa89c6c] });
    alongRoad(ctx, { every: 4, offset: SIDE, sizeOf: random => 0.7 + random() * 0.5, parts: grass });
    nearRoad(ctx, { count: 420, from: SIDE, to: SIDE + 18, sizeOf: random => 0.6 + random() * 0.7, parts: grass });
    const dune = new THREE.IcosahedronGeometry(4, 1);
    dune.scale(2.2, 0.5, 1.5);
    scatter(ctx, { count: 120, clearance: SIDE + 4, sizeOf: random => [1 + random(), 0.7 + random() * 0.9, 1 + random()], parts: [{ geometry: dune, material: solid(0xffffff), colorOf: pickFrom([0xc4b48c, 0xb8a67c, 0xd0c298]) }] });
    // Crateras: anel de areia revirada com água no fundo.
    const crater = createModel();
    crater.add(0x8a7a58, shapes.torus(2.6, 0.7, 5, 12), { y: 0.1, rx: Math.PI / 2 });
    crater.add(0x5a6a6c, shapes.cyl(2.2, 2.2, 0.2, 12), { y: 0.06 });
    scatter(ctx, { count: 70, clearance: SIDE + 3, sizeOf: random => 0.6 + random() * 0.9, parts: crater.parts() });
  },
};
