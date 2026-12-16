import * as THREE from 'three';
import { paintGradient } from '../atmosphere.js';
import { pixelTexture } from '../textures.js';
import { track } from '../track.js';
import { acrossRoad, alongRoad, EDGE, nearRoad, pickFrom, scatter, solid } from './propKit.js';
import { createModel, shapes } from '../meshKit.js';
import { stalingradGate } from './finishGates.js';
import { addSplitWalls } from './splitWalls.js';
import { artillerySmoke, barbedWire, ruinedBuilding, sandbagNest, tankModel } from './warProps.js';

// Stalingrado, Segunda Guerra, inverno: o outro mapa de CURTA distância, de rua em vez de estrada de terra. As ruas fazem
// zigue-zague entre fachadas altas que seguram tiro, a nevasca fecha a vista em quase metade da volta e a fábrica é escura. Um quarteirão
// desabado divide a rua em duas: só um lado tem turbo, e é lá que a armadilha rende. A resposta de quem atira de longe são
// as avenidas retas fora da nevasca, até uns 75 m.
const STREET_HALF = 8;                                 // meia largura em que o centro do carro anda (a pista comum tem 12)
const BRICK = ['#7a4c3e', '#86584a', '#6c4236'], SNOW = 0xdfe8f0;

// Entulho de tijolo com neve por cima, para o quarteirão que divide a rua.
function rubbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4c3a36'; ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 70; i++) { ctx.fillStyle = [...BRICK, '#8c8680', '#5a5450'][i % 5]; ctx.fillRect(Math.random() * 30, Math.random() * 32, 2 + Math.random() * 3, 2); }
  for (let i = 0; i < 22; i++) { ctx.fillStyle = i % 3 ? '#dfe8f0' : '#b8c6d4'; ctx.fillRect(Math.random() * 28, Math.random() * 32, 3 + Math.random() * 3, 1); }
  const texture = pixelTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export const STALINGRAD = {
  id: 'stalingrad', name: 'STALINGRADO', music: 'inferno',
  challenge: ['RUAS ESTREITAS E NEVASCA: BRIGA DE PERTO', 'A RUA SE DIVIDE: UM DOS LADOS TEM TURBO'],
  sky: 0x98a4b0, fog: [14, 86], cabinTint: 0xd4e0ec,
  shape: {
    wiggle: 0.24, targetLength: 2200, relief: 7, hillScale: 200, sharpCurves: 3, harmonics: [[2, 0.6], [3, 0.5], [5, 0.2]],
    waves: { amplitude: 13, wavelength: 132, length: 900, zone: 'streets' },
  },
  surface: { grip: 0.95, side: 0.9, offroad: 1.5 },
  layout: {
    jump: { fallLabel: 'CAIU NO VOLGA' },
    hedgerow: STREET_HALF,
    split: { count: 1, length: 130, hole: 2, hedge: true, maxCurve: 1 / 60 },
    dark: { length: [130, 160], fog: [8, 44] },
    storm: { mist: true, length: 1000, label: 'NEVASCA', fog: [6, 46], color: 0xa8b4c0, wind: 22, grip: 0.95 },
    hazards: [{ kind: 'facadeFall', count: 2, tight: true }, { kind: 'burningWreck', count: 2, tight: true }, { kind: 'sandbagPatch', count: 1, tight: true }, { kind: 'slabFall', count: 1, tight: true }],
    tunnels: { count: 0 },
  },
  ground: {
    base: [196, 206, 216], variation: 10,
    paint(ctx) {
      ctx.fillStyle = 'rgba(120,130,142,.5)'; for (let i = 0; i < 22; i++) ctx.fillRect(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 6, 1);
      for (let i = 0; i < 16; i++) { ctx.fillStyle = ['#7a5a50', '#5c5854', '#8c8680'][i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); }
    },
  },
  // Paralelepípedo com neve pisada, trilho de bonde e cinza.
  road: {
    base: [104, 106, 112], variation: 8, edge: null, center: null,
    paint(ctx) {
      ctx.fillStyle = 'rgba(50,52,58,.45)'; for (let y = 0; y < 64; y += 4) { ctx.fillRect(0, y, 64, 1); for (let x = (y / 4 % 2) * 3; x < 64; x += 6) ctx.fillRect(x, y, 1, 4); }
      ctx.fillStyle = 'rgba(206,216,226,.6)'; for (let i = 0; i < 46; i++) ctx.fillRect((i % 3 === 0 ? 24 : i % 3 === 1 ? 0 : 52) + Math.random() * 12, Math.random() * 64, 3 + Math.random() * 6, 1);
      ctx.fillStyle = '#4a4440'; ctx.fillRect(26, 0, 1, 64); ctx.fillRect(37, 0, 1, 64); ctx.fillStyle = '#9aa0a8'; ctx.fillRect(27, 0, 1, 64); ctx.fillRect(38, 0, 1, 64);   // trilho de bonde
      for (let i = 0; i < 10; i++) { ctx.fillStyle = BRICK[i % 3]; ctx.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); }
    },
  },
  kerb: {
    paint(ctx, n) {
      ctx.fillStyle = '#7c8088'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#dfe8f0'; for (let i = 0; i < 14; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 4, 1);
      ctx.fillStyle = '#6c4236'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.random() * n, Math.random() * n, 2, 2);
    },
  },
  gantry: stalingradGate,
  // Galpão da fábrica de tratores: ferro e tijolo, com lâmpadas fracas.
  tunnel: { wall: '#4e4642', speckle: ['#6c4236', '#3a3634', '#5a524e'], rib: 0x3a3430, portal: 0x7a4c3e, lines: [{ angle: Math.PI * 0.2, width: 0.02, color: 0xff9a40 }, { angle: Math.PI * 0.8, width: 0.02, color: 0xff9a40 }] },
  // Fachadas térreas em ruínas: janelas e portas vazias, topo quebrado com neve, entulho no pé.
  wall: {
    height: 5.4, tile: 22, signLift: 3.6,
    paint(ctx, w, h) {
      const blocks = [[0, 34, 0], [34, 30, 1], [64, 38, 2], [102, 26, 0]];
      for (const [x, width, tone] of blocks) {
        ctx.fillStyle = tone === 1 ? '#8c857c' : BRICK[tone]; ctx.fillRect(x, 0, width, h);
        for (let i = 0; i < width * 3; i++) { ctx.fillStyle = tone === 1 ? ['#9c958a', '#78716a'][i % 2] : ['#94685a', '#5c3a30'][i % 2]; ctx.fillRect(x + Math.random() * width, Math.random() * h, 2, 1); }
        for (let k = x + 3; k < x + width - 6; k += 9) { ctx.fillStyle = '#16161a'; ctx.fillRect(k, 8, 5, 9); ctx.fillStyle = '#dfe8f0'; ctx.fillRect(k - 1, 17, 7, 1); ctx.fillStyle = 'rgba(16,14,14,.4)'; ctx.fillRect(k, 4, 5, 4); }
        ctx.fillStyle = '#3a3230'; ctx.fillRect(x, 0, 1, h);
        for (let k = x; k < x + width; k++) { const cut = Math.round(2 + Math.abs(Math.sin(k * 0.31) * 3 + Math.sin(k * 0.83) * 2)); ctx.fillStyle = '#dfe8f0'; ctx.fillRect(k, cut, 1, 1); ctx.clearRect(k, 0, 1, cut); }
      }
      for (let k = 0; k < w; k++) { const top = h - 6 + Math.round(Math.sin(k * 0.2) * 2); ctx.fillStyle = k % 4 ? '#c8d4e0' : '#8c8680'; ctx.fillRect(k, top, 1, h - top); }   // neve amontoada
    },
  },
  epic: { buoys: false, ramp: { stone: [0x7a7c82, 0x888a90, 0x6c6e74, 0x92949a], mortar: 0x46484e, moss: [0xdfe8f0, 0xb8c6d4] }, abyss: 0x8aa4b8, glow: false, edge: '#dfe8f0', tube: { wall: '#4e4642', speckle: ['#3a3634'], rib: 0x3a3430, portal: 0x7a4c3e, lines: [] } },
  weather: { count: 620, size: 2, fall: 3.4, sway: 3.2, swaySpeed: 1, colors: [0xffffff, 0xdfe8f0, 0x6a6a6c] },

  paintSky(ctx, w, h) {
    paintGradient(ctx, w, h, [[0, '#586470'], [0.55, '#7c8894'], [0.88, '#b0a8a4'], [1, '#98a4b0']]);
    for (let i = 0; i < 30; i++) { ctx.fillStyle = i % 2 ? 'rgba(70,78,90,.35)' : 'rgba(170,180,190,.25)'; ctx.beginPath(); ctx.ellipse(Math.random() * w, 12 + Math.random() * h * 0.28, 26 + Math.random() * 40, 5 + Math.random() * 6, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let n = 0; n < 8; n++) { const x = Math.random() * w; for (let k = 0; k < 24; k++) { ctx.fillStyle = `rgba(34,32,36,${0.4 * (1 - k / 26)})`; ctx.fillRect(x + k * 1.5 + Math.sin(k) * 2, h / 2 - k * 3, 6 + k * 0.8, 4); } }
    // Linha da cidade: prédios baixos de topo quebrado e chaminés de fábrica, em duas distâncias.
    for (const [color, height, every] of [['#828d99', 22, 13], ['#626b77', 13, 17]]) {
      ctx.fillStyle = color;
      for (let x = 0; x < w; x += every * (0.5 + Math.random() * 0.6)) {
        const size = every * (0.6 + Math.random() * 0.7), top = height * (0.45 + Math.random() * 0.55);
        for (let k = 0; k < size; k++) ctx.fillRect(x + k, h / 2 - top + (k * 7 % 5) * (Math.random() < 0.4 ? 1 : 0), 1, top + 3);
        if (Math.random() < 0.14) ctx.fillRect(x + size / 2, h / 2 - height * 1.7, 2, height * 1.7);
      }
    }
    ctx.fillStyle = 'rgba(255,130,50,.7)'; for (let i = 0; i < 36; i++) ctx.fillRect(Math.random() * w, h / 2 - Math.random() * 14, 2, 1);
  },

  addProps(ctx) {
    // Quarteirão desabado no meio da rua (a pista dividida).
    addSplitWalls(ctx, { height: 3.4, texture: rubbleTexture() });

    // Prédios em ruínas logo atrás das fachadas, fechando a rua, e o resto da cidade.
    const styles = [{ wall: 0x7a4c3e, trim: 0x9a8a80 }, { wall: 0x8c857c, trim: 0x6a645e }, { wall: 0x6c5a54, trim: 0x8a827c }];
    styles.forEach((style, i) => {
      nearRoad(ctx, { count: 70, from: EDGE + 9, to: EDGE + 18, parts: ruinedBuilding({ ...style, floors: 3 + i, snow: SNOW }).parts() });
      scatter(ctx, { count: 60, clearance: 30, sizeOf: random => 1 + random() * 0.6, parts: ruinedBuilding({ ...style, width: 16, depth: 11, floors: 5, snow: SNOW }).parts() });
    });

    // Fábrica de tratores: galpão de telhado serrilhado e chaminés.
    const factory = createModel();
    factory.add(0x6c4236, shapes.box(34, 9, 18), { y: 4.5 });
    for (let x = -12; x <= 12; x += 8) { factory.add(0x4a4644, shapes.box(8, 0.4, 18.4), { x, y: 10.6, rz: 0.4 }); factory.add(0xff8a30, shapes.box(0.2, 1.8, 16), { x: x + 3.8, y: 10.2 }, { glow: true }); }
    for (const x of [-20, 20]) factory.add(0x7a5a4e, shapes.cyl(1.2, 1.8, 28), { x, y: 14 });
    for (let x = -14; x <= 14; x += 4) factory.add(0x16161a, shapes.box(2, 3, 18.3), { x, y: 5 });
    scatter(ctx, { count: 8, clearance: 40, parts: factory.parts() });

    // Silo de grãos.
    const silo = createModel();
    for (let x = -9; x <= 9; x += 4.5) silo.add(0x9a9c9e, shapes.cyl(2.4, 2.4, 24, 10), { x, y: 12 });
    silo.add(0x86888a, shapes.box(24, 5, 6), { y: 26 });
    silo.add(0x16161a, shapes.box(3, 4, 5.2), { x: -4, y: 9 });
    silo.add(SNOW, shapes.box(24.4, 0.4, 6.4), { y: 28.7 });
    scatter(ctx, { count: 4, clearance: 44, parts: silo.parts() });

    // Bonde queimado, blindados, ninhos e fumaça.
    const tram = createModel();
    tram.add(0x7a2a22, shapes.box(9, 1.6, 2.6), { y: 1.4 });
    tram.add(0x4a4240, shapes.box(9, 0.3, 2.8), { y: 4 });
    for (let x = -4; x <= 4; x += 2) for (const z of [-1.2, 1.2]) tram.add(0x4a4240, shapes.box(0.2, 1.8, 0.2), { x, y: 3, z });
    tram.add(SNOW, shapes.box(8.6, 0.25, 2.5), { y: 4.3 });
    nearRoad(ctx, { count: 18, from: EDGE + 5, to: EDGE + 12, parts: tram.parts() });
    scatter(ctx, { count: 18, clearance: 26, parts: tankModel({ color: 0x9aa6a8, dark: 0x5c666a }).parts() });
    nearRoad(ctx, { count: 30, from: EDGE + 3, to: EDGE + 12, parts: sandbagNest(0xa8a294).parts() });
    nearRoad(ctx, { count: 40, from: EDGE + 2, to: EDGE + 12, parts: barbedWire().parts() });
    scatter(ctx, { count: 22, clearance: 34, sizeOf: random => 0.9 + random() * 0.8, parts: artillerySmoke().parts() });
    const rubble = new THREE.DodecahedronGeometry(1.1, 0);
    nearRoad(ctx, { count: 260, from: EDGE + 1, to: EDGE + 16, sizeOf: random => [0.5 + random() * 1.5, 0.3 + random() * 0.8, 0.5 + random() * 1.2], parts: [{ geometry: rubble, material: solid(0xffffff), colorOf: pickFrom([0x7a4c3e, 0x8c857c, SNOW, 0x5c5854]) }] });

    // Postes tortos com fio caído, e vigas que sobraram por cima da rua.
    const lamp = createModel();
    lamp.add(0x3a3c40, shapes.cyl(0.12, 0.18, 8, 6), { y: 4, rz: 0.1 });
    lamp.add(0x3a3c40, shapes.box(2, 0.14, 0.14), { x: 0.6, y: 7.8, rz: 0.1 });
    lamp.add(0xffc070, shapes.box(0.5, 0.3, 0.4), { x: 1.5, y: 7.6 }, { glow: true });
    alongRoad(ctx, { every: 46, offset: EDGE + 1, facesRoad: true, parts: lamp.parts() });
    acrossRoad(ctx, { every: 330, build: random => {
      const beams = createModel(), half = EDGE + track.shoulder + 3;
      for (const s of [-1, 1]) beams.add(0x7a4c3e, shapes.box(2.4, 12, 3), { x: s * half, y: 6 });
      for (const z of [-1, 1]) beams.add(0x3e3a3a, shapes.box(half * 2, 0.5, 0.5), { y: 11 + random(), z, rz: (random() - 0.5) * 0.06 });
      beams.add(SNOW, shapes.box(half * 1.2, 0.15, 0.6), { y: 11.9, z: 1 });
      return beams.group();
    } });
  },
};
